import { spawnSync } from 'node:child_process';
// podman-compose 1.0 pode recriar serviços mesmo com --no-recreate.
// Se ambos já estão ativos, preserve os processos e o volume do desenvolvedor.
const existing = spawnSync(
  'podman',
  ['inspect', '--format', '{{.State.Running}}', 'paroquia-db', 'backend_redis_1'],
  { encoding: 'utf8' },
);
if (
  existing.status !== 0 ||
  existing.stdout
    .trim()
    .split(/\s+/)
    .some((s) => s !== 'true')
) {
  const up = spawnSync(
    'podman',
    ['compose', '-f', '../backend/docker-compose.yml', 'up', '-d', 'db', 'redis'],
    { stdio: 'inherit' },
  );
  if (up.status !== 0) process.exit(up.status ?? 1);
}
