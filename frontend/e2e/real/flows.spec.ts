import { test, expect } from '@playwright/test';
import {
  login,
  token,
  headers,
  json,
  logLinks,
  control,
  post,
  confirm,
  noOverflow,
  password,
  today,
  year,
  month,
  aceitarLgpdMembro,
} from './helpers';

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(today);
});

test('última hora pelo pop-up de Missas persiste no backend real', async ({ page, request }) => {
  const access = await token(request);
  const alvo = new Date(year + 1, month - 1, 15);
  const data = `${alvo.getFullYear()}-${String(alvo.getMonth() + 1).padStart(2, '0')}-15`;
  const calendario = await post(request, 'escalas-mes/', access, {
    ano: alvo.getFullYear(),
    mes: alvo.getMonth() + 1,
  });
  await post(request, 'missas/', access, {
    escala_mes: calendario.id,
    nome: 'Base para homologação E2E',
    data: `${data}T08:00:00-03:00`,
  });
  await post(request, `escalas-mes/${calendario.id}/homologar-calendario/`, access);
  const pessoa = (await json(request, 'membros/', access)).results.find(
    (m: { pastoral: string; ativo: boolean; status_aprovacao: string }) =>
      m.pastoral === 'Coroinhas' && m.ativo && m.status_aprovacao === 'APROVADO',
  );
  const antes = logLinks('l').length;
  const envio = await request.post(`/api/membros/${pessoa.id}/reenviar-lgpd/`, {
    headers: headers(access),
  });
  expect(envio.ok()).toBe(true);
  await expect.poll(() => logLinks('l').length).toBeGreaterThan(antes);
  const link = logLinks('l').at(-1)!;
  const aceite = await request.post(
    `/api/publico/lgpd/${new URL(link).pathname.split('/l/')[1]}/`,
    {
      data: { aceito: true },
    },
  );
  expect(aceite.ok()).toBe(true);
  await login(page, 'admin@paroquia.local', '/missas');
  await page.getByRole('button', { name: 'Nova missa', exact: true }).click();
  await page.getByRole('button', { name: /Missa de última hora/ }).click();
  await page.getByLabel('Título litúrgico').fill('Última hora pop-up real');
  await page.getByLabel('Data', { exact: false }).fill(data);
  await page.getByLabel('Coroinhas', { exact: true }).fill('1');
  const membro = page.getByRole('checkbox').filter({ hasText: pessoa.nome });
  await membro.click();
  await expect(membro).toHaveAttribute('aria-checked', 'true');
  await page.getByRole('button', { name: 'Criar missa', exact: true }).click();
  await confirm(page);
  await expect(page.getByRole('heading', { name: 'Ciências da convocação' })).toBeVisible();
  const mes = calendario;
  const missa = (await json(request, `missas/?escala_mes=${mes.id}`, access)).find(
    (m: { nome: string }) => m.nome === 'Última hora pop-up real',
  );
  expect(missa.ultima_hora).toBe(true);
  expect((await json(request, `missas/${missa.id}/ciencias/`, access)).length).toBe(1);
  // A convocação deste cenário não deve alterar o histórico usado pelo teste de rodízio.
  const limpeza = await request.delete(`/api/missas/${missa.id}/`, { headers: headers(access) });
  expect(limpeza.status()).toBe(204);
});

