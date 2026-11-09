import { expect, Page, test } from '@playwright/test';
async function login(page: Page) {
  await page.clock.setFixedTime(new Date('2026-10-25T12:00:00Z'));
  await page.goto('/missas');
  await page.getByLabel('E-mail', { exact: true }).fill('padre@paroquia.org');
  await page.getByLabel('Senha', { exact: true }).fill('Senha-Forte-2026');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByRole('heading', { name: /^Missas de /, exact: false })).toBeVisible();
}
for (const width of [360, 760, 1440])
  // Fluxo mudou no redesenho do protótipo; atualizar este teste (issue de atualização dos E2E). Gerar missas do mês virou pop-up com os horários.
  test.fixme(`Missas: gerar, editar, homologar e iniciar escala em ${width}px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await login(page);
    await page.getByRole('button', { name: 'Nova missa', exact: true }).click();
    await page.getByRole('button', { name: /^Gerar missas do mês Cria/ }).click();
    await page.getByRole('button', { name: 'Novo horário', exact: true }).click();
    let dialog = page.getByRole('dialog').last();
    await expect(dialog.getByLabel('Acólitos')).toBeVisible();
    await dialog.getByLabel('Título litúrgico').fill('Missa de teste');
    await dialog.getByLabel('Dia').selectOption({ label: 'Quarta' });
    await dialog.getByLabel('Coroinhas', { exact: true }).fill('2');
    await dialog.getByRole('button', { name: 'Salvar', exact: true }).click();
    await page.getByRole('button', { name: 'Gerar missas do mês', exact: true }).click();
    await page.getByRole('dialog').last().getByRole('button', { name: 'Sim', exact: true }).click();
    await expect(page.locator('.mslot').first()).toBeVisible();
    await page.locator('.mslot').first().click();
    dialog = page.getByRole('dialog').last();
    await dialog.getByLabel('Título litúrgico').fill('Missa editada');
    await dialog.getByRole('button', { name: 'Salvar', exact: true }).click();
    await page.getByRole('button', { name: 'Homologar calendário', exact: true }).click();
    await page.getByRole('dialog').last().getByRole('button', { name: 'Confirmar', exact: true }).click();
    await expect(page.getByText('Calendário homologado', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Nova missa', exact: true })).toHaveCount(0);
    await page.screenshot({ path: info.outputPath('missas.png'), fullPage: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    if (width < 761) await page.getByRole('button', { name: 'Abrir menu' }).click();
    await page.locator('nav').getByRole('link', { name: 'Escalas', exact: true }).click();
    await page.getByRole('button', { name: 'Abrir coleta', exact: true }).click();
    await page.getByLabel('Prazo para resposta').fill('2026-10-31');
    await page.getByLabel('Hora do prazo').selectOption('18');
    await page.getByLabel('Minutos do prazo').selectOption('00');
    await page
      .getByRole('dialog')
      .last()
      .getByRole('button', { name: 'Abrir coleta', exact: true })
      .click();
    await page.getByRole('dialog').last().getByRole('button', { name: 'Sim', exact: true }).click();
    await page.clock.setFixedTime(new Date('2026-10-31T21:00:01Z'));
    await page.getByRole('button', { name: 'Gerar escala prévia', exact: true }).click();
    await page.getByRole('dialog').last().getByRole('button', { name: 'Sim', exact: true }).click();
    await page.locator('.mslot:visible, .ag-slot:visible').first().click();
    await page.getByRole('button', { name: 'Escalar', exact: true }).first().click();
    await expect(page.getByRole('button', { name: /^Remover/ })).toBeVisible();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Fechar', exact: true })
      .first()
      .click();
    await switchProfile(page, 'coord@paroquia.org');
    await page.getByRole('button', { name: 'Enviar ao pároco', exact: true }).click();
    await page.getByRole('dialog').last().getByRole('button', { name: 'Sim', exact: true }).click();
    await switchProfile(page, 'padre@paroquia.org');
    await page.getByRole('button', { name: 'Aprovar e publicar', exact: true }).click();
    await page.getByRole('dialog').last().getByRole('button', { name: 'Sim', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Baixar PDF' })).toBeVisible();
  });

// Fluxo mudou no redesenho do protótipo; atualizar este teste (issue de atualização dos E2E).
test.fixme('Coordenador monta só a própria pastoral e envia ao pároco', async ({ page }) => {
  await page.goto('/escalas');
  await page.getByLabel('E-mail', { exact: true }).fill('coord@paroquia.org');
  await page.getByLabel('Senha', { exact: true }).fill('Senha-Forte-2026');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.locator('a[href="/missas"]')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Aprovar e publicar' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Todas', exact: true })).toHaveCount(0);
  await page.locator('.mslot').first().click();
  await expect(
    page.getByRole('dialog').getByText('Lucas Oliveira', { exact: false }),
  ).toBeVisible();
  await expect(page.getByText('Pedro Almeida', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Escalar', exact: true }).first().click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Fechar', exact: true })
    .first()
    .click();
  await page.getByRole('button', { name: 'Enviar ao pároco', exact: true }).click();
  await page.getByRole('dialog').last().getByRole('button', { name: 'Sim', exact: true }).click();
  await expect(page.getByText('Aguardando o pároco', { exact: true })).toBeVisible();
  await page.goto('/missas');
  await expect(page).toHaveURL(/dashboard$/);
});

async function switchProfile(page: Page, email: string) {
  if ((page.viewportSize()?.width ?? 1440) <= 760)
    await page.getByRole('button', { name: 'Abrir menu' }).click();
  await page.getByRole('button', { name: 'Menu do usuário' }).click();
  await page.getByRole('menuitem', { name: 'Sair', exact: true }).click();
  await page.getByLabel('E-mail', { exact: true }).fill(email);
  await page.getByLabel('Senha', { exact: true }).fill('Senha-Forte-2026');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/dashboard$/);
  if ((page.viewportSize()?.width ?? 1440) <= 760)
    await page.getByRole('button', { name: 'Abrir menu' }).click();
  await page.locator('nav').getByRole('link', { name: 'Escalas', exact: true }).click();
}
