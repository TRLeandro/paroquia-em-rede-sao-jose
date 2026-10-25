import { expect, test } from '@playwright/test';

for (const width of [360, 1440]) {
  test(`calendário: alterna gestão e consulta de vagas preservando o formulário em ${width}px`, async ({
    page,
  }) => {
    await page.clock.setFixedTime(new Date('2026-10-25T12:00:00Z'));
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/login');
    await page.getByLabel('E-mail', { exact: true }).fill('coord@paroquia.org');
    await page.getByLabel('Senha', { exact: true }).fill('Senha-Forte-2026');
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await page.waitForURL('**/dashboard');
    await page.goto('/calendario');
    await page.getByLabel('Título litúrgico').fill('Rascunho preservado');
    await page.getByRole('button', { name: 'Missas e vagas', exact: true }).click();
    const consulta = page.getByRole('region', { name: 'Missas e vagas', exact: true });
    await expect(consulta.locator('.mslot.solene').first()).toBeVisible();
    await consulta.locator('.mslot.solene').first().click();
    await expect(
      consulta.getByRole('heading', { name: 'Vagas requeridas por pastoral' }),
    ).toBeVisible();
    await consulta.getByRole('button', { name: 'Lista', exact: true }).click();
    await expect(consulta.locator('.linha').first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await consulta.getByRole('button', { name: 'Próximo mês', exact: true }).click();
    await expect(consulta.getByText('Novembro 2026', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Gestão do calendário', exact: true }).click();
    await expect(page.getByLabel('Título litúrgico')).toHaveValue('Rascunho preservado');
    await page.getByRole('button', { name: 'Missas e vagas', exact: true }).click();
    await expect(consulta.getByText('Novembro 2026', { exact: true })).toBeVisible();
    await expect(consulta.getByRole('button', { name: 'Lista', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });
}

for (const width of [360, 390, 480, 1440]) {
  test(`calendário: criação, edição, exclusão e submissão em ${width}px`, async ({
    page,
  }, testInfo) => {
    await page.clock.setFixedTime(new Date('2026-10-25T12:00:00Z'));
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/login');
    await page.getByLabel('E-mail', { exact: true }).fill('coord@paroquia.org');
    await page.getByLabel('Senha', { exact: true }).fill('Senha-Forte-2026');
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await page.waitForURL('**/dashboard');
    await page.goto('/calendario');
    await expect(page.locator('.mslot')).toHaveCount(28);
    await expect(page.locator('[data-acao="homologar"]')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    if (width === 1440) {
      const grid = await page.locator('.calendar-panel').boundingBox();
      const form = await page.locator('.cal-aside').boundingBox();
      expect(form!.x).toBeGreaterThan(grid!.x + grid!.width);
    } else {
      const grid = await page.locator('.calendar-panel').boundingBox();
      const form = await page.locator('.cal-aside').boundingBox();
      expect(form!.y).toBeGreaterThan(grid!.y);
    }
    await page.screenshot({ path: testInfo.outputPath('calendario.png'), fullPage: true });
    await page.getByRole('button', { name: 'Nova celebração', exact: true }).click();
    await page.getByLabel('Data', { exact: true }).fill('2026-10-30');
    await page.getByLabel('Horário', { exact: true }).fill('18:30');
    await page.getByLabel('Título litúrgico').fill('Celebração fictícia');
    await page.getByLabel('Cor litúrgica', { exact: true }).selectOption('Roxo');
    await page.getByLabel('Servidores', { exact: true }).fill('3');
    await page.getByRole('button', { name: 'Salvar', exact: true }).click();
    await expect(page.locator('.mslot')).toHaveCount(29);
    await page.getByRole('button', { name: /Celebração fictícia, 2026-10-30/ }).click();
    await expect(page.getByLabel('Cor litúrgica', { exact: true })).toHaveValue('Roxo');
    await page.getByLabel('Título litúrgico').fill('Celebração editada');
    await page.getByRole('button', { name: 'Salvar', exact: true }).click();
    await expect(
      page.getByRole('button', { name: /Celebração editada, 2026-10-30/ }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Excluir', exact: true }).click();
    await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
    await expect(page.locator('.mslot')).toHaveCount(29);
    await page.getByRole('button', { name: 'Excluir', exact: true }).click();
    await page.getByRole('button', { name: 'Confirmar exclusão', exact: true }).click();
    await expect(page.locator('.mslot')).toHaveCount(28);
    await page.getByRole('button', { name: 'Próximo mês', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Calendário de novembro' })).toBeVisible();
    await page.getByRole('button', { name: 'Próximo mês', exact: true }).click();
    await page.getByRole('button', { name: 'Abrir mês', exact: true }).click();
    await expect(page.getByText('Em elaboração', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Submeter para o Pároco', exact: true }).click();
    await expect(page.getByText('Aguardando pároco', { exact: true })).toBeVisible();
  });
}
for (const email of ['padre@paroquia.org', 'admin@paroquia.org']) {
  test(`calendário: homologação confirmada para ${email}`, async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-10-25T12:00:00Z'));
    await page.goto('/login');
    await page.getByLabel('E-mail', { exact: true }).fill(email);
    await page.getByLabel('Senha', { exact: true }).fill('Senha-Forte-2026');
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await page.waitForURL('**/dashboard');
    await page.goto('/calendario');
    await page.getByRole('button', { name: 'Homologar calendário', exact: true }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
    await expect(page.getByText('Em elaboração', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Homologar calendário', exact: true }).click();
    await page.getByRole('button', { name: 'Confirmar homologação', exact: true }).click();
    await expect(page.getByText('Homologado', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Nova celebração', exact: true })).toBeDisabled();
  });
}
