import { expect, Page, test } from '@playwright/test';

async function entrar(page: Page, email = 'padre@paroquia.org') {
  await page.clock.setFixedTime(new Date('2026-10-25T12:00:00Z'));
  await page.goto('/login');
  await page.getByLabel('E-mail', { exact: true }).fill(email);
  await page.getByLabel('Senha', { exact: true }).fill('Senha-Forte-2026');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await page.waitForURL('**/dashboard');
}
async function abrir(page: Page) {
  await page.getByRole('link', { name: 'Missa de última hora', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Missa de última hora', exact: true }),
  ).toBeVisible();
}
async function preencher(page: Page, titulo: string) {
  await page.getByLabel(/^Data/).fill('2026-11-15');
  await page.getByLabel(/^Horário/).fill('20:00');
  await page.getByLabel(/^Título litúrgico/).fill(titulo);
  await page.getByLabel(/^Vagas de Coroinhas/).fill('2');
  await page.getByLabel(/^Vagas de Acólitos/).fill('1');
}

for (const width of [360, 390, 480, 1440]) {
  test(`missa manual: cadastro, convocação e consulta compartilhada em ${width}px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 1000 });
    await entrar(page, width === 390 ? 'admin@paroquia.org' : 'padre@paroquia.org');
    await abrir(page);
    await page.getByRole('button', { name: 'Cadastrar missa', exact: true }).click();
    await expect(page.locator('#erro-titulo')).toBeVisible();
    await preencher(page, `Missa fictícia ${width}`);
    await page.getByRole('checkbox', { name: /Voluntário Aprovado/ }).check();
    await page
      .getByLabel('Mensagem personalizada de urgência', { exact: false })
      .fill('Convocação fictícia urgente');
    await page.getByRole('button', { name: 'Cadastrar missa e convocar 1', exact: true }).click();
    await expect(page.getByText('Convocação simulada registrada.', { exact: false })).toBeVisible();
    await expect(
      page.getByText('Voluntário Aprovado — Envio registrado', { exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Excluir missa', exact: true })).toBeDisabled();
    await expect(
      page.getByText('Nenhuma mensagem real é enviada.', { exact: false }),
    ).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    const left = await page.locator('.celebracao').boundingBox();
    const right = await page.locator('.servidores').boundingBox();
    if (width === 1440) expect(right!.x).toBeGreaterThanOrEqual(left!.x + left!.width);
    else expect(right!.y).toBeGreaterThanOrEqual(left!.y + left!.height);
    await page.screenshot({ path: info.outputPath(`missa-${width}.png`), fullPage: true });
    await page.getByRole('link', { name: 'Voltar às missas', exact: true }).click();
    await expect(
      page.getByRole('heading', { name: `Missa fictícia ${width}`, exact: true }),
    ).toBeVisible();
    await expect(page.locator('.detalhe')).toContainText('Esporádica');
    await expect(page.locator('.detalhe')).toContainText('1/3');
    await page.getByRole('link', { name: 'Editar / convocar', exact: true }).click();
    await page.getByLabel(/^Título litúrgico/).fill(`Missa alterada ${width}`);
    await expect(
      page.getByText('Salve as alterações antes de convocar.', { exact: true }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
    await expect(page.getByText('Missa salva com sucesso.', { exact: true })).toBeVisible();
    await page.getByRole('link', { name: 'Voltar às missas', exact: true }).click();
    await expect(
      page.getByRole('heading', { name: `Missa alterada ${width}`, exact: true }),
    ).toBeVisible();
  });
}

test('missa manual: confirmação de exclusão, teclado e retorno à consulta', async ({ page }) => {
  await entrar(page, 'admin@paroquia.org');
  await abrir(page);
  await preencher(page, 'Missa para excluir');
  await page.getByRole('button', { name: 'Cadastrar missa', exact: true }).click();
  await expect(page.getByText('Missa salva com sucesso.', { exact: true })).toBeVisible();
  const excluir = page.getByRole('button', { name: 'Excluir missa', exact: true });
  await excluir.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole('button', { name: 'Cancelar exclusão', exact: true }),
  ).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(excluir).toBeFocused();
  await excluir.click();
  await dialog.getByRole('button', { name: 'Confirmar exclusão', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Missas e vagas', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Lista', exact: true }).click();
  await expect(page.getByText('Missa para excluir', { exact: true })).toHaveCount(0);
});

test('missa manual: Coordenador não vê atalhos e não acessa rotas de gestão', async ({ page }) => {
  await entrar(page, 'coord@paroquia.org');
  await expect(page.getByRole('link', { name: 'Missa de última hora', exact: true })).toHaveCount(
    0,
  );
  await page.goto('/missa-ultima-hora');
  await page.waitForURL('**/dashboard');
  await expect(
    page.getByText('Você não possui permissão para acessar esta página.', { exact: true }),
  ).toBeVisible();
  await page.goto('/missa-ultima-hora/1');
  await page.waitForURL('**/dashboard');
  await page.getByRole('link', { name: 'Calendário litúrgico', exact: true }).click();
  await page.getByRole('button', { name: 'Missas e vagas', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Nova missa manual', exact: true })).toHaveCount(0);
});

for (const width of [390, 1440]) {
  test(`missa regular: acesso direto e recarga da edição em ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await entrar(page);
    await page.goto('/missa-ultima-hora/202611030');
    const titulo = page.getByLabel(/^Título litúrgico/);
    await expect(titulo).toHaveValue('Missa Semanal');
    await expect(page.getByLabel(/^Data/)).toHaveValue('2026-11-03');
    await expect(page.getByLabel(/^Horário/)).toHaveValue('19:30');
    await expect(
      page.getByRole('button', { name: 'Salvar alterações', exact: true }),
    ).toBeEnabled();
    await page.reload();
    await expect(titulo).toHaveValue('Missa Semanal');
    await expect(page.getByRole('alert')).toHaveCount(0);
    await titulo.fill('Missa regular alterada');
    await page.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
    await expect(page.getByText('Missa salva com sucesso.', { exact: true })).toBeVisible();
    await page.getByRole('link', { name: 'Voltar às missas', exact: true }).click();
    await expect(
      page.getByRole('heading', { name: 'Missa regular alterada', exact: true }),
    ).toBeVisible();
  });
}
