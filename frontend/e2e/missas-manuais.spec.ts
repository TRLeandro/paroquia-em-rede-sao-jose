import { expect, test } from '@playwright/test';
for (const width of [360, 1440])
  test(`Última hora: convocar e acompanhar ciência em ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/missas');
    await page.getByLabel('E-mail', { exact: true }).fill('admin@paroquia.org');
    await page.getByLabel('Senha', { exact: true }).fill('Senha-Forte-2026');
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await page.getByRole('button', { name: 'Nova missa' }).click();
    await page.getByRole('button', { name: /Missa de última hora/ }).click();
    await page.getByLabel('Título litúrgico').fill('Celebração extraordinária');
    await page.getByLabel('Acólitos', { exact: true }).fill('1');
    // O app não usa Zone.js: o estado do item atualiza logo depois do clique, então espera em vez de .check().
    const membro = page.getByRole('checkbox').first();
    await membro.click();
    await expect(membro).toHaveAttribute('aria-checked', 'true');
    await page.getByRole('button', { name: 'Criar missa', exact: true }).click();
    await page.getByRole('dialog').last().getByRole('button', { name: 'Sim, convocar' }).click();
    await expect(page.getByRole('heading', { name: 'Ciências da convocação' })).toBeVisible();
    await expect(page.getByText(/Aguardando ciência/)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
