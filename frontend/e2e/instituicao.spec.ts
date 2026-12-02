import { expect, test } from '@playwright/test';

const BRAIN_DIR = '/home/leandro/.gemini/antigravity/brain/ba9b712b-5426-400a-8689-2939e8abf7bb';

for (const width of [360, 1440]) {
  test(`White-Label: personaliza identidade, cria comunidade e exibe na tela pública (${width}px)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/configuracoes');
    await expect(page).toHaveURL(/\/login\?returnUrl=/);

    await page.getByLabel('E-mail', { exact: true }).fill('admin@paroquia.org');
    await page.getByLabel('Senha', { exact: true }).fill('Senha-Forte-2026');
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page).toHaveURL(/\/configuracoes$/);

    const secaoInst = page.locator('[data-section="identidade-institucional"]');
    await expect(secaoInst).toBeVisible();
    await expect(page.locator('[data-section="comunidades-capelas"]')).toBeVisible();

    // Altera nome, seleciona cor verde (#1B4332) e modelo grade_pastorais
    await secaoInst.locator('#inst-sistema-nome').fill('Escala Matriz');
    await secaoInst.locator('#inst-nome-curto').fill('Paróquia São José');
    await secaoInst.getByRole('radio', { name: /Verde \(#1B4332\)/ }).click();
    await expect(secaoInst.getByRole('status')).toContainText('AA');
    await secaoInst.getByRole('radio', { name: /Grade por pastoral/ }).click();
    await secaoInst.getByRole('button', { name: 'Salvar', exact: true }).click();

    await expect(page.locator('.brand-name')).toContainText('Escala Matriz');
    await expect(page.locator('.brand-sub')).toContainText('Paróquia São José');
    const navyVar = await page.evaluate(() =>
      document.documentElement.style.getPropertyValue('--navy'),
    );
    expect(navyVar).toBe('#1B4332');

    // Cria nova comunidade ativa
    const secaoCom = page.locator('[data-section="comunidades-capelas"]');
    await secaoCom.getByRole('button', { name: 'Nova comunidade' }).click();
    const dlg = page.getByRole('dialog');
    await dlg.locator('#cfg-com-nome').fill('Capela São Pedro');
    await dlg.locator('#cfg-com-sigla').fill('csp');
    await dlg.getByRole('button', { name: 'Cadastrar', exact: true }).click();
    await expect(secaoCom).toContainText('Capela São Pedro');
    await expect(secaoCom).toContainText('CSP');

    // Sem overflow horizontal
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({
      path: `${BRAIN_DIR}/configuracoes-whitelabel-${width}.png`,
      fullPage: true,
    });
  });
}

test('Coordenador sem permissão não vê seções institucionais nem comunidades', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('E-mail', { exact: true }).fill('coord@paroquia.org');
  await page.getByLabel('Senha', { exact: true }).fill('Senha-Forte-2026');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto('/configuracoes');
  await expect(page.getByRole('heading', { name: 'Configurações' })).toBeVisible();
  await expect(page.locator('[data-section="identidade-institucional"]')).toHaveCount(0);
  await expect(page.locator('[data-section="comunidades-capelas"]')).toHaveCount(0);
});