// HTTP real: sem page.route, sem fixtures de resposta e com leituras posteriores à gravação.
test('autenticação real, refresh, expiração, logout e recuperação pelo console', async ({
  page,
  request,
}) => {
  await login(page);
  await expect(page.getByText('Dados simulados', { exact: true })).toHaveCount(0);
  const before = await page.evaluate(
    () => JSON.parse(localStorage.getItem('paroquia.auth.v1.http')!).access,
  );
  await page.evaluate(() => {
    const key = 'paroquia.auth.v1.http';
    const s = JSON.parse(localStorage.getItem(key)!);
    const parts = s.access.split('.');
    const payload = JSON.parse(atob(parts[1]));
    payload.exp = 1;
    parts[1] = btoa(JSON.stringify(payload));
    s.access = parts.join('.');
    localStorage.setItem(key, JSON.stringify(s));
  });
  const refreshed = page.waitForResponse(
    (r) => r.url().includes('/auth/refresh/') && r.status() === 200,
  );
  await page.reload();
  await refreshed;
  await expect(page).toHaveURL(/dashboard/);
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('paroquia.auth.v1.http')!).access),
  ).not.toBe(before);
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('e2e.corromper-sessao')) return;
    sessionStorage.removeItem('e2e.corromper-sessao');
    const key = 'paroquia.auth.v1.http';
    const s = JSON.parse(localStorage.getItem(key)!);
    s.access = 'expirado';
    s.refresh = 'expirado';
    localStorage.setItem(key, JSON.stringify(s));
  });
  await page.evaluate(() => sessionStorage.setItem('e2e.corromper-sessao', '1'));
  await page.reload();
  await expect(page).toHaveURL(/login/);
  await login(page);
  await page.getByRole('button', { name: 'Menu do usuário' }).click();
  await page.getByRole('menuitem', { name: 'Sair' }).click();
  await expect(page).toHaveURL(/login/);
  expect(await page.evaluate(() => localStorage.getItem('paroquia.auth.v1.http'))).toBeNull();
  // Conta de seed secundária: jamais altera admin@admin nem a senha dos outros fluxos.
  await page.goto('/recuperar-senha');
  await page.getByLabel('E-mail', { exact: true }).fill('cerimoniarios@paroquia.local');
  await page.getByRole('button', { name: /Enviar/ }).click();
  await expect.poll(() => logLinks('senha').length).toBeGreaterThan(0);
  const link = logLinks('senha').at(-1)!;
  await page.goto(link);
  await page.getByLabel('Nova senha', { exact: true }).fill('NovaSenhaE2e123!');
  await page.getByLabel('Confirmar nova senha', { exact: true }).fill('NovaSenhaE2e123!');
  await page.getByRole('button', { name: 'Salvar senha' }).click();
  await expect(page.getByRole('status')).toContainText('Senha definida');
  const changed = await request.post('/api/auth/login/', {
    data: { email: 'cerimoniarios@paroquia.local', password: 'NovaSenhaE2e123!' },
  });
  expect(changed.status()).toBe(200);
  const reused = await request.post('/api/auth/definir-senha/', {
    data: {
      uid: new URL(link).searchParams.get('uid'),
      token: new URL(link).searchParams.get('token'),
      password,
    },
  });
  expect(reused.status()).toBe(400);
});

test('login da conta admin@admin e logout pela interface', async ({ page, request }) => {
  await page.goto('/login');
  await page.getByLabel('E-mail', { exact: true }).fill('admin@admin');
  await page.getByLabel('Senha', { exact: true }).fill('Teste1234');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/dashboard$/);
  await page.getByRole('button', { name: 'Menu do usuário' }).click();
  await page.getByRole('menuitem', { name: 'Sair' }).click();
  await expect(page).toHaveURL(/login$/);
});

for (const email of ['admin@paroquia.local', 'paroco@paroquia.local', 'coroinhas@paroquia.local']) {
  test(`permissões reais: ${email}`, async ({ page, request }) => {
    await login(page, email);
    const coordinator = email.startsWith('coroinhas');
    // Só Missas fica no menu; Última hora (pop-up em Missas), Perfis (pop-up em Membros)
    // e Homologação (pelos avisos) não têm item próprio.
    await expect(page.locator('nav a[href="/missas"]')).toHaveCount(coordinator ? 0 : 1);
    for (const path of ['/missa-ultima-hora', '/perfis', '/homologacao'])
      await expect(page.locator(`nav a[href="${path}"]`)).toHaveCount(0);
    if (coordinator) {
      for (const path of ['/missas', '/missa-ultima-hora', '/homologacao']) {
        await page.goto(path);
        await expect(page).toHaveURL(/dashboard$/);
      }
      await page.goto('/perfis');
      await expect(page.getByRole('button', { name: 'Perfis de acesso' })).toHaveCount(0);
    }
    await page.goto('/membros');
    await expect(page.getByRole('heading', { name: 'Membros' })).toBeVisible();
    if (coordinator) {
      await expect(page.getByRole('button', { name: 'Desativar membro' })).toHaveCount(0);
      const access = await token(request, email);
      const members = await json(request, 'membros/', access);
      expect(members.results.every((m: { pastoral: string }) => m.pastoral === 'Coroinhas')).toBe(
        true,
      );
      const pastorals = await json(request, 'pastorais/', await token(request));
      const other = pastorals.find((p: { nome: string }) => p.nome === 'Acólitos');
      expect(
        (
          await request.get(`/api/membros/?pastoral_id=${other.id}`, { headers: headers(access) })
        ).status(),
      ).toBe(403);
    }
  });
}

