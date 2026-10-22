import { expect, test, Page } from '@playwright/test';
import { usuarios, pessoas, pastorais } from '../src/app/core/auth/mock-data';
function jwt(seconds: number, id = 1) {
  return `${Buffer.from('{}').toString('base64url')}.${Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + seconds, user_id: id })).toString('base64url')}.http-test`;
}
async function backend(page: Page) {
  const state = {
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
    if (path === '/api/pastorais/') return send(200, pastorais);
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
test('navbar usa pastoral_nome do login e atualiza a partir de /auth/me/ no reload', async ({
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
  await modal.getByRole('button', { name: 'Confirmar promoção' }).click();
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
  await modal.getByRole('button', { name: 'Confirmar rebaixamento' }).click();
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
