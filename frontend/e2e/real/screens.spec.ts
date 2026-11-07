import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {
  login,
  token,
  json,
  post,
  logLinks,
  control,
  noOverflow,
  today,
  year,
  month,
  aceitarLgpdMembro,
} from './helpers';
let availability = '',
  science = '',
  memberId = 0,
  cycleId = 0;
test.beforeAll(async ({ request }) => {
  const access = await token(request);
  const pastorals = await json(request, 'pastorais/', access);
  const members = (await json(request, 'membros/', access)).results;
  const member = members.find(
    (m: { pastoral: string; ativo: boolean; status_aprovacao: string }) =>
      m.pastoral === 'Coroinhas' && m.ativo && m.status_aprovacao === 'APROVADO',
  );
  memberId = member.id;
  await aceitarLgpdMembro(request, access, memberId);
  const next = new Date(year, month, 1);
  const existing = await json(
    request,
    `escalas-mes/?ano=${next.getFullYear()}&mes=${next.getMonth() + 1}`,
    access,
  );
  if (existing[0]) {
    cycleId = existing[0].id;
    availability = logLinks('d').at(-1)!;
    science = logLinks('c').at(-1)!;
    return;
  }
  const m = await post(request, 'escalas-mes/', access, {
    ano: next.getFullYear(),
    mes: next.getMonth() + 1,
  });
  cycleId = m.id;
  const data = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-15T19:30:00-03:00`;
  const vagas = pastorals.map((p: { id: number }) => ({ pastoral_id: p.id, vagas: 2 }));
  await post(request, 'missas/', access, {
    escala_mes: m.id,
    nome: 'Missa de disponibilidade',
    data,
    tipo_missa: 'COMUM',
    cor_liturgica: 'VERDE',
    vagas,
  });
  await post(request, `escalas-mes/${m.id}/homologar-calendario/`, access);
  const before = logLinks('d').length;
  await post(request, `escalas-mes/${m.id}/abrir-coleta/`, access, {
    fim_coleta: new Date(today.getTime() + 3600000).toISOString(),
  });
  await expect.poll(() => logLinks('d').length).toBeGreaterThan(before);
  availability = logLinks('d')[before];
  const beforeScience = logLinks('c').length;
  await post(request, 'missas/ultima-hora/', access, {
    escala_mes: m.id,
    nome: 'Convocação de integração visual',
    data,
    tipo_missa: 'SOLENE',
    cor_liturgica: 'BRANCO',
    vagas,
    membros: [member.id],
  });
  await expect.poll(() => logLinks('c').length).toBeGreaterThan(beforeScience);
  science = logLinks('c')[beforeScience];
  await post(request, 'membros/', access, {
    nome: 'Cadastro pendente visual',
    data_nascimento: '1990-01-10',
    telefone: '11900007777',
    pastoral_id: pastorals[0].id,
  });
});

for (const width of [360, 390, 768, 1024, 1440]) {
  test(`todas as telas: responsividade e axe sério/crítico em ${width}px`, async ({
    page,
    browser,
  }) => {
    test.setTimeout(180000);
    await page.setViewportSize({ width, height: 1000 });
    await login(page);
    for (const route of [
      '/dashboard',
      '/membros',
      '/membros/novo',
      `/membros/${memberId}`,
      `/membros/${memberId}/editar`,
      '/homologacao',
      '/escalas',
      '/missas',
    ]) {
      await page.goto(route);
      await expect(page.locator('main h1')).toBeVisible();
      await expect(page.getByText(/^Carregando/)).toHaveCount(0);
      await noOverflow(page);
      await page.screenshot({
        path: `e2e/visual/implementacao-${route.replaceAll('/', '-')}-${width}.png`,
        fullPage: true,
      });
      await expect.soft(page).toHaveScreenshot(`admin-${route.replaceAll('/', '-')}-${width}.png`, {
        fullPage: true,
        animations: 'disabled',
      });
      const audit = await new AxeBuilder({ page }).analyze();
      expect
        .soft(
          audit.violations
            .filter((v) => v.impact === 'serious' || v.impact === 'critical')
            .map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })),
          route,
        )
        .toEqual([]);
    }
    const publicContext = await browser.newContext({
      viewport: { width, height: 1000 },
      reducedMotion: 'reduce',
    });
    const publicPage = await publicContext.newPage();
    await publicPage.clock.setFixedTime(today);
    for (const route of ['/login', availability, science, '/d/invalido', '/c/invalido']) {
      await publicPage.goto(route);
      await expect(publicPage.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(publicPage.getByText(/^Carregando/)).toHaveCount(0);
      await noOverflow(publicPage);
      await publicPage.screenshot({
        path: `e2e/visual/implementacao-publico-${route.startsWith('/login') ? 'login' : route === availability ? 'disponibilidade' : route === science ? 'ciencia' : route.includes('/d/') ? 'd-invalido' : 'c-invalido'}-${width}.png`,
        fullPage: true,
      });
      await expect(publicPage).toHaveScreenshot(
        `publico-${route.startsWith('/login') ? 'login' : route === availability ? 'disponibilidade' : route === science ? 'ciencia' : route.includes('/d/') ? 'd-invalido' : 'c-invalido'}-${width}.png`,
        { fullPage: true, animations: 'disabled' },
      );
      const audit = await new AxeBuilder({ page: publicPage }).analyze();
      expect
        .soft(
          audit.violations
            .filter((v) => v.impact === 'serious' || v.impact === 'critical')
            .map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })),
          route,
        )
        .toEqual([]);
    }
    await publicContext.close();
  });
}

test('links reais: offline sem mock, seleção editável e prazo encerrado', async ({
  page,
  request,
}) => {
  await page.goto(availability);
  const row = page.getByRole('checkbox').first();
  await row.focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('Tab');
  await page.getByRole('button', { name: 'Salvar minha disponibilidade' }).click();
  await expect(page.getByRole('status')).toContainText('Resposta salva.');
  const url = '/api/publico/disponibilidade/' + availability.split('/d/')[1] + '/';
  expect((await (await request.get(url)).json()).selecionadas.length).toBe(1);
  await row.click();
  await page.getByRole('button', { name: 'Salvar minha disponibilidade' }).click();
  await expect(page.getByRole('status')).toContainText('Resposta salva.');
  expect((await (await request.get(url)).json()).selecionadas).toEqual([]);
  await page.context().setOffline(true);
  await page.getByRole('button', { name: 'Salvar minha disponibilidade' }).click();
  await expect(page.getByRole('alert')).toContainText('Não foi possível salvar');
  await page.context().setOffline(false);
  // Falha de transporte explícita: nenhuma resposta ou dado de API é simulado.
  await page.route('**/api/publico/disponibilidade/**', (route) =>
    route.abort('internetdisconnected'),
  );
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Não foi possível carregar o formulário' }),
  ).toBeVisible();
  await page.unroute('**/api/publico/disponibilidade/**');
  control('encerrar', cycleId);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'O prazo de envio terminou' })).toBeVisible();
  expect((await request.get(url)).status()).toBe(410);
});
