import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
mkdirSync('e2e/visual', { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const screens = [
  'painel',
  'membros',
  'cadastro',
  'perfil',
  'homologar',
  'escalas',
  'calendario',
  'missa-ultima-hora',
  'perfis',
  'disponibilidade',
  'ciencia',
  'login',
];
for (const width of [390, 768, 1024, 1440]) {
  const page = await browser.newPage({
    viewport: { width, height: 1000 },
    timezoneId: 'America/Sao_Paulo',
  });
  await page.goto('http://localhost:5050/#inicio');
  await page.getByRole('button', { name: 'Pároco', exact: true }).click();
  for (const screen of screens) {
    await page.goto(`http://localhost:5050/#${screen}`);
    await page.locator('[data-screen-label]').first().waitFor({ state: 'visible' });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `e2e/visual/prototipo-${screen}-${width}.png`, fullPage: true });
  }
  await page.close();
}
await browser.close();
writeFileSync(
  'e2e/visual/prototipo-capturas.json',
  JSON.stringify(
    {
      source: 'docs/design/prototipo/index.html',
      profile: 'Pároco',
      screens,
      widths: [390, 768, 1024, 1440],
      data: 'Dados originais do protótipo',
    },
    null,
    2,
  ) + '\n',
);
