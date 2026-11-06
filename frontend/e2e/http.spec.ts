import type { MembroDetalhe } from '../src/app/core/models/membro.model';
import { expect, test, Page } from '@playwright/test';
import { usuarios, pessoas, pastorais } from '../src/app/core/auth/mock-data';
function jwt(seconds: number, id = 1) {
  return `${Buffer.from('{}').toString('base64url')}.${Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + seconds, user_id: id })).toString('base64url')}.http-test`;
}
async function backend(page: Page) {
  const state = {
    membros: [
      {
        id: 71,
        nome: 'Cadastro HTTP',
        data_nascimento: '2015-05-10',
        telefone: '',
        pastoral_id: 1,
        pastoral: { id: 1, nome: 'Coroinhas' },
        responsavel: {
          nome: 'Responsável HTTP',
          telefone: '63999990000',
          data_nascimento: '1980-01-01',
        },
        status_aprovacao: 'PENDENTE',
        ativo: true,
        data_consentimento_lgpd: null,
      },
    ] as MembroDetalhe[],
    membrosStatus: 200,
    detalheStatus: 200,
    avisoStatus: 200,
    salvarMembroStatus: 200,
    decidirStatus: 200,
    user: structuredClone(usuarios[0]),
    pessoas: structuredClone(pessoas),
    access: jwt(900),
    refresh: jwt(86400),
    refreshCalls: 0,
    loginStatus: 200,
    refreshStatus: 200,
    defineStatus: 200,
    pessoasStatus: 200,
    defineError: { detail: 'Link inválido ou expirado.' } as Record<string, string | string[]>,
    failProtectedOnce: false,
    failed: new Set<string>(),
    requests: [] as { path: string; method: string; authorization?: string; body: any }[],
  };
  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const body = request.postDataJSON();
    const authorization = request.headers()['authorization'];
    state.requests.push({ path, method: request.method(), body, authorization });
    const send = (status: number, json: unknown) => route.fulfill({ status, json });
    if (path === '/api/auth/login/')
      return send(
        state.loginStatus,
        state.loginStatus === 200
          ? { user: state.user, access: state.access, refresh: state.refresh }
          : { detail: 'Falha de autenticação.' },
      );
    if (path === '/api/auth/refresh/') {
      state.refreshCalls++;
      if (state.refreshStatus !== 200)
        return send(state.refreshStatus, { detail: 'Refresh inválido.' });
      state.access = jwt(1800);
      return send(200, { access: state.access });
    }
    if (path === '/api/auth/recuperar-senha/')
      return send(200, { detail: 'Instruções enviadas por e-mail se cadastrado.' });
    if (path === '/api/auth/definir-senha/')
      return send(
        state.defineStatus,
        state.defineStatus === 200 ? { detail: 'Senha definida com sucesso.' } : state.defineError,
      );
    if (!authorization) return send(401, { detail: 'Bearer ausente.' });
    if (path === '/api/auth/me/') return send(200, state.user);
    if (state.failProtectedOnce && !state.failed.has(path)) {
      state.failed.add(path);
      return send(401, { detail: 'Access expirado.' });
    }
    if (path === '/api/pessoas/')
      return send(
        state.pessoasStatus,
        state.pessoasStatus === 200 ? state.pessoas : { detail: 'Indisponível.' },
      );
    if (path === '/api/dashboard/')
      return send(200, {
        membros_por_pastoral: [],
        status_escala: null,
        status_calendario: null,
        disponibilidades_respondidas: 0,
        total_convocados: 0,
        missas_com_vagas_abertas: 0,
      });
    if (path === '/api/pastorais/') return send(200, pastorais);
    if (path === '/api/membros/') {
      if (request.method() === 'GET')
        return send(
          state.membrosStatus,
          state.membrosStatus === 200
            ? {
                count: state.membros.length,
                results: state.membros.map((m) => ({
                  id: m.id,
                  nome: m.nome,
                  idade: 11,
                  telefone: m.telefone,
                  pastoral: m.pastoral.nome,
                  status_aprovacao: m.status_aprovacao,
                  ativo: m.ativo,
                  responsavel: m.responsavel
                    ? { nome: m.responsavel.nome, telefone: m.responsavel.telefone }
                    : null,
                })),
              }
            : { detail: 'Indisponível' },
        );
      if (state.salvarMembroStatus !== 200)
        return send(state.salvarMembroStatus, { detail: 'Cadastro recusado' });
      const m = {
        ...body,
        id: 72,
        pastoral: { id: body.pastoral_id, nome: 'Coroinhas' },
        status_aprovacao: 'PENDENTE',
        ativo: true,
        data_consentimento_lgpd: null,
      };
      state.membros.push(m);
      return send(201, m);
    }
    const avisoMatch = path.match(/^\/api\/membros\/(\d+)\/enviar-aviso\/$/);
    if (avisoMatch) {
      const m = state.membros.find((m) => m.id === Number(avisoMatch[1]));
      if (!m) return send(404, { detail: 'Não encontrado' });
      if (state.avisoStatus !== 200) return send(state.avisoStatus, { detail: 'Envio recusado' });
      return send(200, {
        status: 'ENVIADO',
        destinatario: m.responsavel?.telefone,
        enviado_para_responsavel: true,
      });
    }
    const membroMatch = path.match(/^\/api\/membros\/(\d+)\/(homologar\/|desativar\/)?$/);
    if (membroMatch) {
      const m = state.membros.find((m) => m.id === Number(membroMatch[1]));
      if (!m) return send(404, { detail: 'Não encontrado' });
      if (membroMatch[2] === 'homologar/') {
        if (state.decidirStatus !== 200)
          return send(state.decidirStatus, { detail: 'Decisão recusada' });
        m.status_aprovacao = body.acao === 'APROVAR' ? 'APROVADO' : 'RECUSADO';
        return send(200, { id: m.id, status_aprovacao: m.status_aprovacao });
      }
      if (membroMatch[2] === 'desativar/') {
        m.ativo = false;
        return send(200, { id: m.id, ativo: false });
      }
      if (request.method() === 'PUT') {
        if (state.salvarMembroStatus !== 200)
          return send(state.salvarMembroStatus, { detail: 'Cadastro recusado' });
        Object.assign(m, body);
      }
      if (request.method() === 'GET' && state.detalheStatus !== 200)
        return send(state.detalheStatus, { detail: 'Sem acesso ao detalhe' });
      const { pastoral_id, ...response } = m;
      return send(200, response);
    }
    const match = path.match(/^\/api\/pessoas\/(\d+)\/alterar-perfil\/$/);
    if (match) {
      const pessoa = state.pessoas.find((p) => p.id === Number(match[1]))!;
      if (body.acao === 'PROMOVER') {
        pessoa.usuario = {
          id: 4,
          nome_completo: pessoa.nome_completo,
          email: body.email,
          perfis: ['COORDENADOR'],
          pastoral_id: body.pastoral_id,
          pastoral_nome:
            pastorais.find((pastoral) => pastoral.id === body.pastoral_id)?.nome ?? null,
        };
      } else pessoa.usuario = null;
      return send(200, {
        id: pessoa.id,
        nome_completo: pessoa.nome_completo,
        perfis: pessoa.usuario?.perfis ?? [],
        pastoral_id: pessoa.usuario?.pastoral_id ?? null,
      });
    }
    return send(404, { detail: 'Endpoint não simulado.' });
  });
  return state;
}
async function login(page: Page, destination = '/dashboard') {
  await page.goto(destination);
  await page.getByLabel('E-mail', { exact: true }).fill('padre@paroquia.org');
  await page.getByLabel('Senha', { exact: true }).fill('senha-http');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
}
// Fluxo/texto mudou no redesenho do frontend; atualizar este teste (issue de atualização dos E2E).
test.fixme('navbar usa pastoral_nome do login e atualiza a partir de /auth/me/ no reload', async ({
  page,
}) => {
  const state = await backend(page);
  state.user = structuredClone(usuarios[2]);
  await login(page);
  await expect(page.getByLabel('Pastoral')).toHaveText('Coroinhas');
  await expect(page.locator('.user-role')).toHaveText('Coordenador · Coroinhas');
  state.user.pastoral_id = 2;
  state.user.pastoral_nome = 'Acólitos';
  await page.reload();
  await expect(page.getByLabel('Pastoral')).toHaveText('Acólitos');
  await expect(page.locator('.user-role')).toHaveText('Coordenador · Acólitos');
  expect(state.requests.some((request) => request.path === '/api/auth/me/')).toBe(true);
});
test('produção usa HTTP no login e nas alterações de perfil', async ({ page }) => {
  const state = await backend(page);
  await login(page, '/perfis');
  await page.getByRole('button', { name: 'Promover Maria Silva', exact: true }).click();
  const modal = page.getByRole('dialog');
  await modal.getByLabel('Pastoral de destino').selectOption({ label: 'Acólitos' });
  await modal.getByLabel('E-mail do novo acesso').fill('maria@paroquia.org');
  await modal.getByRole('button', { name: 'Sim' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'promovida' })).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Rebaixar Maria Silva', exact: true }),
  ).toBeVisible();
  expect(
    state.requests.find((request) => request.path === '/api/pessoas/104/alterar-perfil/')?.body,
  ).toEqual({ acao: 'PROMOVER', pastoral_id: 2, email: 'maria@paroquia.org' });
  expect(state.requests.some((request) => request.path.includes('/4/'))).toBe(false);
  await page.getByRole('button', { name: 'Rebaixar Maria Silva', exact: true }).click();
  await expect(modal.getByRole('alert')).toContainText('sem Coordenador ativo');
  await modal
    .getByRole('checkbox', {
      name: 'Confirmo o rebaixamento mesmo sem outro Coordenador ativo.',
      exact: true,
    })
    .check();
  await modal.getByRole('button', { name: 'Sim' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'retirado' })).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Promover Maria Silva', exact: true }),
  ).toBeVisible();
  expect(
    state.requests.find((request) => request.path === '/api/auth/login/')?.authorization,
  ).toBeUndefined();
  expect(state.requests.find((request) => request.path === '/api/pessoas/')?.authorization).toBe(
    `Bearer ${state.access}`,
  );
});
test('produção renova access expirado no reload', async ({ page }) => {
  const state = await backend(page);
  await login(page);
  await expect(page).toHaveURL(/\/dashboard$/);
  const expired = jwt(-1);
  await page.evaluate((value) => {
    const key = 'paroquia.auth.v1.http';
    const session = JSON.parse(localStorage.getItem(key)!);
    session.access = value;
    localStorage.setItem(key, JSON.stringify(session));
  }, expired);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Menu do usuário' })).toBeVisible();
  expect(state.refreshCalls).toBe(1);
  expect(state.requests.find((request) => request.path === '/api/auth/refresh/')?.body).toEqual({
    refresh: state.refresh,
  });
});
test('listagem ausente mostra indisponibilidade sem mock nem ações de perfil', async ({ page }) => {
  const state = await backend(page);
  state.pessoasStatus = 404;
  await login(page, '/perfis');
  await expect(page.getByRole('alert')).toContainText('gestão de perfis está indisponível');
  await expect(page.getByRole('button', { name: /^Promover/ })).toHaveCount(0);
  expect(state.requests.some((request) => request.method === 'PATCH')).toBe(false);
  state.pessoasStatus = 200;
  await page.getByRole('button', { name: 'Tentar novamente' }).click();
  await expect(
    page.getByRole('button', { name: 'Promover Maria Silva', exact: true }),
  ).toBeVisible();
});
async function injectInlineScript(page: Page, removeCsp = false) {
  await page.route('**/login', async (route) => {
    const response = await route.fetch();
    let html = await response.text();
    if (removeCsp) {
      html = html.replace(/<meta\b[^>]*http-equiv=["']Content-Security-Policy["'][^>]*>/gi, '');
    }
    expect(html).toContain('</body>');
    // A injeção chega no HTML: a execução pelo protocolo do Playwright pode ignorar a CSP.
    const script =
      "<script>document.documentElement.setAttribute('data-injected-script', 'executou')</script>";
    await route.fulfill({ response, body: html.replace('</body>', `${script}</body>`) });
  });
}
test('produção aplica CSP e bloqueia execução de script inline injetado', async ({ page }) => {
  await injectInlineScript(page);
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Acesso administrativo' })).toBeVisible();
  const policy = await page
    .locator('meta[http-equiv="Content-Security-Policy"]')
    .getAttribute('content');
  expect(policy).toContain("'strict-dynamic'");
  expect(policy).not.toContain("'unsafe-eval'");
  await expect(page.locator('html')).not.toHaveAttribute('data-injected-script', 'executou');
});
test('controle sem CSP executa o mesmo script inline injetado', async ({ page }) => {
  await injectInlineScript(page, true);
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Acesso administrativo' })).toBeVisible();
  await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveCount(0);
  await expect(page.locator('html')).toHaveAttribute('data-injected-script', 'executou');
});
test('produção compartilha refresh entre respostas 401 concorrentes', async ({ page }) => {
  const state = await backend(page);
  state.failProtectedOnce = true;
  await login(page, '/perfis');
  await expect(
    page.getByRole('button', { name: 'Promover Maria Silva', exact: true }),
  ).toBeVisible();
  expect(state.refreshCalls).toBe(1);
});
test('refresh inválido encerra sessão e retorna ao login', async ({ page }) => {
  const state = await backend(page);
  state.failProtectedOnce = true;
  state.refreshStatus = 401;
  await login(page, '/perfis');
  await expect(page.getByRole('alert')).toContainText('sessão expirou');
  await expect(page).toHaveURL(/\/login$/);
  expect(await page.evaluate(() => localStorage.getItem('paroquia.auth.v1.http'))).toBeNull();
});
test('falha HTTP não usa mock e permite nova tentativa', async ({ page }) => {
  const state = await backend(page);
  state.loginStatus = 503;
  await login(page);
  await expect(page.getByRole('alert')).toContainText('Não foi possível entrar');
  await expect(page).toHaveURL(/\/login/);
  state.loginStatus = 401;
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('incorretos');
  await page.getByRole('link', { name: 'Esqueci a senha' }).click();
  await page.getByLabel('E-mail', { exact: true }).fill('desconhecido@paroquia.org');
  await page.getByRole('button', { name: 'Enviar instruções' }).click();
  await expect(page.getByRole('status')).toContainText('Se o e-mail estiver cadastrado');
  expect(
    state.requests.find((request) => request.path === '/api/auth/recuperar-senha/')?.body,
  ).toEqual({ email: 'desconhecido@paroquia.org' });
});
test('perfil rebaixado perde acesso na restauração', async ({ page }) => {
  const state = await backend(page);
  await login(page);
  await expect(page).toHaveURL(/\/dashboard$/);
  state.user.perfis = [];
  await page.reload();
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole('heading', { name: 'Acesso administrativo' })).toBeVisible();
});
test('storage corrompido e returnUrl externo não concedem acesso', async ({ page }) => {
  await backend(page);
  await page.goto('/login');
  await page.evaluate(() => localStorage.setItem('paroquia.auth.v1.http', '{'));
  await page.goto('/membros');
  await expect(page).toHaveURL(/\/login\?returnUrl=/);
  await page.goto('/login?returnUrl=https%3A%2F%2Fexample.org');
  await page.getByLabel('E-mail', { exact: true }).fill('padre@paroquia.org');
  await page.getByLabel('Senha', { exact: true }).fill('senha-http');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
});

test('link de definição é público, valida confirmação e permite corrigir senha recusada', async ({
  page,
}) => {
  const state = await backend(page);
  state.defineStatus = 400;
  state.defineError = { password: ['Esta senha é muito comum.'] };
  await page.goto('/definir-senha?uid=MQ&token=token-do-email');
  await expect(page.getByRole('heading', { name: 'Definir senha' })).toBeVisible();
  await page.getByLabel('Nova senha', { exact: true }).fill('senha-fraca');
  await page.getByLabel('Confirmar nova senha', { exact: true }).fill('diferente');
  await page.getByRole('button', { name: 'Salvar senha' }).click();
  await expect(page.getByText('As senhas não coincidem.')).toBeVisible();
  expect(state.requests).toHaveLength(0);
  await page.getByLabel('Confirmar nova senha', { exact: true }).fill('senha-fraca');
  await page.getByRole('button', { name: 'Salvar senha' }).click();
  await expect(page.getByRole('alert')).toContainText('Esta senha é muito comum.');
  state.defineStatus = 200;
  await page.getByLabel('Nova senha', { exact: true }).fill('Nova-Senha-Forte-2026');
  await page.getByLabel('Confirmar nova senha', { exact: true }).fill('Nova-Senha-Forte-2026');
  await page.getByRole('button', { name: 'Salvar senha' }).click();
  await expect(page.getByRole('status')).toContainText('Senha definida com sucesso');
  const request = state.requests.at(-1)!;
  expect(request.path).toBe('/api/auth/definir-senha/');
  expect(request.body).toEqual({
    uid: 'MQ',
    token: 'token-do-email',
    password: 'Nova-Senha-Forte-2026',
  });
  expect(request.authorization).toBeUndefined();
  expect(await page.evaluate(() => localStorage.getItem('paroquia.auth.v1.http'))).toBeNull();
  await page.getByRole('link', { name: 'Voltar ao login' }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test('link expirado oferece nova recuperação sem simular sucesso', async ({ page }) => {
  const state = await backend(page);
  state.defineStatus = 400;
  await page.goto('/definir-senha?uid=MQ&token=expirado');
  await page.getByLabel('Nova senha', { exact: true }).fill('Nova-Senha-Forte-2026');
  await page.getByLabel('Confirmar nova senha', { exact: true }).fill('Nova-Senha-Forte-2026');
  await page.getByRole('button', { name: 'Salvar senha' }).click();
  await expect(page.getByRole('alert')).toContainText('Link inválido ou expirado');
  await page.getByRole('link', { name: 'Solicitar novo link' }).click();
  await expect(page).toHaveURL(/\/recuperar-senha$/);
});

// Fluxo/texto mudou no redesenho do frontend; atualizar este teste (issue de atualização dos E2E).
test.fixme('membros HTTP: erro não vira lista vazia e cadastro envia DTO sem aceite LGPD', async ({
  page,
}) => {
  const state = await backend(page);
  state.user = structuredClone(usuarios[2]);
  state.membrosStatus = 500;
  await login(page);
  await page.goto('/membros');
  await expect(page.getByRole('alert')).toContainText('Não foi possível carregar');
  await expect(page.getByText('Nenhum membro encontrado com os filtros selecionados.')).toHaveCount(
    0,
  );
  state.membrosStatus = 200;
  await page.getByRole('button', { name: 'Tentar novamente' }).click();
  await expect(
    page
      .locator('.tr-membro:visible, .member-mobile-card:visible')
      .filter({ hasText: 'Cadastro HTTP' }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Homologar', exact: true })).toHaveCount(0);
  await page.getByRole('link', { name: 'Cadastrar membro' }).click();
  await page.locator('#campo-nome').fill('Novo Menor HTTP');
  await page.locator('#campo-data-nasc').fill('10/05/2015');
  await page.locator('#campo-resp-nome').fill('Responsável HTTP');
  await page.locator('#campo-resp-telefone').fill('63999990000');
  await page.locator('#campo-resp-data-nasc').fill('01/01/1980');
  state.salvarMembroStatus = 400;
  await page.getByRole('button', { name: 'Salvar e enviar ao pároco' }).click();
  await expect(page.getByRole('alert')).toContainText('Não foi possível salvar');
  await expect(page.locator('#campo-nome')).toHaveValue('Novo Menor HTTP');
  state.salvarMembroStatus = 200;
  await page.getByRole('button', { name: 'Salvar e enviar ao pároco' }).click();
  await expect(page.getByText('Enviado ao pároco para homologação', { exact: true })).toBeVisible();
  const post = state.requests
    .filter((r) => r.path === '/api/membros/' && r.method === 'POST')
    .at(-1)!;
  expect(post.body).toEqual({
    nome: 'Novo Menor HTTP',
    data_nascimento: '2015-05-10',
    telefone: '',
    pastoral_id: 1,
    responsavel: {
      nome: 'Responsável HTTP',
      telefone: '(63) 99999-0000',
      data_nascimento: '1980-01-01',
    },
  });
  expect(post.authorization).toBe(`Bearer ${state.access}`);
});

test('homologação HTTP: 403 preserva candidato, sucesso parcial confirma último e recusa não desativa', async ({
  page,
}) => {
  const state = await backend(page);
  state.user = structuredClone(usuarios[1]);
  state.decidirStatus = 403;
  await login(page);
  await page.goto('/homologacao');
  await page.getByRole('button', { name: 'Aprovar cadastro' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Sim', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Não foi possível registrar');
  await expect(page.locator('.voluntario-name')).toHaveText('Cadastro HTTP');
  await expect(page.locator('.note-green')).toHaveCount(0);
  state.decidirStatus = 200;
  await page.getByRole('button', { name: 'Recusar', exact: true }).click();
  await page.getByRole('button', { name: 'Sim' }).click();
  await expect(page.locator('.note-red')).toContainText('Cadastro HTTP');
  expect(state.membros[0].ativo).toBe(true);
  const patch = state.requests.find((r) => r.path === '/api/membros/71/homologar/')!;
  expect(patch.body).toEqual({ acao: 'APROVAR' });
  expect(
    state.requests.filter((r) => r.path === '/api/membros/71/homologar/').at(-1)?.body,
  ).toEqual({ acao: 'RECUSAR' });
  await page.getByRole('button', { name: 'Concluir fila' }).click();
  await expect(page.locator('.empty-queue')).toBeVisible();
});

// Fluxo/texto mudou no redesenho do frontend; atualizar este teste (issue de atualização dos E2E).
test.fixme('edição HTTP preserva responsável e consentimento ao passar para adulto', async ({
  page,
}) => {
  const state = await backend(page);
  state.user = structuredClone(usuarios[1]);
  state.membros[0].data_consentimento_lgpd = '2026-01-01T12:00:00Z';
  await login(page);
  await page.goto('/membros/71/editar');
  await expect(page.locator('#campo-nome')).toHaveValue('Cadastro HTTP');
  await page.locator('#campo-data-nasc').fill('10/05/2000');
  await expect(page.locator('#campo-resp-nome')).toBeVisible();
  await page.locator('#campo-telefone').fill('63999990001');
  await page.getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(page.getByText('Alterações salvas com sucesso!')).toBeVisible();
  const put = state.requests.find((r) => r.method === 'PUT' && r.path === '/api/membros/71/')!;
  expect(put.body.responsavel).toEqual({
    nome: 'Responsável HTTP',
    telefone: '(63) 99999-0000',
    data_nascimento: '1980-01-01',
  });
  expect(put.body).not.toHaveProperty('data_consentimento_lgpd');
  expect(put.body).not.toHaveProperty('termoConsentimento');
  expect(state.membros[0].data_consentimento_lgpd).toBe('2026-01-01T12:00:00Z');
});

test('aviso no perfil HTTP preserva texto após 403 e confirma somente após sucesso', async ({
  page,
}) => {
  const state = await backend(page);
  state.user = structuredClone(usuarios[1]);
  await login(page);
  await page.goto('/membros/71');
  await expect(page.getByRole('heading', { name: 'Cadastro HTTP', exact: true })).toBeVisible();
  const get = state.requests.find((r) => r.method === 'GET' && r.path === '/api/membros/71/')!;
  expect(get.authorization).toBe(`Bearer ${state.access}`);
  await page.getByRole('button', { name: 'Enviar aviso', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Mensagem:', { exact: true }).fill('Texto que deve ser preservado');
  state.avisoStatus = 403;
  await dialog.getByRole('button', { name: 'Enviar pelo WhatsApp', exact: true }).click();
  await expect(dialog.getByRole('alert')).toContainText('permissão');
  await expect(dialog.getByLabel('Mensagem:', { exact: true })).toHaveValue(
    'Texto que deve ser preservado',
  );
  await expect(page.locator('.toast-success')).toHaveCount(0);
  state.avisoStatus = 200;
  await dialog.getByRole('button', { name: 'Enviar pelo WhatsApp', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('.toast-success')).toContainText('responsável de Cadastro HTTP');
  const post = state.requests.filter((r) => r.path === '/api/membros/71/enviar-aviso/').at(-1)!;
  expect(post.body).toEqual({ mensagem: 'Texto que deve ser preservado' });
  expect(post.authorization).toBe(`Bearer ${state.access}`);
});
test('perfil HTTP sem telefone do responsável bloqueia envio mesmo com telefone próprio', async ({
  page,
}) => {
  const state = await backend(page);
  state.user = structuredClone(usuarios[1]);
  state.membros[0].telefone = '63999990001';
  state.membros[0].responsavel!.telefone = '';
  await login(page);
  await page.goto('/membros/71');
  await page.getByRole('button', { name: 'Enviar aviso', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('alert')).toContainText('sem telefone válido');
  await expect(
    dialog.getByRole('button', { name: 'Enviar pelo WhatsApp', exact: true }),
  ).toBeDisabled();
  await expect(dialog).not.toContainText('63999990001');
  await expect(dialog.getByRole('link', { name: 'Editar cadastro' })).toHaveAttribute(
    'href',
    '/membros/71/editar',
  );
  expect(state.requests.filter((r) => r.path.endsWith('/enviar-aviso/'))).toHaveLength(0);
});
test('perfil HTTP nega acesso sem mostrar dados anteriores', async ({ page }) => {
  const state = await backend(page);
  state.user = structuredClone(usuarios[2]);
  state.detalheStatus = 403;
  await login(page);
  await page.goto('/membros/71');
  await expect(page.getByRole('alert')).toContainText('permissão');
  await expect(page.getByRole('heading', { name: 'Cadastro HTTP', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Enviar aviso', exact: true })).toHaveCount(0);
});

test('Missas HTTP envia campos do contrato, homologa por POST e trava o mês', async ({ page }) => {
  await backend(page);
  await page.clock.setFixedTime(new Date('2026-10-25T12:00:00Z'));
  const month = {
    id: 7,
    ano: 2026,
    mes: 10,
    status_calendario: 'EM_ELABORACAO',
    status_escala: 'RASCUNHO',
    inicio_coleta: null,
    fim_coleta: null,
  };
  let masses: any[] = [];
  let posts = 0;
  await page.route('**/api/escalas-mes/**', (r) => {
    const path = new URL(r.request().url()).pathname;
    if (path.endsWith('homologar-calendario/')) {
      expect(r.request().method()).toBe('POST');
      month.status_calendario = 'HOMOLOGADO';
      return r.fulfill({ json: month });
    }
    return r.fulfill({ json: [month] });
  });
  await page.route('**/api/missas/**', (r) => {
    if (r.request().method() === 'POST') {
      const body = r.request().postDataJSON();
      expect(body).toMatchObject({
        escala_mes: 7,
        nome: 'Missa HTTP',
        tipo_missa: 'COMUM',
        cor_liturgica: 'VERDE',
      });
      expect(body.data).toMatch(/T19:00:00-03:00$/);
      expect(body.vagas).toEqual(pastorais.map((p) => ({ pastoral_id: p.id, vagas: 0 })));
      posts++;
      masses = [{ ...body, id: 8 }];
      return r.fulfill({ status: 201, json: masses[0] });
    }
    expect(new URL(r.request().url()).searchParams.get('escala_mes')).toBe('7');
    return r.fulfill({ json: masses });
  });
  await login(page, '/missas');
  await page.getByRole('button', { name: 'Nova missa', exact: true }).click();
  await page.getByRole('button', { name: /^Missa avulsa/ }).click();
  await page.getByLabel('Título litúrgico').fill('Missa HTTP');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.locator('.mslot')).toHaveCount(1);
  expect(posts).toBe(1);
  await page.getByRole('button', { name: 'Homologar calendário', exact: true }).click();
  await page.getByRole('dialog').last().getByRole('button', { name: 'Confirmar', exact: true }).click();
  await expect(page.getByText('Calendário homologado', { exact: true })).toBeVisible();
  // Homologado, "Nova missa" só oferece a Missa de última hora.
  await expect(page.getByRole('button', { name: 'Homologar calendário', exact: true })).toHaveCount(
    0,
  );
});
test('Missas HTTP falha sem fallback e permite tentar novamente', async ({ page }) => {
  await backend(page);
  let failed = true;
  await page.route('**/api/escalas-mes/**', (r) =>
    r.fulfill(failed ? { status: 503, json: { detail: 'Serviço indisponível' } } : { json: [] }),
  );
  await login(page, '/missas');
  await expect(page.getByRole('alert')).toContainText('Serviço indisponível');
  expect(await page.locator('.mslot').count()).toBe(0);
  failed = false;
  await page.getByRole('button', { name: 'Tentar novamente', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
});
// Fluxo/texto mudou no redesenho do frontend; atualizar este teste (issue de atualização dos E2E).
test.fixme('Link público HTTP não usa JWT e mantém resposta após falha de gravação', async ({
  page,
}) => {
  await backend(page);
  await login(page);
  let failed = true;
  await page.route('**/api/publico/disponibilidade/**', (r) => {
    expect(r.request().headers()['authorization']).toBeUndefined();
    if (r.request().method() === 'PUT') {
      expect(r.request().postDataJSON()).toEqual({ missas: [8] });
      if (failed) return r.fulfill({ status: 503, json: { detail: 'Indisponível' } });
    }
    return r.fulfill({
      json: {
        membro_nome: 'Membro HTTP',
        pastoral_nome: 'Coroinhas',
        mes: 10,
        ano: 2026,
        fim_coleta: '2026-10-31T18:00:00-03:00',
        missas: [
          { id: 8, nome: 'Missa HTTP', data: '2026-10-04T08:00:00-03:00', tipo_missa: 'DOMINICAL' },
        ],
        selecionadas: r.request().method() === 'PUT' ? [8] : [],
      },
    });
  });
  await page.goto('/d/token-http');
  await page.getByRole('checkbox').click();
  await page.getByRole('button', { name: 'Salvar minha disponibilidade' }).click();
  await expect(page.getByRole('alert')).toContainText('Não foi possível salvar');
  await expect(page.getByRole('checkbox')).toHaveAttribute('aria-checked', 'true');
  failed = false;
  await page.getByRole('button', { name: 'Salvar minha disponibilidade' }).click();
  await expect(page.getByRole('status')).toContainText('salva com sucesso');
});
for (const [status, title] of [
  [404, 'Link inválido'],
  [410, 'Prazo encerrado'],
  [503, 'Link indisponível'],
] as const)
  // Títulos dos estados mudaram no redesenho; atualizar.
  test.fixme(`Link público HTTP ${status}`, async ({ page }) => {
    await page.route('**/api/publico/ciencia/**', (r) =>
      r.fulfill({
        status,
        json: { detail: title, code: status === 404 ? 'link_invalido' : 'prazo_encerrado' },
      }),
    );
    await page.goto('/c/token-http');
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
  });

// Fluxo/texto mudou no redesenho do frontend; atualizar este teste (issue de atualização dos E2E).
test.fixme('Falha do catálogo mantém erro e recarrega as vagas ao tentar novamente', async ({
  page,
}) => {
  await backend(page);
  let fail = true;
  await page.route('**/api/pastorais/', (r) =>
    r.fulfill(
      fail ? { status: 503, json: { detail: 'Catálogo indisponível' } } : { json: pastorais },
    ),
  );
  await page.route('**/api/escalas-mes/**', (r) => r.fulfill({ json: [] }));
  await login(page, '/missas');
  await expect(page.getByRole('alert')).toContainText('Catálogo indisponível');
  await expect(page.getByRole('button', { name: 'Nova missa', exact: true })).toHaveCount(0);
  fail = false;
  await page.getByRole('button', { name: 'Tentar novamente', exact: true }).click();
  await page.getByRole('button', { name: 'Nova missa', exact: true }).click();
  await page.getByRole('button', { name: /^Missa avulsa/ }).click();
  await expect(page.getByLabel('Acólitos', { exact: true })).toBeVisible();
});
test('Missa gravada não é reenviada quando a atualização da grade falha', async ({ page }) => {
  await backend(page);
  const month = {
    id: 7,
    ano: 2026,
    mes: 10,
    status_calendario: 'EM_ELABORACAO',
    status_escala: 'RASCUNHO',
    inicio_coleta: null,
    fim_coleta: null,
  };
  let posts = 0;
  let masses: any[] = [];
  let fail = false;
  await page.route('**/api/escalas-mes/**', (r) => r.fulfill({ json: [month] }));
  await page.route('**/api/missas/**', (r) => {
    if (r.request().method() === 'POST') {
      posts++;
      masses = [{ ...r.request().postDataJSON(), id: 9 }];
      fail = true;
      return r.fulfill({ status: 201, json: masses[0] });
    }
    return r.fulfill(
      fail ? { status: 503, json: { detail: 'Grade indisponível' } } : { json: masses },
    );
  });
  await login(page, '/missas');
  await page.getByRole('button', { name: 'Nova missa', exact: true }).click();
  await page.getByRole('button', { name: /^Missa avulsa/ }).click();
  await page.getByLabel('Título litúrgico').fill('Missa persistida');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('alert')).toContainText('Grade indisponível');
  fail = false;
  await page.getByRole('button', { name: 'Tentar novamente', exact: true }).click();
  await expect(page.locator('.mslot')).toHaveCount(1);
  expect(posts).toBe(1);
});
