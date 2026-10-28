import { test, expect } from '@playwright/test';
import {
  login,
  token,
  headers,
  json,
  logLinks,
  control,
  confirm,
  noOverflow,
  password,
  today,
  year,
  month,
} from './helpers';

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(today);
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
  await page.evaluate(() => {
    const key = 'paroquia.auth.v1.http';
    const s = JSON.parse(localStorage.getItem(key)!);
    s.access = 'expirado';
    s.refresh = 'expirado';
    localStorage.setItem(key, JSON.stringify(s));
  });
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
    for (const path of ['/missas', '/missa-ultima-hora', '/perfis', '/homologacao']) {
      await expect(page.locator(`nav a[href="${path}"]`)).toHaveCount(coordinator ? 0 : 1);
      if (coordinator) {
        await page.goto(path);
        await expect(page).toHaveURL(/dashboard$/);
      }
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
  await login(page, 'admin@paroquia.local', '/membros/novo');
  const save = page.getByRole('button', { name: 'Salvar e enviar ao pároco', exact: true });
  await expect(save).toBeDisabled();
  await page.locator('#campo-nome').fill('Adulto integração');
  await page.locator('#campo-data-nasc').fill('10/05/1990');
  await page.locator('#campo-pastoral').selectOption({ label: 'Coroinhas' });
  await expect(save).toBeDisabled();
  await page.locator('#campo-telefone').fill('11900009999');
  await save.click();
  await expect(page.getByText('Enviado ao pároco para homologação', { exact: true })).toBeVisible();
  let members = await json(request, 'membros/', access);
  const adult = members.results.find((m: { nome: string }) => m.nome === 'Adulto integração');
  expect(adult.status_aprovacao).toBe('PENDENTE');
  await page.goto(`/membros/${adult.id}/editar`);
  await expect(page.locator('#campo-nome')).toHaveValue('Adulto integração');
  await page.locator('#campo-nome').fill('Adulto editado');
  await page.getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(page.getByText('Alterações salvas com sucesso!')).toBeVisible();
  expect((await json(request, `membros/${adult.id}/`, access)).nome).toBe('Adulto editado');
  await page.goto('/membros/novo');
  await page.locator('#campo-nome').fill('Menor integração');
  await page.locator('#campo-data-nasc').fill('10/05/2015');
  await page.locator('#campo-pastoral').selectOption({ label: 'Coroinhas' });
  await expect(save).toBeDisabled();
  await page.locator('#campo-resp-nome').fill('Responsável integração');
  await page.locator('#campo-resp-telefone').fill('11900008888');
  await expect(save).toBeDisabled();
  await page.locator('#campo-resp-data-nasc').fill('10/05/1980');
  await save.click();
  await expect(page.getByText('Enviado ao pároco para homologação', { exact: true })).toBeVisible();
  members = await json(request, 'membros/', access);
  const minor = members.results.find((m: { nome: string }) => m.nome === 'Menor integração');
  expect((await json(request, `membros/${minor.id}/`, access)).responsavel.nome).toBe(
    'Responsável integração',
  );
  await page.goto('/homologacao');
  await page.getByRole('button', { name: 'Aprovar cadastro', exact: true }).click();
  await confirm(page);
  await expect(page.locator('.note-green')).toBeVisible();
  expect((await json(request, `membros/${adult.id}/`, access)).status_aprovacao).toBe('APROVADO');
  await page.getByRole('button', { name: 'Próxima pendência' }).click();
  await page.getByRole('button', { name: 'Recusar', exact: true }).click();
  await confirm(page);
  expect((await json(request, `membros/${minor.id}/`, access)).status_aprovacao).toBe('RECUSADO');
  await page.goto('/membros');
  await page.getByRole('tab', { name: /Coroinhas/ }).click();
  await page.getByLabel('Buscar membros por nome').fill('Adulto editado');
  const row = page
    .locator('.tr-membro:visible, .member-mobile-card:visible')
    .filter({ hasText: 'Adulto' });
  await expect(row).toHaveCount(1);
  await row.getByRole('button', { name: 'Enviar aviso' }).click();
  await page.locator('#aviso-textarea').fill('Aviso fictício de integração');
  await page.getByRole('button', { name: 'Enviar pelo WhatsApp' }).click();
  await expect(page.locator('.toast-success')).toBeVisible();
  expect(requireLog()).toContain('Aviso fictício de integração');
  await row.getByRole('button', { name: 'Desativar membro' }).click();
  await confirm(page);
  expect((await json(request, `membros/${adult.id}/`, access)).ativo).toBe(false);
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
  const dialog = page.getByRole('dialog');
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
  await login(page, 'admin@paroquia.local', '/missas');
  await expect(page.getByRole('button', { name: 'Homologar calendário' })).toBeDisabled();
  await page.getByRole('button', { name: 'Nova missa', exact: true }).click();
  await page.getByRole('button', { name: 'Gerar missas do mês', exact: true }).click();
  await page.getByRole('button', { name: 'Novo horário semanal', exact: true }).click();
  let dialog = page.getByRole('dialog').last();
  await expect(page.getByRole('dialog')).toHaveCount(2);
  await expect(dialog.getByLabel('Cerimoniários', { exact: true })).toBeVisible();
  await dialog.getByLabel('Nome', { exact: true }).fill('Horário integração');
  await dialog.getByLabel('Dia da semana').selectOption({ label: 'Qua' });
  await dialog.getByLabel('Hora', { exact: true }).selectOption('06');
  await dialog.getByLabel('Minuto', { exact: true }).selectOption('15');
  await dialog.getByLabel('Coroinhas', { exact: true }).fill('1');
  await dialog.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(1);
  let weekly = await json(request, 'horarios-semanais/', access);
  const custom = weekly.find((h: { nome: string }) => h.nome === 'Horário integração');
  expect(custom.hora).toContain('06:15');
  const weeklyRow = page.locator('.weekly-row').filter({ hasText: 'Horário integração' });
  await weeklyRow.getByRole('button', { name: 'Editar', exact: true }).click();
  await page.getByRole('dialog').last().getByLabel('Nome', { exact: true }).fill('Horário editado');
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
  await page
    .locator('.weekly-row')
    .filter({ hasText: 'Horário editado' })
    .getByRole('button', { name: 'Excluir', exact: true })
    .click();
  await confirm(page);
  expect(
    (await json(request, 'horarios-semanais/', access)).some(
      (h: { id: number }) => h.id === custom.id,
    ),
  ).toBe(false);
  await page.getByRole('button', { name: 'Gerar missas', exact: true }).click();
  await confirm(page);
  await expect(page.locator('.mass').first()).toBeVisible();
  const state = (await json(request, `escalas-mes/?ano=${year}&mes=${month}`, access))[0];
  let masses = await json(request, `missas/?escala_mes=${state.id}`, access);
  const count = masses.length;
  expect(count).toBeGreaterThan(28);
  expect(masses.every((m: { vagas: unknown[] }) => m.vagas.length === 3)).toBe(true);
  await page.getByRole('button', { name: 'Nova missa', exact: true }).click();
  await page.getByRole('button', { name: 'Gerar missas do mês', exact: true }).click();
  await page.getByRole('button', { name: 'Gerar missas', exact: true }).click();
  await confirm(page);
  await expect(page.locator('.toast-info')).toContainText(`0 missas criadas; ${count} mantidas`);
  await page.getByRole('button', { name: 'Nova missa', exact: true }).click();
  await page.getByRole('button', { name: 'Missa avulsa', exact: true }).click();
  dialog = page.getByRole('dialog').last();
  await dialog.getByLabel('Nome', { exact: true }).fill('Avulsa integração');
  await dialog.getByLabel('Hora', { exact: true }).selectOption('12');
  await dialog.getByLabel('Coroinhas', { exact: true }).fill('1');
  await dialog.getByLabel('Cerimoniários', { exact: true }).fill('2');
  await dialog.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  let mass = (await json(request, `missas/?escala_mes=${state.id}`, access)).find(
    (m: { nome: string }) => m.nome === 'Avulsa integração',
  );
  expect(
    mass.vagas.find((v: { pastoral_nome: string }) => v.pastoral_nome === 'Cerimoniários').vagas,
  ).toBe(2);
  await page.getByRole('button', { name: /Avulsa integração dia/ }).click();
  await page.getByRole('dialog').last().getByLabel('Nome', { exact: true }).fill('Avulsa editada');
  await page
    .getByRole('dialog')
    .last()
    .getByRole('button', { name: 'Salvar', exact: true })
    .click();
  await page.getByRole('button', { name: /Avulsa editada dia/ }).click();
  await page.getByRole('button', { name: 'Excluir missa' }).click();
  await confirm(page);
  expect((await json(request, `missas/?escala_mes=${state.id}`, access)).length).toBe(count);
  await page.getByRole('button', { name: 'Homologar calendário' }).click();
  await confirm(page);
  await expect(page.getByRole('button', { name: 'Nova missa', exact: true })).toHaveCount(0);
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
  await page.getByLabel('Prazo para resposta').fill(deadline);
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
    await expect(publicPage.getByRole('status')).toContainText('salva com sucesso');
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
  await page.locator('.mass').last().click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Escalar', exact: true })
    .first()
    .click();
  await expect(page.getByRole('button', { name: 'Remover', exact: true })).toHaveCount(1);
  await page.getByRole('button', { name: 'Remover', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Remover', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Fechar diálogo' }).click();
  const coordinator = await browser.newPage();
  await login(coordinator, 'coroinhas@paroquia.local', '/escalas');
  await coordinator.getByRole('button', { name: 'Enviar ao pároco', exact: true }).click();
  await confirm(coordinator);
  await expect(coordinator.getByText('Aguardando pároco', { exact: true })).toBeVisible();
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
  await page.goto('/missa-ultima-hora');
  await page.getByLabel('Nome', { exact: true }).fill('Última hora integração');
  await page
    .locator('.emergency select')
    .first()
    .selectOption({ index: new Date(year, month, 0).getDate() - 1 });
  await page.getByLabel('Coroinhas', { exact: true }).fill('1');
  await page.getByRole('checkbox').first().check();
  await page.getByRole('button', { name: 'Criar e convocar' }).click();
  await confirm(page);
  await expect.poll(() => logLinks('c').length).toBeGreaterThan(0);
  const publicPage = await browser.newPage();
  await publicPage.clock.setFixedTime(today);
  await publicPage.goto(logLinks('c').at(-1)!);
  await publicPage.getByRole('button', { name: 'Confirmar ciência' }).click();
  await expect(publicPage.getByRole('status')).toContainText('Ciência confirmada');
  await publicPage.close();
  await page.getByRole('button', { name: 'Atualizar ciências' }).click();
  await expect(page.getByText(/Ciência confirmada em/)).toBeVisible();
  const id = Number(new URL(page.url()).pathname.split('/').at(-1));
  expect((await json(request, `missas/${id}/ciencias/`, access))[0].confirmado_em).toBeTruthy();
  await page.goto('/dashboard');
  const dashboard = await json(request, `dashboard/?ano=${year}&mes=${month}`, access);
  for (const p of dashboard.membros_por_pastoral) {
    await expect(
      page.locator('.stat').filter({ hasText: p.pastoral_nome }).locator('strong'),
    ).toHaveText(String(p.total));
  }
});
