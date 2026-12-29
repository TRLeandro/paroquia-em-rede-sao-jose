import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const API_URL_PADRAO = 'https://api.paroquiaemrede.com.br/api';

const CAMINHO_RELATIVO_VALIDO = /^\/(?!\/)[^\s?#]+$/;

export function normalizarApiUrl(valor) {
  if (valor === undefined || valor === null) {
    return API_URL_PADRAO;
  }

  const texto = String(valor).trim();
  if (!texto) {
    return API_URL_PADRAO;
  }

  const limpo = texto.replace(/\/+$/, '');

  if (texto.startsWith('/')) {
    if (!limpo || !CAMINHO_RELATIVO_VALIDO.test(limpo)) {
      throw new Error(
        `API_URL inválida ("${texto}"). Use uma URL https://... ou um caminho relativo como /api.`,
      );
    }
    return limpo;
  }

  let url;
  try {
    url = new URL(limpo);
  } catch {
    throw new Error(
      `API_URL inválida ("${texto}"). Use uma URL https://... ou um caminho relativo como /api.`,
    );
  }

  if (url.protocol !== 'https:') {
    throw new Error(
      `API_URL deve usar https:// em produção (recebido "${texto}"). Para same-origin, use um caminho relativo como /api.`,
    );
  }

  if (url.username || url.password || url.search || url.hash) {
    throw new Error(
      `API_URL não deve conter credenciais, query string ou fragmento (recebido "${texto}").`,
    );
  }

  return limpo;
}

const scriptAtual = fileURLToPath(import.meta.url);
if (path.resolve(process.argv[1] ?? '') === scriptAtual) {
  let apiUrl;
  try {
    apiUrl = normalizarApiUrl(process.env.API_URL);
  } catch (erro) {
    console.error(erro instanceof Error ? erro.message : String(erro));
    process.exit(1);
  }

  const frontendDir = path.resolve(path.dirname(scriptAtual), '..');
  const ngBin = path.resolve(frontendDir, 'node_modules/@angular/cli/bin/ng.js');
  const args = [
    ngBin,
    'build',
    '--configuration',
    'production,cloudflare',
    '--define',
    `__CLOUDFLARE_API_URL__=${JSON.stringify(apiUrl)}`,
    ...process.argv.slice(2),
  ];

  const resultado = spawnSync(process.execPath, args, {
    cwd: frontendDir,
    stdio: 'inherit',
  });

  if (resultado.error) {
    console.error(`Falha ao executar o Angular CLI: ${resultado.error.message}`);
    process.exit(1);
  }

  process.exit(resultado.status ?? 1);
}
