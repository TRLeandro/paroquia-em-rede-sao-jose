// Servidor local exclusivo dos testes; não é infraestrutura de deploy.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
const root = resolve('dist/frontend/browser');
const httpPort = Number(process.env['PLAYWRIGHT_HTTP_PORT'] ?? 4201);
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
  '.jpg': 'image/jpeg',
  '.pdf': 'application/pdf',
};
createServer(async (request, response) => {
  const url = new URL(request.url, `http://127.0.0.1:${httpPort}`);
  if (url.pathname.startsWith('/api/')) {
    response.writeHead(503, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify({ detail: 'API indisponível neste servidor de testes.' }));
    return;
  }
  try {
    const path = resolve(root, '.' + decodeURIComponent(url.pathname));
    if (path !== root && !path.startsWith(root + sep)) {
      response.writeHead(403);
      response.end();
      return;
    }
    let body;
    let extension = extname(path);
    try {
      body = await readFile(path);
    } catch {
      body = await readFile(resolve(root, 'index.html'));
      extension = '.html';
    }
    response.writeHead(200, { 'Content-Type': types[extension] ?? 'application/octet-stream' });
    response.end(body);
  } catch {
    response.writeHead(500);
    response.end('Falha no servidor de testes. Execute npm run build.');
  }
}).listen(httpPort, '127.0.0.1');
