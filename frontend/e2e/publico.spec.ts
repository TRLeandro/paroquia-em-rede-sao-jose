import { expect, test } from '@playwright/test';
for (const width of [360, 720, 1024, 1440])
  test(`Disponibilidade pública por teclado em ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/d/demo');
    await expect(page.getByRole('heading', { name: /Quando você pode servir/ })).toBeVisible();
    const row = page.getByRole('checkbox').first();
    await row.focus();
    await page.keyboard.press('Space');
    await expect(row).toHaveAttribute('aria-checked', 'true');
    await page.getByRole('button', { name: 'Salvar minha disponibilidade' }).click();
    await expect(page.getByRole('status')).toContainText('Resposta salva');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({ path: info.outputPath('disponibilidade.png'), fullPage: true });
  });
for (const [token, title] of [
  ['invalido', 'Este link não é válido'],
  ['encerrado', 'O prazo de envio terminou'],
  ['indisponivel', 'Não foi possível carregar o formulário'],
])
  test(`Disponibilidade: ${title}`, async ({ page }) => {
    await page.goto('/d/' + token);
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
    if (token === 'indisponivel')
      await expect(page.getByRole('button', { name: 'Tentar novamente' })).toBeVisible();
  });
test('Ciência é pública e confirma convocação', async ({ page }) => {
  await page.goto('/c/demo');
  await page.getByRole('button', { name: 'Confirmar ciência' }).click();
  await expect(page.getByRole('status')).toContainText('Ciência confirmada');
});
for (const width of [360, 1024])
  test(`Disponibilidade pública selecionando pelo calendário em ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/d/demo');
    await expect(page.getByRole('heading', { name: /Quando você pode servir/ })).toBeVisible();
    const dia4 = page.locator('button.cal-d[aria-label^="Dia 4 de "]');
    const row4 = page.getByRole('checkbox', { name: /04\/10 08:00/ });
    await dia4.click();
    await expect(dia4).toHaveAttribute('aria-pressed', 'true');
    await expect(row4).toHaveAttribute('aria-checked', 'true');
    await dia4.click();
    await expect(dia4).toHaveAttribute('aria-pressed', 'false');
    await expect(row4).toHaveAttribute('aria-checked', 'false');
    await dia4.click();
    await page.getByRole('button', { name: 'Salvar minha disponibilidade' }).click();
    await expect(page.getByRole('status')).toContainText('Resposta salva');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
