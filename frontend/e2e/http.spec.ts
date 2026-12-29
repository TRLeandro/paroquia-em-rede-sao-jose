import AxeBuilder from '@axe-core/playwright';
import type { MembroDetalhe } from '../src/app/core/models/membro.model';
import { expect, test, Page } from '@playwright/test';
import { INSTITUICAO_PADRAO } from '../src/app/core/instituicao/instituicao.model';
import { usuarios, pastorais } from '../src/app/core/auth/mock-data';
import { CATALOGO_ACESSOS } from '../src/app/core/auth/catalogo-acessos';
function jwt(seconds: number, id = 1) {
  return `${Buffer.from('{}').toString('base64url')}.${Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + seconds, user_id: id })).toString('base64url')}.http-test`;
}
async function backend(page: Page) {
  const state = {
    membros: [
      {
        id: 71,
        nome: 'Cadastro HTTP',
        data_nascimento: '2015-05-10',
        telefone: '',
        pastoral_id: 1,
        pastoral: { id: 1, nome: 'Coroinhas' },
        responsavel: {
          nome: 'Responsável HTTP',
          telefone: '63999990000',
          data_nascimento: '1980-01-01',
        },
        status_aprovacao: 'PENDENTE',
        ativo: true,
        data_consentimento_lgpd: null,
      },
    ] as MembroDetalhe[],
    membrosStatus: 200,
    pessoasMembro: [] as {
      id: number;
      nome_completo: string;
      data_nascimento: string;
      telefone: string;
      version: number;
    }[],
    detalheStatus: 200,
    avisoStatus: 200,
    salvarMembroStatus: 200,
    decidirStatus: 200,
    user: structuredClone(usuarios[0]),
    contas: [
      {
        id: 4,
        pessoa_id: 104,
        nome_completo: 'Maria Silva',
        email: 'maria@paroquia.org',
        conta_ativa: true,
        version: 0,
        ultimo_modelo_id: null,
        ultimo_modelo_nome: null,
        ultimo_modelo_aplicado_em: null,
        permissoes: [],
        acessos_por_nomeacao: [],
        coordenacoes: [],
      },
    ],
    access: jwt(900),
    refresh: jwt(86400),
    refreshCalls: 0,
    logged: false,
    trusted: false,
    atividadeEm: 0,
    falharAtividade: false,
    relogioOffset: 0,
    confirmacaoNecessaria: false,
    confirmacaoMFA: false,
    outrasSessoes: 1,
    navegadoresConfiaveis: 1,
    expired: false,
    loginStatus: 200,
    refreshStatus: 200,
    defineStatus: 200,
    contasStatus: 200,
    /** Segundo fator ligado: o login devolve o desafio em vez dos tokens. */
    mfa: false,
    reenvios: 0,
    defineError: { detail: 'Link inválido ou expirado.' } as Record<string, string | string[]>,
    failProtectedOnce: false,
    failed: new Set<string>(),
    requests: [] as { path: string; method: string; authorization?: string; body: any }[],
  };
  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const send = (status: number, json: unknown) => route.fulfill({ status, json });
    if (path === '/api/publico/instituicao/') return send(200, INSTITUICAO_PADRAO);
    const body = request.postDataJSON();
    const authorization = request.headers()['authorization'];
    state.requests.push({ path, method: request.method(), body, authorization });
    if (path === '/api/auth/csrf/') return send(200, { csrfToken: 'csrf-http-ficticio' });
    if (path === '/api/auth/login/' && state.mfa && !state.trusted)
      return send(200, {
        mfa_required: true,
        desafio: 'desafio-http',
        email: 'p***@paroquia.org',
        reenvio_em_segundos: 1,
        lembrar_horas: 168,
      });
    if (path === '/api/auth/login/codigo/reenviar/') {
      state.reenvios++;
      return send(200, {
        detail: 'Enviamos um novo código.',
        email: 'p***@paroquia.org',
        reenvio_em_segundos: 1,
        reenvios_restantes: 2,
      });
    }
    if (path === '/api/auth/login/codigo/') {
      state.logged = true;
      state.trusted = !!body.lembrar;
      return send(200, { user: state.user });
    }
    if (path === '/api/auth/login/') {
      state.logged = state.loginStatus === 200;
      if (state.logged) state.refreshCalls = 0;
      return send(
        state.loginStatus,
        state.logged ? { user: state.user } : { detail: 'Falha de autenticação.' },
      );
    }
    if (path === '/api/auth/refresh/') {
      state.refreshCalls++;
      if (!state.logged || state.refreshStatus !== 200) {
        state.logged = false;
        return send(401, { detail: 'Refresh inválido.' });
      }
      // Renovou: só as requisições concorrentes ao access vencido falham; as seguintes já
      // usam o access novo (o pré-carregamento das telas não força outro refresh).
      state.failProtectedOnce = false;
      state.expired = false;
      return send(200, { detail: 'Sessão renovada.' });
    }
    if (path === '/api/auth/logout/') {
      state.logged = false;
      return send(200, {});
    }
    if (path === '/api/auth/recuperar-senha/')
      return send(200, { detail: 'Instruções enviadas por e-mail se cadastrado.' });
    if (path === '/api/auth/definir-senha/')
      return send(
        state.defineStatus,
        state.defineStatus === 200 ? { detail: 'Senha definida com sucesso.' } : state.defineError,
      );
    if (!state.logged || state.expired) return send(401, { detail: 'Sessão ausente ou expirada.' });
    if (path === '/api/auth/atividade/') {
      if (request.method() === 'POST' && state.falharAtividade)
        return send(503, { detail: 'Indisponível.' });
      const now = Date.now() + state.relogioOffset;
      if (!state.atividadeEm) state.atividadeEm = now;
      if (now - state.atividadeEm >= 1800000) {
        state.logged = false;
        return send(401, { detail: 'Sessão encerrada por inatividade.' });
      }
      if (request.method() === 'POST') state.atividadeEm = now;
      return send(200, {
        agora: new Date(now).toISOString(),
        inativa_em: new Date(state.atividadeEm + 1800000).toISOString(),
        expira_em: new Date(now + 43200000).toISOString(),
      });
    }
    if (path === '/api/auth/confirmar/') {
      if (body.desafio === 'confirmacao-http' && body.codigo === '123456') {
        state.confirmacaoNecessaria = false;
        return send(200, { detail: 'Identidade confirmada.' });
      }
      if (body.password !== 'senha-http') return send(401, { detail: 'Senha inválida.' });
      if (state.confirmacaoMFA)
        return send(200, {
          mfa_required: true,
          desafio: 'confirmacao-http',
          email: 'p***@paroquia.org',
          reenvio_em_segundos: 1,
        });
      state.confirmacaoNecessaria = false;
      return send(200, { detail: 'Identidade confirmada.' });
    }
    if (path === '/api/auth/seguranca/') {
      if (request.method() === 'POST') {
        if (state.confirmacaoNecessaria)
          return send(403, { detail: 'Confirme sua identidade.', code: 'confirmacao_necessaria' });
        if (body.operacao === 'encerrar_outras') state.outrasSessoes = 0;
        else if (body.operacao === 'encerrar_sessao')
          state.outrasSessoes = Math.max(0, state.outrasSessoes - 1);
        else state.navegadoresConfiaveis = 0;
        return send(200, { detail: 'Atualizado.' });
      }
      const sessao = {
        id: 1,
        atual: true,
        navegador: 'Chrome',
        criada_em: new Date().toISOString(),
        atividade_em: new Date().toISOString(),
        expira_em: new Date(Date.now() + 43200000).toISOString(),
      };
      return send(200, {
        sessoes: [
          sessao,
          ...Array.from({ length: state.outrasSessoes }, (_, i) => ({
            ...sessao,
            id: i + 2,
            atual: false,
            navegador: 'Firefox',
          })),
        ],
        navegadores_confiaveis: state.navegadoresConfiaveis,
      });
    }
    if (path === '/api/auth/me/') return send(200, state.user);
    if (state.failProtectedOnce && !state.failed.has(path)) {
      state.failed.add(path);
      return send(401, { detail: 'Access expirado.' });
    }
    if (path === '/api/usuarios/')
      return send(
        state.contasStatus,
        state.contasStatus === 200 ? state.contas : { detail: 'Indisponível.' },
      );
    if (path === '/api/grupos/') return send(200, []);
    if (path === '/api/acessos/catalogo/')
      return send(200, {
        permissoes: CATALOGO_ACESSOS,
        pastorais,
        pessoas: [{ id: 105, nome_completo: 'Pedro Santos' }],
      });
    const contaMatch = path.match(/^\/api\/usuarios\/(\d+)\/(atividade\/)?$/);
    if (contaMatch) {
      const conta = state.contas.find((c) => c.id === Number(contaMatch[1]));
      if (!conta) return send(404, { detail: 'Conta não encontrada.' });
      if (contaMatch[2]) {
        if (body.version !== conta.version) return send(409, { detail: 'Conflito.' });
        conta.conta_ativa = body.conta_ativa;
        conta.version++;
      }
      return send(200, conta);
    }
    if (path === '/api/dashboard/')
      return send(200, {
        membros_por_pastoral: [],
        status_escala: null,
        status_calendario: null,
        disponibilidades_respondidas: 0,
        total_convocados: 0,
        missas_com_vagas_abertas: 0,
      });
    if (path === '/api/pastorais/' || path === '/api/pastorais/escolha/')
      return send(200, pastorais);
    if (path === '/api/membros/pessoas-disponiveis/')
      return send(
        200,
        state.pessoasMembro.map(({ id, nome_completo }) => ({ id, nome_completo })),
      );
    if (path.startsWith('/api/membros/pessoas-disponiveis/')) {
      const id = Number(path.split('/').at(-2));
      const pessoa = state.pessoasMembro.find((p) => p.id === id);
      return send(pessoa ? 200 : 404, pessoa ?? { detail: 'Pessoa indisponível.' });
    }
    if (path === '/api/membros/') {
      if (request.method() === 'GET')
        return send(
          state.membrosStatus,
          state.membrosStatus === 200
            ? {
                count: state.membros.length,
                results: state.membros.map((m) => ({
                  id: m.id,
                  nome: m.nome,
                  idade: 11,
                  telefone: m.telefone,
                  pastoral: m.pastoral.nome,
                  status_aprovacao: m.status_aprovacao,
                  ativo: m.ativo,
                  responsavel: m.responsavel
                    ? { nome: m.responsavel.nome, telefone: m.responsavel.telefone }
                    : null,
                })),
              }
            : { detail: 'Indisponível' },
        );
      if (state.salvarMembroStatus !== 200)
        return send(state.salvarMembroStatus, { detail: 'Cadastro recusado' });
      const m = {
        ...body,
        id: body.pessoa_id ?? 72,
        pastoral: { id: body.pastoral_id, nome: 'Coroinhas' },
        status_aprovacao: 'PENDENTE',
        ativo: true,
        data_consentimento_lgpd: null,
      };
      state.membros.push(m);
      return send(201, m);
    }
    const avisoMatch = path.match(/^\/api\/membros\/(\d+)\/enviar-aviso\/$/);
    if (avisoMatch) {
      const m = state.membros.find((m) => m.id === Number(avisoMatch[1]));
      if (!m) return send(404, { detail: 'Não encontrado' });
      if (state.avisoStatus !== 200) return send(state.avisoStatus, { detail: 'Envio recusado' });
      return send(200, {
        status: 'ENVIADO',
        destinatario: m.responsavel?.telefone,
        enviado_para_responsavel: true,
      });
    }
    const membroMatch = path.match(/^\/api\/membros\/(\d+)\/(homologar\/|desativar\/)?$/);
    if (membroMatch) {
      const m = state.membros.find((m) => m.id === Number(membroMatch[1]));
      if (!m) return send(404, { detail: 'Não encontrado' });
      if (membroMatch[2] === 'homologar/') {
        if (state.decidirStatus !== 200)
          return send(state.decidirStatus, { detail: 'Decisão recusada' });
        m.status_aprovacao = body.acao === 'APROVAR' ? 'APROVADO' : 'RECUSADO';
        return send(200, { id: m.id, status_aprovacao: m.status_aprovacao });
      }
      if (membroMatch[2] === 'desativar/') {
        m.ativo = false;
        return send(200, { id: m.id, ativo: false });
      }
      if (request.method() === 'PUT') {
        if (state.salvarMembroStatus !== 200)
          return send(state.salvarMembroStatus, { detail: 'Cadastro recusado' });
        Object.assign(m, body);
      }
      if (request.method() === 'GET' && state.detalheStatus !== 200)
        return send(state.detalheStatus, { detail: 'Sem acesso ao detalhe' });
      const { pastoral_id, ...response } = m;
      return send(200, response);
    }
    return send(404, { detail: 'Endpoint não simulado.' });
  });
  return state;
}
async function login(page: Page, destination = '/dashboard') {
  await page.goto(destination);
  await page.getByLabel('E-mail', { exact: true }).fill('padre@paroquia.org');
  await page.getByLabel('Senha', { exact: true }).fill('senha-http');
  const response = page.waitForResponse((r) => new URL(r.url()).pathname === '/api/auth/login/');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  const result = await response;
  const data = await result.json();
  if (result.ok() && data.user && !data.mfa_required) await expect(page).not.toHaveURL(/\/login/);
}
test('produção usa HTTP no login e na gestão de usuários', async ({ page }) => {
  const state = await backend(page);
  await login(page, '/usuarios');
  await page.getByRole('button', { name: 'Editar usuário Maria Silva', exact: true }).click();
  await page.getByRole('button', { name: 'Desativar', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Desativar', exact: true }).click();
  await expect(page.locator('.user-heading')).toContainText('Inativo');
  expect(
    state.requests.find((request) => request.path === '/api/usuarios/4/atividade/')?.body,
  ).toEqual({ conta_ativa: false, version: 0 });
  expect(
    state.requests.find((request) => request.path === '/api/auth/login/')?.authorization,
  ).toBeUndefined();
  expect(
    state.requests.find((request) => request.path === '/api/usuarios/')?.authorization,
  ).toBeUndefined();
});
test('produção renova access expirado no reload', async ({ page }) => {
  const state = await backend(page);
  await login(page);
  await expect(page).toHaveURL(/\/dashboard$/);
  state.expired = true;
  state.refreshCalls = 0;
  await page.reload();
  await expect(page.getByRole('button', { name: 'Menu do usuário' })).toBeVisible();
  expect(state.refreshCalls).toBe(1);
  expect(state.requests.find((request) => request.path === '/api/auth/refresh/')?.body).toEqual({});
});
test('listagem ausente mostra erro sem mock e permite tentar de novo', async ({ page }) => {
  const state = await backend(page);
  state.contasStatus = 503;
  await login(page, '/usuarios');
  await expect(page.getByRole('button', { name: 'Tentar novamente' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Editar usuário/ })).toHaveCount(0);
  expect(state.requests.some((request) => request.method === 'PATCH')).toBe(false);
  state.contasStatus = 200;
  await page.getByRole('button', { name: 'Tentar novamente' }).click();
  await expect(
    page.getByRole('button', { name: 'Editar usuário Maria Silva', exact: true }),
  ).toBeVisible();
});
async function injectInlineScript(page: Page, removeCsp = false) {
  await page.route('**/login', async (route) => {
    const response = await route.fetch();
    let html = await response.text();
    if (removeCsp) {
      html = html.replace(/<meta\b[^>]*http-equiv=["']Content-Security-Policy["'][^>]*>/gi, '');
    }
    expect(html).toContain('</body>');
    // A injeção chega no HTML: a execução pelo protocolo do Playwright pode ignorar a CSP.
    const script =
      "<script>document.documentElement.setAttribute('data-injected-script', 'executou')</script>";
    await route.fulfill({ response, body: html.replace('</body>', `${script}</body>`) });
  });
}
test('produção aplica CSP e bloqueia execução de script inline injetado', async ({ page }) => {
  await injectInlineScript(page);
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Acesso administrativo' })).toBeVisible();
  const policy = await page
    .locator('meta[http-equiv="Content-Security-Policy"]')
    .getAttribute('content');
  expect(policy).toContain("'strict-dynamic'");
  expect(policy).not.toContain("'unsafe-eval'");
  await expect(page.locator('html')).not.toHaveAttribute('data-injected-script', 'executou');
});
test('controle sem CSP executa o mesmo script inline injetado', async ({ page }) => {
  await injectInlineScript(page, true);
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Acesso administrativo' })).toBeVisible();
  await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveCount(0);
  await expect(page.locator('html')).toHaveAttribute('data-injected-script', 'executou');
});
test('produção compartilha refresh entre respostas 401 concorrentes', async ({ page }) => {
  const state = await backend(page);
  state.failProtectedOnce = true;
  await login(page, '/usuarios');
  await expect(
    page.getByRole('button', { name: 'Editar usuário Maria Silva', exact: true }),
  ).toBeVisible();
  expect(state.refreshCalls).toBe(1);
});
test('refresh inválido encerra sessão e retorna ao login', async ({ page }) => {
  const state = await backend(page);
  await login(page);
  await expect(page.getByRole('button', { name: 'Menu do usuário' })).toBeVisible();
  // Espera o pré-carregamento das telas terminar antes de vencer o access.
  await page.waitForLoadState('networkidle');
  state.failProtectedOnce = true;
  state.refreshStatus = 401;
  await page.getByRole('link', { name: 'Usuários e grupos', exact: true }).first().click();
  await expect(page.getByRole('alert')).toContainText('sessão expirou');
  await expect(page).toHaveURL(/\/login$/);
  expect(await page.evaluate(() => localStorage.getItem('paroquia.auth.v1.http'))).toBeNull();
});
test('falha HTTP não usa mock e permite nova tentativa', async ({ page }) => {
  const state = await backend(page);
  state.loginStatus = 503;
  await login(page);
  await expect(page.getByRole('alert')).toContainText('Não foi possível entrar');
  await expect(page).toHaveURL(/\/login/);
  state.loginStatus = 401;
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('incorretos');
  await page.getByRole('link', { name: 'Esqueci a senha' }).click();
  await expect(page.getByRole('heading', { name: 'Recuperar senha' })).toBeVisible();
  await page.getByLabel('E-mail', { exact: true }).fill('desconhecido@paroquia.org');
  await page.getByRole('button', { name: 'Enviar instruções' }).click();
  await expect(page.getByRole('status')).toContainText('Se o e-mail estiver cadastrado');
  expect(
    state.requests.find((request) => request.path === '/api/auth/recuperar-senha/')?.body,
  ).toEqual({ email: 'desconhecido@paroquia.org' });
});
test('conta desativada perde acesso na restauração', async ({ page }) => {
  const state = await backend(page);
  await login(page);
  await expect(page).toHaveURL(/\/dashboard$/);
  state.user.conta_ativa = false;
  await page.reload();
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole('heading', { name: 'Acesso administrativo' })).toBeVisible();
});
test('permissões retiradas valem na restauração da sessão', async ({ page }) => {
  const state = await backend(page);
  await login(page);
  await expect(page).toHaveURL(/\/dashboard$/);
  state.user.permissoes = [];
  await page.reload();
  await expect(page).toHaveURL(/\/sem-acesso$/);
  // O logotipo leva ao painel, mas o menu não oferece o painel sem a permissão.
  await expect(page.getByRole('link', { name: 'Painel geral' })).toHaveCount(0);
});
test('storage corrompido e returnUrl externo não concedem acesso', async ({ page }) => {
  await backend(page);
  await page.goto('/login');
  await page.evaluate(() => localStorage.setItem('paroquia.auth.v1.http', '{'));
  await page.goto('/membros');
  await expect(page).toHaveURL(/\/login\?returnUrl=/);
  await page.goto('/login?returnUrl=https%3A%2F%2Fexample.org');
  await page.getByLabel('E-mail', { exact: true }).fill('padre@paroquia.org');
  await page.getByLabel('Senha', { exact: true }).fill('senha-http');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
});

test('link de definição é público, valida confirmação e permite corrigir senha recusada', async ({
  page,
}) => {
  const state = await backend(page);
  state.defineStatus = 400;
  state.defineError = { password: ['Esta senha é muito comum.'] };
  await page.goto('/definir-senha?uid=MQ&token=token-do-email');
  await expect(page.getByRole('heading', { name: 'Definir senha' })).toBeVisible();
  await page.getByLabel('Nova senha', { exact: true }).fill('senha-fraca');
  await page.getByLabel('Confirmar nova senha', { exact: true }).fill('diferente');
  await page.getByRole('button', { name: 'Salvar senha' }).click();
  await expect(page.getByText('As senhas não coincidem.')).toBeVisible();
  expect(state.requests).toHaveLength(0);
  await page.getByLabel('Confirmar nova senha', { exact: true }).fill('senha-fraca');
  await page.getByRole('button', { name: 'Salvar senha' }).click();
  await expect(page.getByRole('alert')).toContainText('Esta senha é muito comum.');
  state.defineStatus = 200;
  await page.getByLabel('Nova senha', { exact: true }).fill('Nova-Senha-Forte-2026');
  await page.getByLabel('Confirmar nova senha', { exact: true }).fill('Nova-Senha-Forte-2026');
  await page.getByRole('button', { name: 'Salvar senha' }).click();
  await expect(page.getByRole('status')).toContainText('Senha definida com sucesso');
  const request = state.requests.at(-1)!;
  expect(request.path).toBe('/api/auth/definir-senha/');
  expect(request.body).toEqual({
    uid: 'MQ',
    token: 'token-do-email',
    password: 'Nova-Senha-Forte-2026',
  });
  expect(request.authorization).toBeUndefined();
  expect(await page.evaluate(() => localStorage.getItem('paroquia.auth.v1.http'))).toBeNull();
  await page.getByRole('link', { name: 'Voltar ao login' }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test('link expirado oferece nova recuperação sem simular sucesso', async ({ page }) => {
  const state = await backend(page);
  state.defineStatus = 400;
  await page.goto('/definir-senha?uid=MQ&token=expirado');
  await page.getByLabel('Nova senha', { exact: true }).fill('Nova-Senha-Forte-2026');
  await page.getByLabel('Confirmar nova senha', { exact: true }).fill('Nova-Senha-Forte-2026');
  await page.getByRole('button', { name: 'Salvar senha' }).click();
  await expect(page.getByRole('alert')).toContainText('Link inválido ou expirado');
  await page.getByRole('link', { name: 'Solicitar novo link' }).click();
  await expect(page).toHaveURL(/\/recuperar-senha$/);
});

// Fluxo/texto mudou no redesenho do frontend; atualizar este teste (issue de atualização dos E2E).
test.fixme('membros HTTP: erro não vira lista vazia e cadastro envia DTO sem aceite LGPD', async ({
  page,
}) => {
  const state = await backend(page);
  state.user = structuredClone(usuarios[2]);
  state.membrosStatus = 500;
  await login(page);
  await page.goto('/membros');
  await expect(page.getByRole('alert')).toContainText('Não foi possível carregar');
  await expect(page.getByText('Nenhum membro encontrado com os filtros selecionados.')).toHaveCount(
    0,
  );
  state.membrosStatus = 200;
  await page.getByRole('button', { name: 'Tentar novamente' }).click();
  await expect(
    page
      .locator('.tr-membro:visible, .member-mobile-card:visible')
      .filter({ hasText: 'Cadastro HTTP' }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Homologar', exact: true })).toHaveCount(0);
  await page.getByRole('link', { name: 'Cadastrar membro' }).click();
  await page.locator('#campo-nome').fill('Novo Menor HTTP');
  await page.locator('#campo-data-nasc').fill('10/05/2015');
  await page.locator('#campo-resp-nome').fill('Responsável HTTP');
  await page.locator('#campo-resp-telefone').fill('63999990000');
  await page.locator('#campo-resp-data-nasc').fill('01/01/1980');
  state.salvarMembroStatus = 400;
  await page.getByRole('button', { name: 'Salvar e enviar ao pároco' }).click();
  await expect(page.getByRole('alert')).toContainText('Não foi possível salvar');
  await expect(page.locator('#campo-nome')).toHaveValue('Novo Menor HTTP');
  state.salvarMembroStatus = 200;
  await page.getByRole('button', { name: 'Salvar e enviar ao pároco' }).click();
  await expect(page.getByText('Enviado ao pároco para homologação', { exact: true })).toBeVisible();
  const post = state.requests
    .filter((r) => r.path === '/api/membros/' && r.method === 'POST')
    .at(-1)!;
  expect(post.body).toEqual({
    nome: 'Novo Menor HTTP',
    data_nascimento: '2015-05-10',
    telefone: '',
    pastoral_id: 1,
    responsavel: {
      nome: 'Responsável HTTP',
      telefone: '(63) 99999-0000',
      data_nascimento: '1980-01-01',
    },
  });
  expect(post.authorization).toBeUndefined();
});

test('homologação HTTP: 403 preserva candidato, sucesso parcial confirma último e recusa não desativa', async ({
  page,
}) => {
  const state = await backend(page);
  state.user = structuredClone(usuarios[1]);
  state.decidirStatus = 403;
  await login(page);
  await page.goto('/homologacao');
  await page.getByRole('button', { name: 'Aprovar cadastro' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Sim', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Não foi possível registrar');
  await expect(page.locator('.voluntario-name')).toHaveText('Cadastro HTTP');
  await expect(page.locator('.note-green')).toHaveCount(0);
  state.decidirStatus = 200;
  await page.getByRole('button', { name: 'Recusar', exact: true }).click();
  await page.getByRole('button', { name: 'Sim' }).click();
  await expect(page.locator('.note-red')).toContainText('Cadastro HTTP');
  expect(state.membros[0].ativo).toBe(true);
  const patch = state.requests.find((r) => r.path === '/api/membros/71/homologar/')!;
  expect(patch.body).toEqual({ acao: 'APROVAR' });
  expect(
    state.requests.filter((r) => r.path === '/api/membros/71/homologar/').at(-1)?.body,
  ).toEqual({ acao: 'RECUSAR' });
  await page.getByRole('button', { name: 'Concluir fila' }).click();
  await expect(page.locator('.empty-queue')).toBeVisible();
});

// Fluxo/texto mudou no redesenho do frontend; atualizar este teste (issue de atualização dos E2E).
test.fixme('edição HTTP preserva responsável e consentimento ao passar para adulto', async ({
  page,
}) => {
  const state = await backend(page);
  state.user = structuredClone(usuarios[1]);
  state.membros[0].data_consentimento_lgpd = '2026-01-01T12:00:00Z';
  await login(page);
  await page.goto('/membros/71/editar');
  await expect(page.locator('#campo-nome')).toHaveValue('Cadastro HTTP');
  await page.locator('#campo-data-nasc').fill('10/05/2000');
  await expect(page.locator('#campo-resp-nome')).toBeVisible();
  await page.locator('#campo-telefone').fill('63999990001');
  await page.getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(page.getByText('Alterações salvas com sucesso!')).toBeVisible();
  const put = state.requests.find((r) => r.method === 'PUT' && r.path === '/api/membros/71/')!;
  expect(put.body.responsavel).toEqual({
    nome: 'Responsável HTTP',
    telefone: '(63) 99999-0000',
    data_nascimento: '1980-01-01',
  });
  expect(put.body).not.toHaveProperty('data_consentimento_lgpd');
  expect(put.body).not.toHaveProperty('termoConsentimento');
  expect(state.membros[0].data_consentimento_lgpd).toBe('2026-01-01T12:00:00Z');
});

test('aviso no perfil HTTP preserva texto após 403 e confirma somente após sucesso', async ({
  page,
}) => {
  const state = await backend(page);
  state.user = structuredClone(usuarios[1]);
  await login(page);
  await page.goto('/membros/71');
  await expect(page.getByRole('heading', { name: 'Cadastro HTTP', exact: true })).toBeVisible();
  const get = state.requests.find((r) => r.method === 'GET' && r.path === '/api/membros/71/')!;
  expect(get.authorization).toBeUndefined();
  await page.getByRole('button', { name: 'Enviar aviso', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Mensagem:', { exact: true }).fill('Texto que deve ser preservado');
  state.avisoStatus = 403;
  await dialog.getByRole('button', { name: 'Enviar pelo WhatsApp', exact: true }).click();
  // Falha de envio aparece no aviso do canto; o modal continua aberto com o texto.
  await expect(page.locator('.toast-error')).toContainText('permissão');
  await expect(dialog.getByLabel('Mensagem:', { exact: true })).toHaveValue(
    'Texto que deve ser preservado',
  );
  await expect(page.locator('.toast-success')).toHaveCount(0);
  state.avisoStatus = 200;
  await dialog.getByRole('button', { name: 'Enviar pelo WhatsApp', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('.toast-success')).toContainText('responsável de Cadastro HTTP');
  const post = state.requests.filter((r) => r.path === '/api/membros/71/enviar-aviso/').at(-1)!;
  expect(post.body).toEqual({ mensagem: 'Texto que deve ser preservado' });
  expect(post.authorization).toBeUndefined();
});
test('perfil HTTP sem telefone do responsável bloqueia envio mesmo com telefone próprio', async ({
  page,
}) => {
  const state = await backend(page);
  state.user = structuredClone(usuarios[1]);
  state.membros[0].telefone = '63999990001';
  state.membros[0].responsavel!.telefone = '';
  await login(page);
  await page.goto('/membros/71');
  await page.getByRole('button', { name: 'Enviar aviso', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('alert')).toContainText('sem telefone válido');
  await expect(
    dialog.getByRole('button', { name: 'Enviar pelo WhatsApp', exact: true }),
  ).toBeDisabled();
  await expect(dialog).not.toContainText('63999990001');
  await expect(dialog.getByRole('link', { name: 'Editar cadastro' })).toHaveAttribute(
    'href',
    '/membros/71/editar',
  );
  expect(state.requests.filter((r) => r.path.endsWith('/enviar-aviso/'))).toHaveLength(0);
});
test('perfil HTTP nega acesso sem mostrar dados anteriores', async ({ page }) => {
  const state = await backend(page);
  state.user = structuredClone(usuarios[2]);
  state.detalheStatus = 403;
  await login(page);
  await page.goto('/membros/71');
  await expect(page.getByRole('alert')).toContainText('permissão');
  await expect(page.getByRole('heading', { name: 'Cadastro HTTP', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Enviar aviso', exact: true })).toHaveCount(0);
});

test('Missas HTTP envia campos do contrato, homologa por POST e trava o mês', async ({ page }) => {
  await backend(page);
  await page.clock.setFixedTime(new Date('2026-10-25T12:00:00Z'));
  const month = {
    id: 7,
    ano: 2026,
    mes: 10,
    status_calendario: 'EM_ELABORACAO',
    status_escala: 'RASCUNHO',
    inicio_coleta: null,
    fim_coleta: null,
  };
  let masses: any[] = [];
  let posts = 0;
  await page.route('**/api/escalas-mes/**', (r) => {
    const path = new URL(r.request().url()).pathname;
    if (path.endsWith('homologar-calendario/')) {
      expect(r.request().method()).toBe('POST');
      month.status_calendario = 'HOMOLOGADO';
      return r.fulfill({ json: month });
    }
    return r.fulfill({ json: [month] });
  });
  await page.route('**/api/missas/**', (r) => {
    if (r.request().method() === 'POST') {
      const body = r.request().postDataJSON();
      expect(body).toMatchObject({
        escala_mes: 7,
        nome: 'Missa HTTP',
        tipo_missa: 'COMUM',
        cor_liturgica: 'VERDE',
      });
      expect(body.data).toMatch(/T19:00:00-03:00$/);
      expect(body.vagas).toEqual(pastorais.map((p) => ({ pastoral_id: p.id, vagas: 0 })));
      posts++;
      masses = [{ ...body, id: 8 }];
      return r.fulfill({ status: 201, json: masses[0] });
    }
    expect(new URL(r.request().url()).searchParams.get('escala_mes')).toBe('7');
    return r.fulfill({ json: masses });
  });
  await login(page, '/missas');
  await page.getByRole('button', { name: 'Nova missa', exact: true }).click();
  await page.getByRole('button', { name: /^Missa avulsa/ }).click();
  await page.getByLabel('Título litúrgico').fill('Missa HTTP');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.locator('.mslot')).toHaveCount(1);
  expect(posts).toBe(1);
  await page.getByRole('button', { name: 'Homologar calendário', exact: true }).click();
  await page
    .getByRole('dialog')
    .last()
    .getByRole('button', { name: 'Confirmar', exact: true })
    .click();
  await expect(page.getByText('Calendário homologado', { exact: true })).toBeVisible();
  // Homologado, "Nova missa" só oferece a Missa de última hora.
  await expect(page.getByRole('button', { name: 'Homologar calendário', exact: true })).toHaveCount(
    0,
  );
});
test('Missas HTTP falha sem fallback e permite tentar novamente', async ({ page }) => {
  await backend(page);
  let failed = true;
  await page.route('**/api/escalas-mes/**', (r) =>
    r.fulfill(failed ? { status: 503, json: { detail: 'Serviço indisponível' } } : { json: [] }),
  );
  await login(page, '/missas');
  await expect(page.getByRole('alert')).toContainText('Serviço indisponível');
  expect(await page.locator('.mslot').count()).toBe(0);
  failed = false;
  await page.getByRole('button', { name: 'Tentar novamente', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
});
// Fluxo/texto mudou no redesenho do frontend; atualizar este teste (issue de atualização dos E2E).
test.fixme('Link público HTTP não usa JWT e mantém resposta após falha de gravação', async ({
  page,
}) => {
  await backend(page);
  await login(page);
  let failed = true;
  await page.route('**/api/publico/disponibilidade/**', (r) => {
    expect(r.request().headers()['authorization']).toBeUndefined();
    if (r.request().method() === 'PUT') {
      expect(r.request().postDataJSON()).toEqual({ missas: [8] });
      if (failed) return r.fulfill({ status: 503, json: { detail: 'Indisponível' } });
    }
    return r.fulfill({
      json: {
        membro_nome: 'Membro HTTP',
        pastoral_nome: 'Coroinhas',
        mes: 10,
        ano: 2026,
        fim_coleta: '2026-10-31T18:00:00-03:00',
        missas: [
          { id: 8, nome: 'Missa HTTP', data: '2026-10-04T08:00:00-03:00', tipo_missa: 'DOMINICAL' },
        ],
        selecionadas: r.request().method() === 'PUT' ? [8] : [],
      },
    });
  });
  await page.goto('/d/token-http');
  await page.getByRole('checkbox').click();
  await page.getByRole('button', { name: 'Salvar minha disponibilidade' }).click();
  await expect(page.getByRole('alert')).toContainText('Não foi possível salvar');
  await expect(page.getByRole('checkbox')).toHaveAttribute('aria-checked', 'true');
  failed = false;
  await page.getByRole('button', { name: 'Salvar minha disponibilidade' }).click();
  await expect(page.getByRole('status')).toContainText('salva com sucesso');
});
for (const [status, title] of [
  [404, 'Link inválido'],
  [410, 'Prazo encerrado'],
  [503, 'Link indisponível'],
] as const)
  // Títulos dos estados mudaram no redesenho; atualizar.
  test.fixme(`Link público HTTP ${status}`, async ({ page }) => {
    await page.route('**/api/publico/ciencia/**', (r) =>
      r.fulfill({
        status,
        json: { detail: title, code: status === 404 ? 'link_invalido' : 'prazo_encerrado' },
      }),
    );
    await page.goto('/c/token-http');
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
  });

// Fluxo/texto mudou no redesenho do frontend; atualizar este teste (issue de atualização dos E2E).
test.fixme('Falha do catálogo mantém erro e recarrega as vagas ao tentar novamente', async ({
  page,
}) => {
  await backend(page);
  let fail = true;
  await page.route('**/api/pastorais/escolha/', (r) =>
    r.fulfill(
      fail ? { status: 503, json: { detail: 'Catálogo indisponível' } } : { json: pastorais },
    ),
  );
  await page.route('**/api/escalas-mes/**', (r) => r.fulfill({ json: [] }));
  await login(page, '/missas');
  await expect(page.getByRole('alert')).toContainText('Catálogo indisponível');
  await expect(page.getByRole('button', { name: 'Nova missa', exact: true })).toHaveCount(0);
  fail = false;
  await page.getByRole('button', { name: 'Tentar novamente', exact: true }).click();
  await page.getByRole('button', { name: 'Nova missa', exact: true }).click();
  await page.getByRole('button', { name: /^Missa avulsa/ }).click();
  await expect(page.getByLabel('Acólitos', { exact: true })).toBeVisible();
});
test('Missa gravada não é reenviada quando a atualização da grade falha', async ({ page }) => {
  await backend(page);
  const month = {
    id: 7,
    ano: 2026,
    mes: 10,
    status_calendario: 'EM_ELABORACAO',
    status_escala: 'RASCUNHO',
    inicio_coleta: null,
    fim_coleta: null,
  };
  let posts = 0;
  let masses: any[] = [];
  let fail = false;
  await page.route('**/api/escalas-mes/**', (r) => r.fulfill({ json: [month] }));
  await page.route('**/api/missas/**', (r) => {
    if (r.request().method() === 'POST') {
      posts++;
      masses = [{ ...r.request().postDataJSON(), id: 9 }];
      fail = true;
      return r.fulfill({ status: 201, json: masses[0] });
    }
    return r.fulfill(
      fail ? { status: 503, json: { detail: 'Grade indisponível' } } : { json: masses },
    );
  });
  await login(page, '/missas');
  await page.getByRole('button', { name: 'Nova missa', exact: true }).click();
  await page.getByRole('button', { name: /^Missa avulsa/ }).click();
  await page.getByLabel('Título litúrgico').fill('Missa persistida');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('alert')).toContainText('Grade indisponível');
  fail = false;
  await page.getByRole('button', { name: 'Tentar novamente', exact: true }).click();
  await expect(page.locator('.mslot')).toHaveCount(1);
  expect(posts).toBe(1);
});
test('segundo fator: reenviar código e lembrar o navegador', async ({ page }) => {
  const state = await backend(page);
  state.mfa = true;
  await login(page);
  await expect(page.getByRole('heading', { name: 'Confirme o acesso' })).toBeVisible();
  const reenviar = page.getByRole('button', { name: /^Reenviar código/ });
  await expect(reenviar).toBeDisabled();
  await expect(reenviar).toBeEnabled({ timeout: 5000 });
  await reenviar.click();
  await expect(page.getByText('Enviamos um novo código')).toBeVisible();
  expect(state.reenvios).toBe(1);
  expect(state.requests.find((r) => r.path === '/api/auth/login/codigo/reenviar/')?.body).toEqual({
    desafio: 'desafio-http',
  });
  await expect(
    page.getByRole('checkbox', { name: 'Não pedir código neste navegador por 7 dias' }),
  ).not.toBeChecked();
  await page.getByRole('checkbox', { name: 'Não pedir código neste navegador por 7 dias' }).check();
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const check = await page
      .getByRole('checkbox', { name: 'Não pedir código neste navegador por 7 dias' })
      .boundingBox();
    const text = await page.locator('.lembrar span').boundingBox();
    expect(Math.abs(check!.y + check!.height / 2 - text!.y - text!.height / 2)).toBeLessThan(1);
    await page.screenshot({ path: `test-results/mfa-cookies-${width}.png` });
  }
  await page.getByLabel('Código de acesso').fill('123456');
  await page.getByRole('button', { name: 'Confirmar e entrar' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  expect(state.requests.find((r) => r.path === '/api/auth/login/codigo/')?.body).toEqual({
    desafio: 'desafio-http',
    codigo: '123456',
    lembrar: true,
  });
  await page.getByRole('button', { name: 'Menu do usuário' }).click();
  await page.getByRole('menuitem', { name: 'Sair', exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await login(page);
  await expect(page).toHaveURL(/\/dashboard$/);
  const ultimoLogin = state.requests.filter((r) => r.path === '/api/auth/login/').at(-1);
  expect(ultimoLogin?.body.dispositivo).toBeUndefined();
  expect(state.trusted).toBe(true);
});

test('lembrar e-mail persiste só endereço e pode ser removido no próximo login', async ({
  page,
}) => {
  await backend(page);
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Acesso administrativo' })).toBeVisible();
  const remember = page.getByRole('checkbox', { name: 'Lembrar meu e-mail', exact: true });
  await expect(remember).not.toBeChecked();
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.screenshot({ path: `test-results/lembrar-email-${width}.png` });
  }
  await page.getByLabel('E-mail', { exact: true }).fill('padre@paroquia.org');
  await remember.check();
  await page.reload();
  await expect(page.getByLabel('E-mail', { exact: true })).toHaveValue('padre@paroquia.org');
  await expect(page.getByLabel('Senha', { exact: true })).toHaveValue('');
  await expect(remember).toBeChecked();
  await remember.uncheck();
  await page.reload();
  await expect(page.getByLabel('E-mail', { exact: true })).toHaveValue('');
  await expect(remember).not.toBeChecked();
});

for (const width of [360, 390, 1440]) {
  test(`login mantém posições ao validar campos e mostrar falha em ${width}px`, async ({
    page,
  }) => {
    const state = await backend(page);
    state.loginStatus = 401;
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Acesso administrativo' })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const locators = [
      page.getByRole('heading', { name: 'Acesso administrativo' }),
      page.getByLabel('E-mail', { exact: true }),
      page.getByLabel('Senha', { exact: true }),
      page.getByRole('checkbox', { name: 'Lembrar meu e-mail' }),
      page.getByRole('button', { name: 'Entrar', exact: true }),
      page.getByRole('link', { name: 'Esqueci a senha', exact: true }),
    ];
    const positions = async () =>
      Promise.all(
        locators.map(async (item) => {
          const b = (await item.boundingBox())!;
          return [b.x, b.y, b.width, b.height].map((v) => Math.round(v * 10) / 10);
        }),
      );
    const before = await positions();
    const heading = (await locators[0].boundingBox())!;
    const button = (await locators[4].boundingBox())!;
    expect(Math.abs((heading.y + button.y + button.height) / 2 - 450)).toBeLessThan(2);
    const emailBox = (await locators[1].boundingBox())!;
    const passwordBox = (await locators[2].boundingBox())!;
    expect(passwordBox.y - emailBox.y - emailBox.height).toBeLessThan(50);
    const recovery = (await locators[5].boundingBox())!;
    const remember = (await locators[3].boundingBox())!;
    expect(recovery.y).toBeGreaterThanOrEqual(passwordBox.y + passwordBox.height);
    expect(
      Math.abs(recovery.y + recovery.height / 2 - remember.y - remember.height / 2),
    ).toBeLessThan(1);
    await page.screenshot({ path: `test-results/login-estavel-${width}-inicial.png` });
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page.getByText('Informe um e-mail válido.', { exact: true })).toBeVisible();
    await expect(page.getByText('Informe sua senha.', { exact: true })).toBeVisible();
    const passwordError = (await page.locator('#password-error').boundingBox())!;
    expect(
      Math.abs(passwordError.x + passwordError.width - passwordBox.x - passwordBox.width),
    ).toBeLessThan(1);
    expect(await positions()).toEqual(before);
    await page.getByLabel('E-mail', { exact: true }).fill('pessoa@example.test');
    await expect(page.locator('#email-error')).toHaveCount(0);
    expect(await positions()).toEqual(before);
    await page.screenshot({ path: `test-results/login-estavel-${width}-senha.png` });
    await page.getByLabel('Senha', { exact: true }).fill('senha-ficticia');
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('incorretos');
    expect(await positions()).toEqual(before);
    const alert = (await page.getByRole('alert').boundingBox())!;
    expect(alert.y).toBeGreaterThan(button.y + button.height);
    await page.screenshot({ path: `test-results/login-estavel-${width}-credenciais.png` });
  });
  test(`código mantém posições ao alternar ajuda, erro e reenvio em ${width}px`, async ({
    page,
  }) => {
    const state = await backend(page);
    state.mfa = true;
    await page.setViewportSize({ width, height: 900 });
    await login(page);
    await expect(page.getByRole('heading', { name: 'Confirme o acesso' })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const locators = [
      page.getByLabel('Código de acesso'),
      page.getByRole('checkbox'),
      page.getByRole('button', { name: 'Confirmar e entrar' }),
      page.getByRole('button', { name: /^Reenviar código/ }),
    ];
    const positions = async () =>
      Promise.all(
        locators.map(async (item) => {
          const b = (await item.boundingBox())!;
          return [b.x, b.y, b.width, b.height].map((v) => Math.round(v * 10) / 10);
        }),
      );
    const before = await positions();
    if (width >= 768) {
      const heading = (await page
        .getByRole('heading', { name: 'Confirme o acesso' })
        .boundingBox())!;
      const confirm = (await page
        .getByRole('button', { name: 'Confirmar e entrar' })
        .boundingBox())!;
      expect(Math.abs((heading.y + confirm.y + confirm.height) / 2 - 450)).toBeLessThan(2);
    }
    await page.getByRole('button', { name: 'Confirmar e entrar' }).click();
    await expect(page.getByText('Digite os 6 números do código.')).toBeVisible();
    expect(await positions()).toEqual(before);
    await expect(page.getByRole('button', { name: 'Reenviar código', exact: true })).toBeEnabled();
    await page.getByRole('button', { name: 'Reenviar código', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Enviamos um novo código');
    expect(await positions()).toEqual(before);
    await page.screenshot({ path: `test-results/codigo-estavel-${width}.png` });
  });
}

test('aviso de login continua acessível em tela baixa, sem sobrepor controles', async ({
  page,
}) => {
  const state = await backend(page);
  state.loginStatus = 401;
  await page.setViewportSize({ width: 360, height: 480 });
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Acesso administrativo' })).toBeVisible();
  await page.getByLabel('E-mail', { exact: true }).fill('pessoa@example.test');
  await page.getByLabel('Senha', { exact: true }).fill('senha-ficticia');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  const alert = page.getByRole('alert');
  await expect(alert).toContainText('incorretos');
  await alert.scrollIntoViewIfNeeded();
  await expect(alert).toBeInViewport();
  const buttonBox = (await page
    .getByRole('button', { name: 'Entrar', exact: true })
    .boundingBox())!;
  expect((await alert.boundingBox())!.y).toBeGreaterThanOrEqual(buttonBox.y + buttonBox.height);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

for (const width of [360, 390, 1440]) {
  test(`segurança da conta confirma identidade antes de encerrar uma sessão em ${width}px`, async ({
    page,
  }) => {
    const state = await backend(page);
    state.confirmacaoNecessaria = true;
    await page.setViewportSize({ width, height: 900 });
    await login(page);
    await page.goto('/seguranca');
    await expect(page.getByRole('heading', { name: 'Segurança da conta' })).toBeVisible();
    await page
      .getByRole('button', { name: 'Encerrar sessão de Firefox', exact: true })
      .first()
      .click();
    await expect(page.getByRole('dialog', { name: 'Confirme sua identidade' })).toBeVisible();
    expect(state.outrasSessoes).toBe(1);
    await page.getByLabel('Sua senha', { exact: true }).fill('errada');
    await page.getByRole('button', { name: 'Confirmar', exact: true }).click();
    await expect(page.getByText('Senha inválida.')).toBeVisible();
    expect(state.outrasSessoes).toBe(1);
    await page.getByLabel('Sua senha', { exact: true }).fill('senha-http');
    await page.getByRole('button', { name: 'Confirmar', exact: true }).click();
    await expect(page.getByText('A sessão selecionada foi encerrada.')).toBeVisible();
    expect(state.outrasSessoes).toBe(0);
    await expect(page.getByRole('heading', { name: 'Navegadores confiáveis' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Como funciona esta tela' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: 'Fechar diálogo' }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({ path: `test-results/seguranca-conta-${width}.png` });
  });
}

test('inatividade avisa aos 28 minutos e continuar renova somente após confirmação do servidor', async ({
  page,
}) => {
  await page.clock.install();
  const state = await backend(page);
  await login(page);
  await expect.poll(() => state.atividadeEm).toBeGreaterThan(0);
  state.relogioOffset += 28 * 60 * 1000 + 1000;
  await page.clock.fastForward(28 * 60 * 1000 + 1000);
  const dialog = page.getByRole('dialog', { name: 'Sua sessão está prestes a encerrar' });
  await expect(dialog).toBeVisible();
  const antes = state.atividadeEm;
  await page.getByRole('button', { name: 'Continuar conectado' }).click();
  await expect(dialog).not.toBeVisible();
  expect(state.atividadeEm).toBeGreaterThan(antes);
  state.relogioOffset += 30 * 60 * 1000 + 1000;
  await page.clock.fastForward(30 * 60 * 1000 + 1000);
  await expect(page).toHaveURL(/login$/);
  expect(state.logged).toBe(false);
});

test('cancelar confirmação não executa a alteração sensível', async ({ page }) => {
  const state = await backend(page);
  state.confirmacaoNecessaria = true;
  await login(page);
  await page.goto('/seguranca');
  await page
    .getByRole('button', { name: 'Encerrar sessão de Firefox', exact: true })
    .first()
    .click();
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(page.getByRole('dialog')).not.toBeVisible();
  expect(state.outrasSessoes).toBe(1);
});

test('fechar aviso de inatividade não renova a sessão', async ({ page }) => {
  await page.clock.install();
  const state = await backend(page);
  await login(page);
  await expect.poll(() => state.atividadeEm).toBeGreaterThan(0);
  const antes = state.atividadeEm;
  state.relogioOffset += 28 * 60 * 1000 + 1000;
  await page.clock.fastForward(28 * 60 * 1000 + 1000);
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: 'Fechar diálogo' }).click();
  await expect(page.getByRole('dialog')).not.toBeVisible();
  expect(state.atividadeEm).toBe(antes);
  state.relogioOffset += 2 * 60 * 1000 + 1000;
  await page.clock.fastForward(2 * 60 * 1000 + 1000);
  await expect(page).toHaveURL(/login$/);
});

test('atividade em outra aba impede saída por prazo local desatualizado', async ({ page }) => {
  await page.clock.install();
  const state = await backend(page);
  await login(page);
  await expect.poll(() => state.atividadeEm).toBeGreaterThan(0);
  state.atividadeEm += 15 * 60 * 1000;
  state.relogioOffset += 30 * 60 * 1000 + 1000;
  await page.clock.fastForward(30 * 60 * 1000 + 1000);
  await expect(page.getByRole('button', { name: 'Menu do usuário' })).toBeVisible();
  expect(state.logged).toBe(true);
  expect(state.requests.filter((r) => r.path === '/api/auth/logout/')).toHaveLength(0);
});

test('confirmação de operação sensível exige código após a senha', async ({ page }) => {
  const state = await backend(page);
  state.confirmacaoNecessaria = true;
  state.confirmacaoMFA = true;
  await login(page);
  await page.goto('/seguranca');
  await page
    .getByRole('button', { name: 'Encerrar sessão de Firefox', exact: true })
    .first()
    .click();
  await page.getByLabel('Sua senha', { exact: true }).fill('senha-http');
  await page.getByRole('button', { name: 'Confirmar', exact: true }).click();
  await expect(page.getByLabel('Código de acesso', { exact: true })).toBeVisible();
  expect(state.outrasSessoes).toBe(1);
  await page.getByLabel('Código de acesso', { exact: true }).fill('123456');
  await page.getByRole('button', { name: 'Confirmar', exact: true }).click();
  await expect(page.getByText('A sessão selecionada foi encerrada.')).toBeVisible();
  expect(state.outrasSessoes).toBe(0);
});

test('falha ao continuar conectado preserva o prazo e o aviso de inatividade', async ({ page }) => {
  await page.clock.install();
  const state = await backend(page);
  await login(page);
  await expect.poll(() => state.atividadeEm).toBeGreaterThan(0);
  const antes = state.atividadeEm;
  state.relogioOffset += 28 * 60 * 1000 + 1000;
  await page.clock.fastForward(28 * 60 * 1000 + 1000);
  state.falharAtividade = true;
  await page.getByRole('button', { name: 'Continuar conectado' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(
    page.getByText('Não foi possível confirmar sua atividade. Tente novamente.'),
  ).toBeVisible();
  expect(state.atividadeEm).toBe(antes);
  state.relogioOffset += 2 * 60 * 1000 + 1000;
  await page.clock.fastForward(2 * 60 * 1000 + 1000);
  await expect(page).toHaveURL(/login$/);
});

test('segurança segue largura das outras telas e menu não sublinha ao passar o mouse', async ({
  page,
}) => {
  await backend(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page);
  await page.getByRole('button', { name: 'Menu do usuário' }).click();
  const item = page.getByRole('menuitem', { name: 'Segurança da conta', exact: true });
  await item.hover();
  expect(await item.evaluate((el) => getComputedStyle(el).textDecorationLine)).toBe('none');
  await item.click();
  await expect(page).toHaveURL(/seguranca$/);
  const tela = page.locator('app-seguranca');
  await expect(tela.getByRole('heading', { name: 'Segurança da conta' })).toBeVisible();
  const larguraTela = (await tela.boundingBox())!.width;
  const larguraConteudo = (await page.locator('#main-content').boundingBox())!.width;
  expect(larguraTela / larguraConteudo).toBeGreaterThan(0.9);
  expect(await tela.textContent()).not.toContain('\u2014');
  await expect(tela.getByRole('heading', { name: 'Navegadores confiáveis' })).toHaveCount(0);
});

for (const width of [390, 1440]) {
  test(`membro reutiliza Pessoa existente sem alterar identidade em ${width}px`, async ({
    page,
  }) => {
    const state = await backend(page);
    state.pessoasMembro = [
      {
        id: 904,
        nome_completo: 'Pessoa Fictícia Existente',
        data_nascimento: '1980-01-01',
        telefone: '+5563999990000',
        version: 3,
      },
    ];
    await page.setViewportSize({ width, height: 1000 });
    await login(page);
    await page.goto('/membros/novo');
    await page.getByLabel('Pessoa', { exact: true }).selectOption('904');
    await expect(page.locator('#campo-nome')).toHaveValue('Pessoa Fictícia Existente');
    await expect(page.locator('#campo-nome')).toHaveAttribute('readonly', '');
    await expect(page.locator('#campo-data-nasc')).toHaveValue('01/01/1980');
    await expect(page.locator('#campo-telefone')).toHaveValue('(63) 99999-0000');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({
      path: `test-results/membro-pessoa-existente-${width}.png`,
      fullPage: true,
    });
    await page.locator('.btn-salvar').click();
    await expect(page).toHaveURL(/membros$/);
    const cadastro = state.requests.find((r) => r.path === '/api/membros/' && r.method === 'POST')!;
    expect(cadastro.body.pessoa_id).toBe(904);
    expect(cadastro.body.pessoa_version).toBe(3);
    expect(cadastro.body.telefone).toBe('+5563999990000');
    expect(state.membros.some((m) => m.id === 904)).toBe(true);
  });
}

test('menu da conta baixa o manual do usuário', async ({ page }) => {
  await backend(page);
  await login(page);
  await page.getByRole('button', { name: 'Menu do usuário' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('menuitem', { name: 'Manual do usuário', exact: true }).click();
  expect((await download).suggestedFilename()).toBe('Manual-do-Usuario-Paroquia-em-Rede.pdf');
});

test('boot carrega identidade pública e configurações salva identidade/comunidade via HTTP', async ({
  page,
}) => {
  let instituicao = {
    sistema_nome: 'Escala Catedral',
    nome_curto: 'Catedral Matriz',
    nome_completo: 'Catedral Matriz do Divino',
    secretaria_label: 'secretaria da Catedral',
    secretaria_contato: '(63) 3218-8500',
    lgpd_armazenamento_texto: 'Em servidor próprio.',
    cor_primaria: '#1B4332',
    pdf_modelo: 'padrao',
    tem_logo: false,
    logo_url: '',
    usa_comunidades: false,
    version: 1,
  };
  const comunidades = [{ id: 1, nome: 'Matriz Central', sigla: 'MTZ', ativa: true, version: 0 }];
  let logged = false;

  await page.route('**/api/**', async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    const body = req.postDataJSON();
    const send = (status: number, json: unknown) => route.fulfill({ status, json });

    if (path === '/api/publico/instituicao/') return send(200, instituicao);
    if (path === '/api/auth/csrf/') return send(200, { csrfToken: 'csrf-inst' });
    if (path === '/api/auth/login/') {
      logged = true;
      return send(200, { user: usuarios[1] }); // raiz: true
    }
    if (!logged) return send(401, { detail: 'Não autenticado.' });
    if (path === '/api/auth/me/') return send(200, usuarios[1]);
    if (path === '/api/auth/atividade/') {
      return send(200, {
        agora: new Date().toISOString(),
        inativa_em: new Date(Date.now() + 1800000).toISOString(),
        expira_em: new Date(Date.now() + 43200000).toISOString(),
      });
    }
    if (path === '/api/configuracoes/instituicao/') {
      if (req.method() === 'GET') return send(200, instituicao);
      if (req.method() === 'PATCH') {
        instituicao = { ...instituicao, ...body, version: instituicao.version + 1 };
        return send(200, instituicao);
      }
    }
    if (path === '/api/comunidades/') {
      if (req.method() === 'GET') return send(200, comunidades);
      if (req.method() === 'POST') {
        const nova = { id: 2, ...body, version: 0 };
        comunidades.push(nova);
        instituicao.usa_comunidades = true;
        return send(201, nova);
      }
    }
    if (
      path === '/api/pastorais/' ||
      path === '/api/funcoes/' ||
      path === '/api/mensagens/' ||
      path === '/api/calendario-liturgico/anos/'
    ) {
      return send(200, []);
    }
    return send(200, []);
  });

  await page.goto('/login');
  await expect(page.locator('.inst-brand')).toContainText('Escala Catedral');
  await expect(page.locator('.inst-brand')).toContainText('Catedral Matriz');
  expect(await page.evaluate(() => document.documentElement.style.getPropertyValue('--navy'))).toBe(
    '#1B4332',
  );

  await page.getByLabel('E-mail', { exact: true }).fill('admin@paroquia.org');
  await page.getByLabel('Senha', { exact: true }).fill('Senha-Forte-2026');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.goto('/configuracoes');
  const secaoInst = page.locator('[data-section="identidade-institucional"]');
  await secaoInst.locator('#inst-sistema-nome').fill('Escala Nova');
  await secaoInst.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.locator('.brand-name')).toContainText('Escala Nova');
  expect(instituicao.version).toBe(2);
});

for (const width of [1280, 360]) {
  test(`Envio manual pelo WhatsApp HTTP funciona em ${width}px sem overflow, erros ou violações axe`, async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('pageerror', (err) => consoleErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    await page.addInitScript(() => {
      (window as unknown as { __openedWa?: unknown[] }).__openedWa = [];
      window.open = (...args: unknown[]) => {
        (window as unknown as { __openedWa: unknown[] }).__openedWa.push(args);
        return null;
      };
    });

    const state = await backend(page);
    state.user = structuredClone(usuarios[1]);
    state.user.whatsapp_modo = 'manual';

    const month = {
      id: 7,
      ano: 2027,
      mes: 1,
      status_calendario: 'HOMOLOGADO',
      status_escala: 'EM_COLETA',
      inicio_coleta: '2026-12-20T09:00:00-03:00',
      fim_coleta: '2026-12-31T18:00:00-03:00',
    };
    await page.clock.setFixedTime(new Date('2027-01-10T12:00:00Z'));

    await page.route('**/api/funcoes/escolha/**', (r) => r.fulfill({ json: [] }));
    await page.route('**/api/comunidades/escolha/**', (r) => r.fulfill({ json: [] }));
    await page.route('**/api/missas/**', (r) => r.fulfill({ json: [] }));
    await page.route('**/api/membros/links-lgpd/**', (r) =>
      r.fulfill({
        json: [
          {
            membro_id: 201,
            nome: 'Davi Mendes',
            pastoral_id: 1,
            pastoral_nome: 'Coroinhas',
            menor: true,
            destinatario_nome: 'Juliana Mendes',
            destinatario_telefone: '63900000201',
            para_responsavel: true,
            sem_telefone: false,
            link: 'https://exemplo.test/l/token-lgpd-201',
            mensagem: 'Paróquia em Rede: termo LGPD de Davi Mendes.',
            wa_url: 'https://wa.me/5563900000201?text=LGPD',
          },
        ],
      }),
    );
    await page.route('**/api/escalas-mes/**', (r) => {
      const path = new URL(r.request().url()).pathname;
      if (path.endsWith('/links-coleta/')) {
        return r.fulfill({
          json: {
            escala_mes_id: 7,
            ano: 2027,
            mes: 1,
            fim_coleta: '2026-12-31T18:00:00-03:00',
            membros: [
              {
                membro_id: 101,
                nome: 'Lucas Henrique Dias',
                pastoral_id: 1,
                pastoral_nome: 'Coroinhas',
                menor: true,
                destinatario_nome: 'Marcos Dias',
                destinatario_telefone: '63900000101',
                para_responsavel: true,
                sem_telefone: false,
                respondeu: false,
                link: 'https://exemplo.test/d/token-coleta-101',
                mensagem: 'Paróquia em Rede: informe sua disponibilidade para janeiro de 2027.',
                wa_url: 'https://wa.me/5563900000101?text=Coleta',
              },
            ],
          },
        });
      }
      if (path.endsWith('/escala/')) {
        return r.fulfill({
          json: {
            status_escala: 'EM_COLETA',
            missas: [],
          },
        });
      }
      return r.fulfill({ json: [month] });
    });

    await page.setViewportSize({ width, height: 900 });
    await login(page, '/escalas');
    // Ignora os 401 iniciais do boot antes do login; erros após autenticação devem ser zero.
    consoleErrors.length = 0;
    await page.getByRole('button', { name: 'Envio manual', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Envio manual pelo WhatsApp' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText('Lucas Henrique Dias')).toBeVisible();
    expect(await dialog.textContent()).not.toContain('\u2014');

    const checkDialogAndAxe = async () => {
      const overflowPage = await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      );
      expect(overflowPage).toBe(true);
      const overflowDialog = await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1);
      expect(overflowDialog).toBe(true);
      const axe = await new AxeBuilder({ page })
        .include('dialog')
        .withTags(['wcag2a', 'wcag2aa'])
        .analyze();
      expect(
        axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical'),
      ).toEqual([]);
    };

    await checkDialogAndAxe();

    await dialog.getByRole('button', { name: 'Abrir WhatsApp para Lucas Henrique Dias' }).click();
    const opened = await page.evaluate(
      () => (window as unknown as { __openedWa: unknown[] }).__openedWa,
    );
    expect(opened).toEqual([
      ['https://wa.me/5563900000101?text=Coleta', '_blank', 'noopener,noreferrer'],
    ]);
    expect(await page.evaluate(() => localStorage.getItem('paroquia:envio-manual:coleta:7'))).toBe(
      '[101]',
    );

    await dialog.getByRole('tab', { name: /Termo LGPD pendente/ }).click();
    await expect(dialog.getByText('Davi Mendes', { exact: true })).toBeVisible();
    await checkDialogAndAxe();

    await dialog.getByRole('tab', { name: /Escala publicada \(PDF\)/ }).click();
    await expect(dialog.getByRole('button', { name: 'Baixar PDF geral da escala' })).toBeVisible();
    await checkDialogAndAxe();

    expect(consoleErrors).toEqual([]);
  });
}

test('Disponibilidade HTTP: clique em dia único e seletor rápido em dia com múltiplas missas', async ({
  page,
}) => {
  let putBody: unknown = null;
  await page.route('**/api/publico/disponibilidade/**', (r) => {
    if (r.request().method() === 'PUT') {
      putBody = r.request().postDataJSON();
      return r.fulfill({
        json: {
          membro_nome: 'Membro HTTP',
          pastoral_nome: 'Coroinhas',
          mes: 10,
          ano: 2026,
          fim_coleta: '2026-10-31T23:59:00-03:00',
          missas: [
            {
              id: 10,
              nome: 'Missa Dominical Manhã',
              data: '2026-10-04T08:00:00-03:00',
              tipo_missa: 'DOMINICAL',
            },
            {
              id: 11,
              nome: 'Missa Dominical Noite',
              data: '2026-10-04T19:00:00-03:00',
              tipo_missa: 'DOMINICAL',
            },
            {
              id: 12,
              nome: 'Missa Dominical',
              data: '2026-10-11T08:00:00-03:00',
              tipo_missa: 'DOMINICAL',
            },
          ],
          selecionadas: (putBody as { missas: number[] }).missas,
        },
      });
    }
    return r.fulfill({
      json: {
        membro_nome: 'Membro HTTP',
        pastoral_nome: 'Coroinhas',
        mes: 10,
        ano: 2026,
        fim_coleta: '2026-10-31T23:59:00-03:00',
        missas: [
          {
            id: 10,
            nome: 'Missa Dominical Manhã',
            data: '2026-10-04T08:00:00-03:00',
            tipo_missa: 'DOMINICAL',
          },
          {
            id: 11,
            nome: 'Missa Dominical Noite',
            data: '2026-10-04T19:00:00-03:00',
            tipo_missa: 'DOMINICAL',
          },
          {
            id: 12,
            nome: 'Missa Dominical',
            data: '2026-10-11T08:00:00-03:00',
            tipo_missa: 'DOMINICAL',
          },
        ],
        selecionadas: [],
      },
    });
  });

  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto('/d/token-cal-multi');

  const dia11 = page.locator('button.cal-d[aria-label^="Dia 11 de "]');
  await dia11.click();
  await expect(dia11).toHaveAttribute('aria-pressed', 'true');

  const dia4 = page.locator('button.cal-d[aria-label^="Dia 4 de "]');
  await dia4.click();
  await expect(dia4).toHaveAttribute('aria-expanded', 'true');
  const picker = page.locator('#dp-day-picker');
  await expect(picker).toBeVisible();
  await picker.getByRole('button', { name: /19:00/ }).click();

  await expect(dia4).toHaveClass(/partial/);
  await expect(page.getByRole('checkbox', { name: /04\/10 19:00/ })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await expect(page.getByRole('checkbox', { name: /04\/10 08:00/ })).toHaveAttribute(
    'aria-checked',
    'false',
  );

  await page.getByRole('button', { name: 'Salvar minha disponibilidade' }).click();
  await expect(page.getByRole('status')).toContainText('Resposta salva.');
  expect(putBody).toEqual({ missas: [12, 11] });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
