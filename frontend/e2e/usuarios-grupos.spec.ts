import { expect, test } from '@playwright/test';

test('raiz configura modelo, cria conta e aplica cópia com prévia', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('E-mail', { exact: true }).fill('admin@paroquia.org');
  await page.getByLabel('Senha', { exact: true }).fill('Senha-Forte-2026');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await page.getByRole('link', { name: 'Usuários e grupos', exact: true }).first().click();
  await expect(page.locator('button.help-btn')).toHaveCount(1);
  await expect(page.locator('.access-search')).toHaveCSS('margin-top', '8px');
  const nav = await page.locator('.side nav a, .side .nav a').allTextContents();
  if (nav.length)
    expect(nav.indexOf('Usuários e grupos')).toBeLessThan(nav.indexOf('Configurações'));
  await expect(page.getByText('Suporte UNITINS', { exact: true })).toHaveCount(1); // identidade da própria sessão, não lista
  await page.getByRole('button', { name: 'Grupos', exact: true }).click();
  await page.getByRole('button', { name: 'Novo grupo', exact: true }).click();
  await page.getByLabel('Nome do grupo').fill('Modelo inicial fictício');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.getByText('Configuração salva.')).toBeVisible();
  await expect(page.locator('app-toast')).toContainText('Configuração salva.');
  const grupoLinha = page.locator('.record').filter({ hasText: 'Modelo inicial fictício' });
  await expect(grupoLinha.getByRole('button', { name: /^(Editar|Excluir)$/ })).toHaveCount(0);
  const areaGrupo = await grupoLinha.boundingBox();
  await grupoLinha.click({ position: { x: areaGrupo!.width - 8, y: areaGrupo!.height - 8 } });
  await expect(
    page.getByRole('heading', { name: 'Modelo inicial fictício', exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Editar', exact: true }).click();
  const editarGrupo = page.getByRole('dialog', { name: 'Editar grupo', exact: true });
  await editarGrupo.getByLabel('Nome do grupo').fill('Modelo fictício de teste');
  await editarGrupo.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await expect(editarGrupo).toHaveCount(0);
  await expect(
    page.getByRole('heading', { name: 'Modelo fictício de teste', exact: true }),
  ).toBeVisible();
  await page
    .getByRole('navigation', { name: 'Caminho de navegação' })
    .getByRole('button', { name: 'Usuários e grupos', exact: true })
    .click();
  await page.getByRole('button', { name: 'Usuários', exact: true }).click();
  await page.getByRole('button', { name: 'Novo usuário', exact: true }).click();
  await page.getByLabel(/^Nome completo/).fill('Conta fictícia do teste');
  await page.getByLabel('Data de nascimento').fill('1990-01-01');
  await page.getByLabel(/^E-mail para a nova conta/).fill('conta-ficticia@example.test');
  await expect(page.getByLabel(/^Modelo de grupo/)).not.toHaveAttribute('required');
  await page.getByRole('button', { name: 'Continuar', exact: true }).click();
  await page
    .getByRole('dialog', { name: 'Confirmar novo usuário', exact: true })
    .screenshot({ path: 'test-results/confirmar-novo-usuario.png' });
  await page.getByRole('button', { name: 'Criar usuário', exact: true }).click();
  const linha = page.locator('.record').filter({ hasText: 'Conta fictícia do teste' });
  await expect(linha).toBeVisible();
  await expect(linha.getByRole('button', { name: /^(Editar|Desativar|Excluir)$/ })).toHaveCount(0);
  await expect(linha).toContainText('Nenhum grupo aplicado');
  const busca = page.getByRole('textbox', { name: 'Buscar usuários ou grupos por nome' });
  await busca.fill('CONTA FICTICIA');
  await expect(linha).toBeVisible();
  await busca.fill('nome inexistente');
  await expect(page.getByText('Nenhum usuário encontrado.')).toBeVisible();
  await busca.fill('');
  const nomeUsuario = linha.getByRole('button', { name: /^Editar usuário / });
  await nomeUsuario.hover();
  await expect(nomeUsuario).toHaveCSS('text-decoration-line', 'none');
  const areaLinha = await linha.boundingBox();
  expect(areaLinha).not.toBeNull();
  await linha.click({ position: { x: areaLinha!.width - 10, y: areaLinha!.height - 10 } });
  await expect(
    page.getByRole('heading', { name: 'Conta fictícia do teste', exact: true }),
  ).toBeVisible();
  const caminho = page.getByRole('navigation', { name: 'Caminho de navegação' });
  await expect(caminho).toContainText('Conta fictícia do teste');
  await caminho.getByRole('button', { name: 'Usuários e grupos', exact: true }).click();
  await expect(linha).toBeVisible();
  await nomeUsuario.click();
  await page.locator('button.permission-title').first().click();
  await page.screenshot({ path: 'test-results/permissoes-cartoes-desktop.png' });
  const ajudaArea = await page
    .getByRole('button', { name: 'Como funciona esta tela', exact: true })
    .boundingBox();
  const acoesArea = await page.locator('.user-heading-actions').boundingBox();
  expect(
    Math.abs(ajudaArea!.y + ajudaArea!.height / 2 - (acoesArea!.y + acoesArea!.height / 2)),
  ).toBeLessThan(2);
  const rodape = page.locator('.permission-footer');
  const botoes = await Promise.all(
    ['Permitir tudo', 'Negar tudo', 'Cancelar', 'Salvar'].map((name) =>
      rodape.getByRole('button', { name, exact: true }).boundingBox(),
    ),
  );
  expect(botoes.every((b) => b !== null)).toBe(true);
  expect(Math.max(...botoes.map((b) => b!.y)) - Math.min(...botoes.map((b) => b!.y))).toBeLessThan(
    2,
  );
  await expect(page.locator('.editor')).toHaveCSS(
    'border-top-right-radius',
    await page.locator('.access-panel').evaluate((el) => getComputedStyle(el).borderTopRightRadius),
  );
  await expect(page.getByLabel('E-mail', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Editar', exact: true }).click();
  const dados = page.getByRole('dialog', { name: 'Editar dados do usuário' });
  await dados.getByRole('button', { name: 'Fechar diálogo', exact: true }).click();
  await expect(dados).toHaveCount(0);
  await page.getByRole('button', { name: 'Editar', exact: true }).click();
  await expect(dados).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dados).toHaveCount(0);
  await page.getByRole('button', { name: 'Editar', exact: true }).click();
  await dados.screenshot({ path: 'test-results/dialogo-usuario-padronizado.png' });
  await dados.getByLabel('E-mail', { exact: true }).fill('cancelado@example.test');
  await dados.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(page.locator('.user-heading')).toContainText('conta-ficticia@example.test');
  await page
    .getByRole('radio', { name: 'Permitir Gerenciar usuários e grupos', exact: true })
    .check();
  await page.getByRole('button', { name: 'Editar', exact: true }).click();
  await dados.getByLabel(/^Nome completo/).fill('Conta fictícia do teste');
  await dados.getByLabel(/^Data de nascimento/).fill('1988-02-03');
  await dados.getByLabel('Telefone', { exact: true }).fill('11900000002');
  await dados.getByLabel('E-mail', { exact: true }).fill('alterado@example.test');
  await dados.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await expect(dados).toHaveCount(0);
  await expect(page.locator('.user-heading')).toContainText('alterado@example.test');
  await expect(
    page.getByRole('radio', { name: 'Permitir Gerenciar usuários e grupos', exact: true }),
  ).toBeChecked();
  await page.getByLabel('Modelo de grupo').selectOption({ label: 'Modelo fictício de teste' });
  await page.getByRole('button', { name: 'Aplicar grupo' }).click();
  await expect(
    page.getByRole('dialog', { name: 'Aplicar Modelo fictício de teste' }),
  ).toBeVisible();
  const previaGrupo = page.getByRole('dialog', { name: 'Aplicar Modelo fictício de teste' });
  // A prévia segue a ordem das telas no editor: o Painel geral vem primeiro.
  await expect(previaGrupo.locator('.diff-row:not(.headings)').first()).toContainText(
    'Consultar indicadores do painel',
  );
  await expect(
    previaGrupo.locator('.diff-row').filter({ hasText: /^Consultar membros(?! anonimizados)/ }),
  ).toHaveCount(1);
  await expect(previaGrupo).not.toContainText('inclusive futuras');
  await page.getByRole('button', { name: 'Confirmar substituição' }).click();
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(
    page.locator('.record').filter({ hasText: 'Conta fictícia do teste' }),
  ).toContainText('Modelo fictício de teste');
  await page.getByRole('button', { name: 'Grupos', exact: true }).click();
  await expect(
    page.locator('.record').filter({ hasText: 'Modelo fictício de teste' }).locator('.model-count'),
  ).toHaveText('1');
  await page.getByRole('button', { name: 'Usuários', exact: true }).click();
  await linha.getByRole('button', { name: /^Editar usuário / }).focus();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Desativar', exact: true }).click();
  const desativarDialogo = page.getByRole('dialog', {
    name: 'Desativar a conta de Conta fictícia do teste?',
    exact: true,
  });
  await expect(desativarDialogo).toContainText('O cadastro da pessoa será preservado.');
  await expect(
    desativarDialogo.getByRole('button', { name: 'Desativar', exact: true }),
  ).toHaveClass(/btn-danger-soft/);
  await desativarDialogo.getByRole('button', { name: 'Desativar', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Reativar', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(linha).toContainText('Inativo');
  await linha.getByRole('button', { name: /^Editar usuário / }).click();
  await page.getByRole('button', { name: 'Excluir', exact: true }).click();
  const excluirDialogo = page.getByRole('dialog', {
    name: 'Excluir a conta de Conta fictícia do teste?',
    exact: true,
  });
  await expect(excluirDialogo.getByRole('button', { name: 'Excluir', exact: true })).toHaveClass(
    /btn-danger-soft/,
  );
  await excluirDialogo.getByRole('button', { name: 'Excluir', exact: true }).click();
  await expect(linha).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Novo usuário', exact: true })).toBeVisible();
});

test('gestão em celular permite selecionar e remover pastorais sem rolagem horizontal', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/login');
  await page.getByLabel('E-mail', { exact: true }).fill('admin@paroquia.org');
  await page.getByLabel('Senha', { exact: true }).fill('Senha-Forte-2026');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await page.goto('/usuarios');
  await page
    .locator('.record-user')
    .first()
    .getByRole('button', { name: /^Editar usuário / })
    .click();
  await expect(page.getByRole('navigation', { name: 'Caminho de navegação' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const row = page
    .locator('.permission-row')
    .filter({ has: page.getByRole('radio', { name: 'Permitir Editar membros', exact: true }) });
  await row.locator('button.permission-title').click();
  await row.locator('summary').click();
  await row.getByLabel('Todas as pastorais', { exact: true }).uncheck();
  await row.getByLabel('Coroinhas', { exact: true }).check();
  await page.getByRole('radio', { name: 'Permitir Editar membros', exact: true }).check();
  await page.screenshot({ path: 'test-results/permissoes-cartoes-mobile.png' });
  await page
    .getByRole('button', { name: 'Remover Coroinhas de Editar membros', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: 'Remover Coroinhas de Editar membros', exact: true }),
  ).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
