import { spawn } from 'node:child_process';
import { mkdirSync, createWriteStream } from 'node:fs';
import net from 'node:net';
const port = Number(process.env.E2E_API_PORT ?? 8000);
// Falha antes de recriar o banco se a porta estiver ocupada; nunca reutiliza Django externo.
const probe = net.createServer();
await new Promise((resolve, reject) => {
  probe.once('error', reject);
  probe.listen(port, '127.0.0.1', resolve);
});
await new Promise((resolve) => probe.close(resolve));
mkdirSync('test-results/real', { recursive: true });
const log = createWriteStream('test-results/real/backend.log');
const python = process.env.E2E_PYTHON ?? (process.platform === 'win32' ? '../backend/.venv/Scripts/python.exe' : '../backend/.venv/bin/python');
const child = spawn(python, ['-u', 'e2e/real/backend.py'], {
  env: { ...process.env, PYTHONUNBUFFERED: '1', PYTHONIOENCODING: 'utf-8' },
});
child.stdout.on('data', (data) => log.write(data));
child.stderr.on('data', (data) => log.write(data));
child.once('exit', (code) => {
  log.end();
  process.exitCode = code ?? 1;
});
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => child.kill(signal));
