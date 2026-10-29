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
}
export async function token(request: APIRequestContext, email = 'admin@paroquia.local') {
  const r = await request.post('/api/auth/login/', { data: { email, password } });
  expect(r.status()).toBe(200);
  return (await r.json()).access as string;
}
export function headers(access: string) {
  return { Authorization: `Bearer ${access}` };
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
export function logLinks(kind: 'd' | 'c' | 'senha') {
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
  execFileSync('../backend/.venv/bin/python', ['e2e/real/control.py', action, ...ids.map(String)], {
    stdio: 'pipe',
  });
}
export async function confirm(page: Page) {
  // Aceita "Sim" e variações do protótipo como "Sim, homologar" e "Sim, convocar".
  const sim = { name: /^Sim(,|$)/ };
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
