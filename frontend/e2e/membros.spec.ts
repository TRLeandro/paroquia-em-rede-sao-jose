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
    const salvar = page.getByRole('button', {
      name: 'Salvar e enviar para homologação',
      exact: true,
    });
    await salvar.click();
    await expect(page.getByText(/Não foi possível salvar/)).toBeVisible();
    await page.locator('#campo-nome').fill('Menor Teste');
    await page.locator('#campo-data-nasc').fill('10/05/2015');
    await page.locator('#campo-resp-nome').fill('Responsável Teste');
    await page.locator('#campo-resp-telefone').fill('63999990000');
    await page.locator('#campo-resp-data-nasc').fill('10/05/1980');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    expect((await page.locator('#campo-pastoral').boundingBox())!.width).toBeGreaterThan(120);
    await page.screenshot({ path: info.outputPath('cadastro.png'), fullPage: true });
    await salvar.click();
    await expect(page.getByText('Cadastro enviado para homologação.')).toBeVisible();
    await expect(page).toHaveURL(/\/membros(\?|$)/);
    const row = page
      .locator('.tr-membro:visible, .member-mobile-card:visible')
      .filter({ hasText: 'Menor Teste' });
    await expect(row).toContainText('Pendente');
    await expect(row.getByRole('button', { name: 'Homologar', exact: true })).toHaveCount(0);
    await row.locator('.link-membro').click();
    await page.getByRole('link', { name: 'Editar membro' }).click();
    await expect(page.locator('#campo-resp-nome')).toHaveValue('Responsável Teste');
    await page.locator('#campo-data-nasc').fill('10/05/2000');
    await expect(page.locator('#campo-resp-nome')).toBeVisible();
    await page.getByRole('button', { name: 'Salvar alterações' }).click();
    await expect(page.getByText(/Não foi possível salvar/)).toBeVisible();
    await page.locator('#campo-telefone').fill('63999990001');
    await page.getByRole('button', { name: 'Salvar alterações' }).click();
    await expect(page.getByText('Alterações salvas.')).toBeVisible();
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
    await page.getByRole('dialog').getByRole('button', { name: 'Sim', exact: true }).click();
    await expect(page.locator('.note-green')).toContainText('Beatrice Teste');
    await expect(page.locator('.queue-text')).toContainText('1 de 3');
    await page.getByRole('button', { name: 'Próxima pendência' }).click();
    await expect(page.locator('.voluntario-name')).toHaveText('Pedro Teste');
    await expect(page.locator('.queue-text')).toContainText('2 de 3');
    await page.getByRole('button', { name: 'Recusar', exact: true }).click();
    await expect(page.locator('textarea')).toHaveCount(0);
    await page.getByRole('button', { name: 'Sim', exact: true }).click();
    await expect(page.locator('.note-red')).toContainText('Pedro Teste');
    await page.getByRole('button', { name: 'Próxima pendência' }).click();
    await page.getByRole('button', { name: 'Aprovar cadastro', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Sim', exact: true }).click();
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
  await page.getByRole('menuitem', { name: 'Sair', exact: true }).click();
  await login(page, 'admin@paroquia.org');
  await page.goto('/membros/1');
  await page.getByRole('button', { name: 'Desativar membro', exact: true }).first().click();
  await expect(page.getByRole('dialog')).not.toContainText('Motivo');
  // Pop-up de desativação (UC 1.5): "Desativar por enquanto" já vem marcado.
  await page.getByRole('dialog').getByRole('button', { name: 'Desativar', exact: true }).click();
  await expect(page.locator('.toast-success')).toContainText('foi desativado');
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
    await expect(page.getByRole('button', { name: 'Sim' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
}

for (const width of [360, 1440]) {
  test(`painel integrado: menus, filtros e aviso em ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await login(page, 'admin@paroquia.org');
    await page.goto('/membros');
    const items = page.locator('.tr-membro:visible, .member-mobile-card:visible');
    await expect(items).toHaveCount(5);
    await page.getByRole('button', { name: /Pastoral:/ }).click();
    await page.getByRole('menuitemradio', { name: /Coroinhas/ }).click();
    await expect(items).toHaveCount(4);
    await page.getByRole('button', { name: /Situação:/ }).click();
    await page.getByRole('menuitemradio', { name: /Pendentes/ }).click();
    await expect(items).toHaveCount(2);
    await expect(page).toHaveURL(/status_aprovacao=PENDENTE/);
    await page.getByLabel('Buscar membros por nome', { exact: true }).fill('Beatrice');
    await expect(items).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({ path: info.outputPath('painel-membros.png'), fullPage: true });
    await items.locator('.link-membro').click();
    await page.getByRole('button', { name: 'Enviar aviso', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('Responsável Teste');
    await dialog.getByRole('button', { name: 'Lembrete de escala', exact: true }).click();
    await expect(dialog.locator('.char-counter')).not.toHaveText('0 / 300 caracteres');
    await page.screenshot({ path: info.outputPath('modal-aviso.png'), fullPage: true });
    await dialog.getByRole('button', { name: 'Enviar pelo WhatsApp', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.locator('.toast-success')).toContainText('responsável de Beatrice');
  });
}

for (const width of [360, 480, 1440]) {
  test(`perfil dedicado: dados e aviso em ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await login(page, 'admin@paroquia.org');
    await page.goto('/membros');
    const item = page
      .locator('.tr-membro:visible, .member-mobile-card:visible')
      .filter({ hasText: 'Beatrice Teste' });
    await expect(item).not.toContainText('Responsável Teste');
    await item.click();
    await expect(page).toHaveURL(/membros\/2$/);
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
    await expect(page.getByRole('heading', { name: 'Beatrice Teste', exact: true })).toBeVisible();
    await expect(page.locator('.responsavel')).toContainText('Responsável Teste');
    await expect(page.getByRole('link', { name: 'Editar membro', exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({ path: info.outputPath('perfil.png'), fullPage: true });
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Beatrice Teste', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Enviar aviso', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('Responsável Teste');
    await dialog.getByLabel('Mensagem:', { exact: true }).fill('Aviso de teste');
    await page.screenshot({ path: info.outputPath('aviso-perfil.png'), fullPage: true });
    await dialog.getByRole('button', { name: 'Enviar pelo WhatsApp', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.locator('.toast-success')).toContainText('responsável de Beatrice');
    await expect(page.getByRole('heading', { name: 'Beatrice Teste', exact: true })).toBeVisible();
  });
}
test('abas do Coordenador resistem à URL; perfil do Pároco oferece aviso', async ({ page }) => {
  await login(page, 'coord@paroquia.org');
  await page.goto('/membros?pastoral_id=2');
  await expect(page.getByRole('button', { name: /Pastoral:/ })).toHaveCount(0);
  await expect(page).toHaveURL(/pastoral_id=1/);
  await page.goto('/membros/5');
  await expect(page.getByRole('alert')).toContainText('permissão');
  await page.getByRole('button', { name: 'Menu do usuário' }).click();
  await page.getByRole('menuitem', { name: 'Sair', exact: true }).click();
  await login(page, 'padre@paroquia.org');
  await page.goto('/membros/1');
  await expect(page.getByRole('button', { name: 'Enviar aviso', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Desativar membro', exact: true })).toBeVisible();
});

for (const width of [390, 1440]) {
  test(`linha inteira do membro abre perfil sem código em ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await login(page, 'admin@paroquia.org');
    await page.goto('/membros');
    const linha = page.locator('.tr-membro').first();
    await expect(linha).toBeVisible();
    await expect(linha).not.toContainText(/#[A-Z]{2}-[0-9]+/);
    const area = await linha.boundingBox();
    await linha.click({ position: { x: area!.width - 8, y: area!.height - 8 } });
    await expect(page).toHaveURL(/\/membros\/\d+$/);
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('.page-hd')).not.toContainText(/#[A-Z]{2}-[0-9]+/);
    const nome = await page.locator('h1').innerText();
    const ajudaArea = await page
      .getByRole('button', { name: 'Como funciona esta tela', exact: true })
      .boundingBox();
    const acoesArea = await page.locator('.page-hd > .hd-actions').boundingBox();
    if (width > 760)
      expect(
        Math.abs(ajudaArea!.y + ajudaArea!.height / 2 - (acoesArea!.y + acoesArea!.height / 2)),
      ).toBeLessThan(2);
    // No celular a ajuda fica no canto de cima, acima das ações, que usam a largura toda.
    else expect(ajudaArea!.y + ajudaArea!.height).toBeLessThanOrEqual(acoesArea!.y);
    await page.getByRole('link', { name: 'Editar membro', exact: true }).click();
    const caminho = page.getByRole('navigation', { name: 'Caminho de navegação' });
    await expect(caminho.getByRole('link', { name: nome, exact: true })).toBeVisible();
    await expect(caminho.locator('[aria-current="page"]')).toHaveText('Editar');
    await caminho.getByRole('link', { name: nome, exact: true }).click();
    await expect(page).toHaveURL(/\/membros\/\d+$/);
    await page.goto('/membros');
    await page.locator('.tr-membro').first().locator('.link-membro').focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/membros\/\d+$/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
}
