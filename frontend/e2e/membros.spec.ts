import { expect, Page, test } from '@playwright/test';
async function login(page: Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('E-mail', { exact: true }).fill(email);
  await page.getByLabel('Senha', { exact: true }).fill('Senha-Forte-2026');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/dashboard$/);
}
for (const width of [360, 480, 1024, 1440]) {
  test(`cadastro de menor sem telefone próprio e edição em ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await login(page, 'coord@paroquia.org');
    await page.goto('/membros/novo');
    const salvar = page.getByRole('button', { name: 'Salvar e enviar ao pároco', exact: true });
    await expect(salvar).toBeDisabled();
    await page.locator('#campo-nome').fill('Menor Teste');
    await page.locator('#campo-data-nasc').fill('10/05/2015');
    await page.locator('#campo-resp-nome').fill('Responsável Teste');
    await page.locator('#campo-resp-telefone').fill('63999990000');
    await expect(salvar).toBeDisabled();
    await page.locator('#campo-resp-data-nasc').fill('10/05/1980');
    await expect(salvar).toBeEnabled();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    expect((await page.locator('#campo-pastoral').boundingBox())!.width).toBeGreaterThan(120);
    await page.screenshot({ path: info.outputPath('cadastro.png'), fullPage: true });
    await salvar.click();
    await expect(
      page.getByText('Enviado ao pároco para homologação', { exact: true }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Voltar para membros' }).click();
    const row = page.getByRole('row').filter({ hasText: 'Menor Teste' });
    await expect(row).toContainText('Pendente');
    await expect(row.getByRole('button', { name: 'Homologar', exact: true })).toHaveCount(0);
    await row.getByRole('link', { name: 'Editar membro' }).click();
    await expect(page.locator('#campo-resp-nome')).toHaveValue('Responsável Teste');
    await page.locator('#campo-data-nasc').fill('10/05/2000');
    await expect(page.locator('#campo-resp-nome')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Salvar alterações' })).toBeDisabled();
    await page.locator('#campo-telefone').fill('63999990001');
    await page.getByRole('button', { name: 'Salvar alterações' }).click();
    await expect(page.getByText('Alterações salvas com sucesso!')).toBeVisible();
  });
}
for (const email of ['padre@paroquia.org', 'admin@paroquia.org']) {
  test(`aprovação preserva nome e total, recusa só com confirmação para ${email}`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width: 1024, height: 900 });
    await login(page, email);
    await page.goto('/homologacao');
    await expect(page.locator('.voluntario-name')).toHaveText('Beatrice Teste');
    await page.getByRole('button', { name: 'Aprovar cadastro', exact: true }).click();
    await expect(page.locator('.note-green')).toContainText('Beatrice Teste');
    await expect(page.locator('.queue-text')).toContainText('1 de 3');
    await page.getByRole('button', { name: 'Próxima pendência' }).click();
    await expect(page.locator('.voluntario-name')).toHaveText('Pedro Teste');
    await expect(page.locator('.queue-text')).toContainText('2 de 3');
    await page.getByRole('button', { name: 'Recusar', exact: true }).click();
    await expect(page.locator('textarea')).toHaveCount(0);
    await page.getByRole('button', { name: 'Confirmar recusa', exact: true }).click();
    await expect(page.locator('.note-red')).toContainText('Pedro Teste');
    await page.getByRole('button', { name: 'Próxima pendência' }).click();
    await page.getByRole('button', { name: 'Aprovar cadastro', exact: true }).click();
    await expect(page.locator('.note-green')).toContainText('Voluntário Outra Pastoral');
    await expect(page.locator('.empty-queue')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({ path: info.outputPath('homologacao.png'), fullPage: true });
    await page.getByRole('button', { name: 'Concluir fila' }).click();
    await expect(page.locator('.empty-queue')).toBeVisible();
  });
}
test('coordenador não tem ações de homologação/desativação; Admin desativa sem motivo', async ({
  page,
}) => {
  await login(page, 'coord@paroquia.org');
  await page.goto('/membros');
  await expect(page.getByRole('button', { name: 'Homologar', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Desativar membro', exact: true })).toHaveCount(0);
  await expect(page.getByText('Voluntário Outra Pastoral')).toHaveCount(0);
  await page.getByRole('button', { name: 'Menu do usuário' }).click();
  await page.getByRole('menuitem', { name: 'Sair' }).click();
  await login(page, 'admin@paroquia.org');
  await page.goto('/membros');
  await page.getByRole('button', { name: 'Desativar membro', exact: true }).first().click();
  await expect(page.getByRole('dialog')).not.toContainText('Motivo');
  await page.getByRole('button', { name: 'Confirmar desativação' }).click();
  await expect(page.getByRole('alert')).toContainText('desativado com sucesso');
});

for (const width of [360, 480, 1440]) {
  test(`homologação responsiva em ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await login(page, 'padre@paroquia.org');
    await page.goto('/homologacao');
    await expect(page.locator('.voluntario-name')).toHaveText('Beatrice Teste');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({ path: info.outputPath('homologacao.png'), fullPage: true });
    await page.getByRole('button', { name: 'Recusar', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Confirmar recusa' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
}
