import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
mkdirSync('test-results/real', { recursive: true });
writeFileSync(
  'test-results/real/proxy.json',
  JSON.stringify({
    '/api': {
      target: `http://127.0.0.1:${process.env.E2E_API_PORT ?? 8000}`,
      secure: false,
      changeOrigin: true,
    },
  }),
);
const child = spawn(
  'node',
  [
    'node_modules/@angular/cli/bin/ng.js',
    'serve',
    '--configuration',
    'development',
    '--host',
    '127.0.0.1',
    '--port',
    process.env.E2E_FRONT_PORT ?? '4202',
    '--proxy-config',
    'test-results/real/proxy.json',
  ],
  { stdio: 'inherit' },
);
child.once('exit', (code) => {
  process.exitCode = code ?? 1;
});
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => child.kill(signal));