test('adulto e menor: cadastro, edição, aprovação, recusa, aviso e desativação persistentes', async ({
  page,
  request,
}) => {
  const access = await token(request);
  const pastorals = await json(request, 'pastorais/', access);
  const cor = pastorals.find((p: { nome: string }) => p.nome === 'Coroinhas').id;
  // O Coordenador cadastra (vai para homologação); Pároco e Admin cadastram já aprovado.
  await login(page, 'coroinhas@paroquia.local', '/membros/novo');
  const save = page.getByRole('button', { name: 'Salvar e enviar ao pároco', exact: true });
  await save.click();
  await expect(page.getByText(/Não foi possível salvar/)).toBeVisible();
  await page.locator('#campo-nome').fill('Adulto integração');
  await page.locator('#campo-data-nasc').fill('10/05/1990');
  await page.locator('#campo-telefone').fill('11900009999');
  await save.click();
  await expect(page.getByText('Cadastro enviado ao pároco para homologação.')).toBeVisible();
  let members = await json(request, 'membros/', access);
  const adult = members.results.find((m: { nome: string }) => m.nome === 'Adulto integração');
  expect(adult.status_aprovacao).toBe('PENDENTE');
  await page.goto(`/membros/${adult.id}/editar`);
  await expect(page.locator('#campo-nome')).toHaveValue('Adulto integração');
  await page.locator('#campo-nome').fill('Adulto editado');
  await page.getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(page.getByText('Alterações salvas.')).toBeVisible();
  expect((await json(request, `membros/${adult.id}/`, access)).nome).toBe('Adulto editado');
  await page.goto('/membros/novo');
  await page.locator('#campo-nome').fill('Menor integração');
  await page.locator('#campo-data-nasc').fill('10/05/2015');
  await page.locator('#campo-resp-nome').fill('Responsável integração');
  await page.locator('#campo-resp-telefone').fill('11900008888');
  await page.locator('#campo-resp-data-nasc').fill('10/05/1980');
  await save.click();
  await expect(page.getByText('Cadastro enviado ao pároco para homologação.')).toBeVisible();
  members = await json(request, 'membros/', access);
  const minor = members.results.find((m: { nome: string }) => m.nome === 'Menor integração');
  expect((await json(request, `membros/${minor.id}/`, access)).responsavel.nome).toBe(
    'Responsável integração',
  );
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await login(page, 'admin@paroquia.local', '/homologacao');
  await page.getByRole('button', { name: 'Aprovar cadastro', exact: true }).click();
  await confirm(page);
  await expect(page.locator('.note-green')).toBeVisible();
  expect((await json(request, `membros/${adult.id}/`, access)).status_aprovacao).toBe('APROVADO');
  await page.getByRole('button', { name: 'Próxima pendência' }).click();
  await page.getByRole('button', { name: 'Recusar', exact: true }).click();
  await confirm(page);
  expect((await json(request, `membros/${minor.id}/`, access)).status_aprovacao).toBe('RECUSADO');
  await page.goto('/membros');
  await page.getByRole('button', { name: /Pastoral:/ }).click();
  await page.getByRole('menuitemradio', { name: /Coroinhas/ }).click();
  await page.getByLabel('Buscar membros por nome').fill('Adulto editado');
  const row = page
    .locator('.tr-membro:visible, .member-mobile-card:visible')
    .filter({ hasText: 'Adulto' });
  await expect(row).toHaveCount(1);
  await row.locator('.link-membro').click();
  await page.getByRole('button', { name: 'Enviar aviso' }).click();
  await page.locator('#aviso-textarea').fill('Aviso fictício de integração');
  await page.getByRole('button', { name: 'Enviar pelo WhatsApp' }).click();
  await expect(page.locator('.toast-success')).toBeVisible();
  expect(requireLog()).toContain('Aviso fictício de integração');
  await page.getByRole('button', { name: 'Desativar membro' }).click();
  await confirm(page);
  await expect
    .poll(async () => (await json(request, `membros/${adult.id}/`, access)).ativo)
    .toBe(false);
  await page.reload();
  expect((await json(request, `membros/${adult.id}/`, access)).nome).toBe('Adulto editado');
});

