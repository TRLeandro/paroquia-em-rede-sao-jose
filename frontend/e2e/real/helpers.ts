import { expect, Page, APIRequestContext } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
export const password = 'DevParoquia123!';
export const today = new Date(process.env['E2E_NOW'] ?? '2026-10-28T12:00:00-03:00');
export const cycle = new Date(today.getFullYear(), today.getMonth(), 1, 12);
export const year = cycle.getFullYear();
export const month = cycle.getMonth() + 1;
export async function login(page: Page, email = 'admin@paroquia.local', route = '/dashboard') {
  await page.clock.setFixedTime(today);
  await page.goto(route);
  await page.getByLabel('E-mail', { exact: true }).fill(email);
  await page.getByLabel('Senha', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.locator('main h1')).toBeVisible();
  await expect(page).not.toHaveURL(/login/, { timeout: 30000 });
  if (new URL(page.url()).pathname === '/aceite-lgpd') {
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Aceitar e continuar' }).click();
    await expect(page).not.toHaveURL(/aceite-lgpd/);
  }
}
const csrfTokens = new Map<string, string>();
export async function token(request: APIRequestContext, email = 'admin@paroquia.local') {
  const csrf = (await (await request.get('/api/auth/csrf/')).json()).csrfToken;
  const r = await request.post('/api/auth/login/', {
    data: { email, password },
    headers: { 'X-CSRFToken': csrf },
  });
  expect(r.status()).toBe(200);
  const access = (await request.storageState()).cookies.find(
    (c) => c.name === 'paroquia_access',
  )!.value;
  csrfTokens.set(access, csrf);
  return access;
}
export function headers(access: string) {
  return { Authorization: `Bearer ${access}`, 'X-CSRFToken': csrfTokens.get(access) ?? '' };
}
export async function json(request: APIRequestContext, url: string, access: string) {
  const r = await request.get('/api/' + url, { headers: headers(access) });
  expect(r.ok(), `${url}: ${r.status()}`).toBeTruthy();
  return r.json();
}
export async function post(request: APIRequestContext, url: string, access: string, data = {}) {
  const r = await request.post('/api/' + url, { headers: headers(access), data });
  expect(r.ok(), `${url}: ${r.status()} ${await r.text()}`).toBeTruthy();
  return r.json();
}
export async function aceitarLgpdMembro(request: APIRequestContext, access: string, id: number) {
  if ((await json(request, `membros/${id}/`, access)).data_consentimento_lgpd) return;
  const antes = logLinks('l').length;
  await post(request, `membros/${id}/reenviar-lgpd/`, access);
  await expect.poll(() => logLinks('l').length).toBeGreaterThan(antes);
  const token = new URL(logLinks('l').at(-1)!).pathname.split('/l/')[1];
  const resposta = await request.post(`/api/publico/lgpd/${token}/`, { data: { aceito: true } });
  expect(resposta.ok()).toBe(true);
}
export function logLinks(kind: 'd' | 'c' | 'l' | 'senha') {
  const log = readFileSync('test-results/real/backend.log', 'utf8');
  return [
    ...log.matchAll(
      kind === 'senha'
        ? /http:\/\/[^\s]+\/definir-senha\?uid=[^\s]+/g
        : new RegExp(`http://[^\\s]+/${kind}/[^\\s]+`, 'g'),
    ),
  ].map((m) => m[0]);
}
export function control(action: string, ...ids: number[]) {
  const python =
    process.env['E2E_PYTHON'] ??
    (process.platform === 'win32'
      ? '../backend/.venv/Scripts/python.exe'
      : '../backend/.venv/bin/python');
  execFileSync(python, ['e2e/real/control.py', action, ...ids.map(String)], {
    stdio: 'pipe',
  });
}
export async function confirm(page: Page) {
  // Aceita os rótulos de confirmação usados pelos diferentes diálogos.
  const sim = { name: /^(Confirmar$|Sim(,|$)|Excluir missas?$|Desativar$|Desligar$)/ };
  const dialog = page
    .getByRole('dialog')
    .filter({ has: page.getByRole('button', sim) })
    .last();
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', sim).click();
  await expect(dialog).toHaveCount(0);
}
export async function noOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}
