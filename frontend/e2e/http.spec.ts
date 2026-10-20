import { expect, test, Page } from '@playwright/test';
import { usuarios, pastorais } from '../src/testing/fixtures';
function jwt(seconds: number, id = 1) {
  return `${Buffer.from('{}').toString('base64url')}.${Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + seconds, user_id: id })).toString('base64url')}.http-test`;
}
async function backend(page: Page) {
  const state = {
    user: { ...usuarios[0] } as {
      id: number;
      nome: string;
      email: string;
      perfil: string;
      pastoral_id: number | null;
    },
    users: usuarios.map((user) => ({ ...user })) as any[],
    access: jwt(900),
    refresh: jwt(86400),
    refreshCalls: 0,
    loginStatus: 200,
    refreshStatus: 200,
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
    if (!authorization) return send(401, { detail: 'Bearer ausente.' });
    if (path === '/api/auth/me/') return send(200, state.user);
    if (state.failProtectedOnce && !state.failed.has(path)) {
      state.failed.add(path);
      return send(401, { detail: 'Access expirado.' });
    }
    if (path === '/api/usuarios/') return send(200, state.users);
    if (path === '/api/pastorais/') return send(200, pastorais);
    const match = path.match(/^\/api\/usuarios\/(\d+)\/alterar-perfil\/$/);
    if (match) {
      const user = state.users.find((user) => user.id === Number(match[1]));
      if (body.perfil === 'COORDENADOR' && body.substituir_coordenador)
        state.users
          .filter(
            (candidate) =>
              candidate.perfil === 'COORDENADOR' && candidate.pastoral_id === body.pastoral_id,
          )
          .forEach((candidate) => (candidate.perfil = 'MEMBRO'));
      Object.assign(user, body);
      return send(200, user);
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
test('produção usa HTTP no login e nas alterações de perfil', async ({ page }) => {
  const state = await backend(page);
  await login(page, '/perfis');
  await page.getByRole('button', { name: 'Promover Maria Silva', exact: true }).click();
  const modal = page.getByRole('dialog');
  await modal.getByLabel('Pastoral de destino').selectOption({ label: 'Acólitos' });
  await modal.getByRole('button', { name: 'Confirmar promoção' }).click();
  await expect(page.getByRole('status')).toContainText('promovido');
  expect(
    state.requests.find((request) => request.path === '/api/usuarios/4/alterar-perfil/')?.body,
  ).toEqual({ perfil: 'COORDENADOR', pastoral_id: 2, substituir_coordenador: false });
  expect(state.requests.some((request) => request.path.includes('/104/'))).toBe(false);
  await page.getByRole('button', { name: 'Rebaixar Maria Silva', exact: true }).click();
  await modal.getByRole('button', { name: 'Confirmar rebaixamento' }).click();
  await expect(page.getByRole('status')).toContainText('rebaixado');
  expect(
    state.requests.find((request) => request.path === '/api/auth/login/')?.authorization,
  ).toBeUndefined();
  expect(state.requests.find((request) => request.path === '/api/usuarios/')?.authorization).toBe(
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
  state.user.perfil = 'MEMBRO';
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