import { readFileSync } from 'node:fs';
function requireLog() {
  return readFileSync('test-results/real/backend.log', 'utf8');
}

test('promover e rebaixar perfil com confirmação, persistindo conta separada da Pessoa', async ({
  page,
  request,
}) => {
  const access = await token(request);
  await login(page, 'paroco@paroquia.local', '/perfis');
  const name = 'Membro fictício 02';
  await page.getByRole('button', { name: `Promover ${name}`, exact: true }).click();
  const dialog = page.locator('mat-dialog-container');
  await dialog.getByLabel('Pastoral de destino').selectOption({ label: 'Acólitos' });
  await dialog.getByLabel('E-mail do novo acesso').fill('promovido@paroquia.local');
  await dialog.getByRole('button', { name: 'Não', exact: true }).click();
  expect(
    (await json(request, 'pessoas/', access)).find(
      (p: { nome_completo: string }) => p.nome_completo === name,
    ).usuario,
  ).toBeNull();
  await page.getByRole('button', { name: `Promover ${name}`, exact: true }).click();
  await dialog.getByLabel('Pastoral de destino').selectOption({ label: 'Acólitos' });
  await dialog.getByLabel('E-mail do novo acesso').fill('promovido@paroquia.local');
  await dialog.getByRole('button', { name: 'Sim', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  let person = (await json(request, 'pessoas/', access)).find(
    (p: { nome_completo: string }) => p.nome_completo === name,
  );
  expect(person.usuario.perfis).toContain('COORDENADOR');
  await page.getByRole('button', { name: `Rebaixar ${name}`, exact: true }).click();
  await dialog.getByRole('button', { name: 'Sim', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  person = (await json(request, 'pessoas/', access)).find(
    (p: { nome_completo: string }) => p.nome_completo === name,
  );
  expect(person.usuario).toBeNull();
});

test('ciclo mensal real: horários, vagas, coleta, rodízio FIFO, publicação, PDF e ciência', async ({
  page,
  request,
  browser,
}) => {
  test.setTimeout(150000);
  const access = await token(request);
  const pastorals = await json(request, 'pastorais/', access);
  const cor = pastorals.find((p: { nome: string }) => p.nome === 'Coroinhas').id;
  const membros = (await json(request, 'membros/', access)).results;
  for (const membro of membros.filter(
    (m: { ativo: boolean; status_aprovacao: string }) =>
      m.ativo && m.status_aprovacao === 'APROVADO',
  )) {
    await aceitarLgpdMembro(request, access, membro.id);
  }
  await login(page, 'admin@paroquia.local', '/missas');
  await expect(page.getByRole('button', { name: 'Homologar calendário' })).toBeDisabled();
  await page.getByRole('button', { name: 'Nova missa', exact: true }).click();
  await page.getByRole('button', { name: /^Gerar missas do mês Cria/ }).click();
  await page.getByRole('button', { name: 'Novo horário', exact: true }).click();
  let dialog = page.getByRole('dialog').last();
  await expect(page.getByRole('dialog')).toHaveCount(2);
  await expect(dialog.getByLabel('Acólitos', { exact: true })).toBeVisible();
  await dialog.getByLabel('Título litúrgico').fill('Horário integração');
  await dialog.locator('#cf-dia').selectOption({ label: 'Quarta' });
  await dialog.getByLabel('Hora', { exact: true }).selectOption('06');
  await dialog.getByLabel('Minutos', { exact: true }).selectOption('15');
  await dialog.getByLabel('Coroinhas', { exact: true }).fill('1');
  await dialog.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(1);
  let weekly = await json(request, 'horarios-semanais/', access);
  const custom = weekly.find((h: { nome: string }) => h.nome === 'Horário integração');
  expect(custom.hora).toContain('06:15');
  await page.getByRole('button', { name: 'Editar horário Horário integração' }).click();
  await page.getByRole('dialog').last().getByLabel('Título litúrgico').fill('Horário editado');
  await page
    .getByRole('dialog')
    .last()
    .getByRole('button', { name: 'Salvar', exact: true })
    .click();
  await expect
    .poll(
      async () =>
        (await json(request, 'horarios-semanais/', access)).find(
          (h: { id: number }) => h.id === custom.id,
        ).nome,
    )
    .toBe('Horário editado');
  await page.getByRole('button', { name: 'Remover horário Horário editado' }).click();
  await confirm(page);
  expect(
    (await json(request, 'horarios-semanais/', access)).some(
      (h: { id: number }) => h.id === custom.id,
    ),
  ).toBe(false);
  await page.getByRole('button', { name: 'Gerar missas do mês', exact: true }).last().click();
  await confirm(page);
  await expect(page.locator('.mslot').first()).toBeVisible();
  const state = (await json(request, `escalas-mes/?ano=${year}&mes=${month}`, access))[0];
  let masses = await json(request, `missas/?escala_mes=${state.id}`, access);
  const count = masses.length;
  expect(count).toBeGreaterThan(28);
  expect(masses.every((m: { vagas: unknown[] }) => m.vagas.length === 2)).toBe(true);
  await page.getByRole('button', { name: 'Nova missa', exact: true }).click();
  await page.getByRole('button', { name: /^Gerar missas do mês Cria/ }).click();
  await page.getByRole('button', { name: 'Gerar missas do mês', exact: true }).last().click();
  await confirm(page);
  await expect(page.locator('.toast-info')).toContainText(`0 missas criadas; ${count} mantidas`);
  await page.getByRole('button', { name: 'Nova missa', exact: true }).click();
  await page.getByRole('button', { name: /^Missa avulsa/ }).click();
  dialog = page.getByRole('dialog').last();
  await dialog.getByLabel('Título litúrgico').fill('Avulsa integração');
  await dialog.getByLabel('Hora', { exact: true }).selectOption('12');
  await dialog.getByLabel('Coroinhas', { exact: true }).fill('1');
  await dialog.getByLabel('Acólitos', { exact: true }).fill('2');
  await dialog.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  let mass = (await json(request, `missas/?escala_mes=${state.id}`, access)).find(
    (m: { nome: string }) => m.nome === 'Avulsa integração',
  );
  expect(
    mass.vagas.find((v: { pastoral_nome: string }) => v.pastoral_nome === 'Acólitos').vagas,
  ).toBe(2);
  await page.getByRole('button', { name: /Avulsa integração dia/ }).click();
  await page.getByRole('dialog').last().getByLabel('Título litúrgico').fill('Avulsa editada');
  await page
    .getByRole('dialog')
    .last()
    .getByRole('button', { name: 'Salvar', exact: true })
    .click();
  await page.getByRole('button', { name: /Avulsa editada dia/ }).click();
  await page.getByRole('button', { name: 'Excluir', exact: true }).click();
  await confirm(page);
  expect((await json(request, `missas/?escala_mes=${state.id}`, access)).length).toBe(count);
  await page.getByRole('button', { name: 'Homologar calendário' }).click();
  await page.getByRole('dialog').last().getByRole('button', { name: 'Confirmar', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Homologar calendário', exact: true })).toHaveCount(
    0,
  );
  await expect(page.getByRole('button', { name: 'Nova missa', exact: true })).toBeEnabled();
  expect(
    (await json(request, `escalas-mes/?ano=${year}&mes=${month}`, access))[0].status_calendario,
  ).toBe('HOMOLOGADO');
  expect(
    (
      await request.patch(`/api/missas/${masses[0].id}/`, {
        headers: headers(access),
        data: { nome: 'Não gravar' },
      })
    ).status(),
  ).toBe(409);
  await page.goto('/escalas');
  await page.getByRole('button', { name: 'Abrir coleta', exact: true }).click();
  const deadline = new Date(today.getTime() + 60 * 60 * 1000)
    .toLocaleString('sv-SE', { timeZone: 'America/Sao_Paulo' })
    .slice(0, 16)
    .replace(' ', 'T');
  await page.getByLabel('Prazo para resposta').fill(deadline.slice(0, 10));
  await page.getByLabel('Hora do prazo').selectOption(deadline.slice(11, 13));
  await page.getByLabel('Minutos do prazo').selectOption(deadline.slice(14, 16));
  await page
    .getByRole('dialog')
    .last()
    .getByRole('button', { name: 'Abrir coleta', exact: true })
    .click();
  await confirm(page);
  await expect.poll(() => logLinks('d').length).toBeGreaterThan(10);
  const links = [...new Set(logLinks('d'))];
  // Read links as delivered by console, then UI round trips at mobile and desktop widths.
  const participants: { id: number; link: string }[] = [];
  for (const link of links) {
    const t = link.split('/d/')[1];
    const response = await request.get(`/api/publico/disponibilidade/${t}/`);
    expect(response.status()).toBe(200);
    const data = await response.json();
    if (data.pastoral_nome !== 'Coroinhas') continue;
    const members = await json(request, 'membros/', access);
    const member = members.results.find((m: { nome: string }) => m.nome === data.membro_nome);
    participants.push({ id: member.id, link });
  }
  for (const [i, width] of [390, 1440].entries()) {
    const publicPage = await browser.newPage({ viewport: { width, height: 900 } });
    await publicPage.clock.setFixedTime(today);
    await publicPage.goto(participants[i].link);
    const check = publicPage.getByRole('checkbox').first();
    await check.focus();
    await publicPage.keyboard.press('Space');
    await expect(check).toHaveAttribute('aria-checked', 'true');
    await publicPage.keyboard.press('Enter');
    await expect(check).toHaveAttribute('aria-checked', 'false');
    await publicPage.keyboard.press('Space');
    await publicPage.getByRole('button', { name: 'Salvar minha disponibilidade' }).click();
    await expect(publicPage.getByRole('status')).toContainText('Resposta salva.');
    await publicPage.reload();
    await expect(check).toHaveAttribute('aria-checked', 'true');
    await noOverflow(publicPage);
    await publicPage.close();
  }
  const t0 = participants[0].link.split('/d/')[1];
  expect(
    (await (await request.get(`/api/publico/disponibilidade/${t0}/`)).json()).selecionadas,
  ).toEqual([masses[0].id]);
  // Two FIFO candidates for the same vacancy and two following masses exercise rotation.
  for (const p of participants.slice(0, 3)) {
    const t = p.link.split('/d/')[1];
    expect(
      (
        await request.put(`/api/publico/disponibilidade/${t}/`, {
          data: { missas: masses.slice(0, 3).map((m: { id: number }) => m.id) },
        })
      ).status(),
    ).toBe(200);
  }
  control('fifo', ...participants.slice(0, 3).map((p) => p.id));
  control('encerrar', state.id);
  await page.reload();
  await page.getByRole('button', { name: 'Gerar escala prévia', exact: true }).click();
  await confirm(page);
  const scale = await json(request, `escalas-mes/${state.id}/escala/?pastoral=${cor}`, access);
  expect(scale.missas[0].escalados.map((e: { membro_id: number }) => e.membro_id)).toEqual(
    participants.slice(0, 2).map((p) => p.id),
  );
  expect(scale.missas[1].escalados.map((e: { membro_id: number }) => e.membro_id)).toContain(
    participants[2].id,
  );
  await page.locator('.mslot').last().click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Escalar', exact: true })
    .first()
    .click();
  await expect(page.getByRole('button', { name: /^Remover / })).toHaveCount(1);
  await page.getByRole('button', { name: /^Remover / }).click();
  await expect(page.getByRole('button', { name: /^Remover / })).toHaveCount(0);
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Fechar', exact: true })
    .first()
    .click();
  // O envio exige todas as vagas preenchidas; completa pela API real após testar o rodízio.
  const completa = await json(request, `escalas-mes/${state.id}/escala/`, access);
  for (const missa of completa.missas) {
    for (const vaga of missa.vagas) {
      const preenchidas = missa.escalados.filter(
        (e: { pastoral_id: number }) => e.pastoral_id === vaga.pastoral_id,
      ).length;
      const candidatos = membros.filter(
        (m: { id: number; pastoral: string; ativo: boolean; status_aprovacao: string }) =>
          m.pastoral === vaga.pastoral_nome &&
          m.ativo &&
          m.status_aprovacao === 'APROVADO' &&
          !missa.escalados.some((e: { membro_id: number }) => e.membro_id === m.id),
      );
      expect(candidatos.length).toBeGreaterThanOrEqual(vaga.vagas - preenchidas);
      for (const candidato of candidatos.slice(0, Math.max(0, vaga.vagas - preenchidas))) {
        const ajuste = await request.post(`/api/missas/${missa.id}/escalacoes/`, {
          headers: headers(access),
          data: { membro_id: candidato.id },
        });
        expect(ajuste.status()).toBe(201);
      }
    }
  }
  const coordinator = await browser.newPage();
  await login(coordinator, 'coroinhas@paroquia.local', '/escalas');
  await coordinator.getByRole('button', { name: 'Enviar ao pároco', exact: true }).click();
  await confirm(coordinator);
  await expect(coordinator.getByText('Aguardando o pároco', { exact: true })).toBeVisible();
  await coordinator.close();
  await page.reload();
  await page.getByRole('button', { name: 'Aprovar e publicar', exact: true }).click();
  await confirm(page);
  await expect(page.getByRole('button', { name: 'Baixar PDF' })).toBeVisible();
  const pdf = await request.get(`/api/escalas-mes/${state.id}/pdf/`, { headers: headers(access) });
  expect(pdf.headers()['content-type']).toContain('application/pdf');
  expect((await pdf.body()).length).toBeGreaterThan(0);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Baixar PDF' }).click();
  expect((await download).suggestedFilename()).toMatch(/\.pdf$/);
  await page.goto('/missas');
  await page.getByRole('button', { name: 'Nova missa' }).click();
  await page.getByRole('button', { name: /Missa de última hora/ }).click();
  await page.getByLabel('Título litúrgico').fill('Última hora integração');
  await page
    .getByLabel('Data')
    .fill(`${year}-${String(month).padStart(2, '0')}-${new Date(year, month, 0).getDate()}`);
  await page.getByLabel('Coroinhas', { exact: true }).fill('1');
  const convocado = page.getByRole('checkbox').first();
  await convocado.click();
  await expect(convocado).toHaveAttribute('aria-checked', 'true');
  await page.getByRole('button', { name: 'Criar missa', exact: true }).click();
  await confirm(page);
  await expect.poll(() => logLinks('c').length).toBeGreaterThan(0);
  const publicPage = await browser.newPage();
  await publicPage.clock.setFixedTime(today);
  await publicPage.goto(logLinks('c').at(-1)!);
  await publicPage.getByRole('button', { name: 'Confirmar ciência' }).click();
  await expect(publicPage.getByRole('status')).toContainText('Ciência confirmada');
  await publicPage.close();
  await page.getByRole('button', { name: 'Atualizar', exact: true }).click();
  await expect(page.getByText(/Ciência em/)).toBeVisible();
  const id = (await json(request, `missas/?escala_mes=${state.id}`, access)).find(
    (m: { nome: string }) => m.nome === 'Última hora integração',
  ).id;
  expect((await json(request, `missas/${id}/ciencias/`, access))[0].confirmado_em).toBeTruthy();
  await page.goto('/dashboard');
  const dashboard = await json(request, `dashboard/?ano=${year}&mes=${month}`, access);
  const cadastros = (await json(request, 'membros/', access)).results;
  for (const p of dashboard.membros_por_pastoral) {
    const linha = page
      .locator('.tr')
      .filter({ has: page.getByText(p.pastoral_nome, { exact: true }) });
    await expect(linha.locator('.who-s')).toContainText(`${p.total} ativo`);
    const total = cadastros.filter(
      (m: { pastoral: string }) => m.pastoral === p.pastoral_nome,
    ).length;
    await expect(linha.locator('.stat-v')).toHaveText(String(total));
  }
});
