#!/usr/bin/env bash
# Backup automatizado do PostgreSQL da instância VPS com compressão, criptografia opcional e envio off-site.
# Uso: ./deploy/scripts/backup-postgres.sh [caminho_do_env]

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEPLOY_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
ENV_FILE="${1:-${DEPLOY_DIR}/.env}"
COMPOSE_FILE="${DEPLOY_DIR}/docker-compose.vps.yml"

if [[ -f "${ENV_FILE}" ]]; then
  set -a
  # shellcheck disable=SC1090
  source "${ENV_FILE}"
  set +a
fi

DB_NAME="${DB_NAME:-paroquia}"
DB_USER="${DB_USER:-paroquia_app}"
PROJETO="${COMPOSE_PROJECT_NAME:-paroquia}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/paroquia}/${PROJETO}"
RETENCAO_DIAS="${BACKUP_RETENCAO_DIAS:-14}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"

mkdir -p "${BACKUP_DIR}"
chmod 700 "${BACKUP_DIR}"

ARQUIVO_BASE="${BACKUP_DIR}/${PROJETO}_${DB_NAME}_${TIMESTAMP}.dump.gz"

echo "[backup] Gerando dump de ${DB_NAME} (projeto ${PROJETO})..."
docker compose -f "${COMPOSE_FILE}" --env-file "${ENV_FILE}" exec -T postgres \
  pg_dump -U "${DB_USER}" -d "${DB_NAME}" -Fc --no-owner --no-privileges \
  | gzip -9 > "${ARQUIVO_BASE}"

ARQUIVO_FINAL="${ARQUIVO_BASE}"
if [[ -n "${BACKUP_ENCRYPTION_KEY:-}" ]]; then
  echo "[backup] Criptografando arquivo com AES-256-CBC (-pbkdf2)..."
  ARQUIVO_ENC="${ARQUIVO_BASE}.enc"
  openssl enc -aes-256-cbc -salt -pbkdf2 -pass env:BACKUP_ENCRYPTION_KEY \
    -in "${ARQUIVO_BASE}" -out "${ARQUIVO_ENC}"
  rm -f "${ARQUIVO_BASE}"
  ARQUIVO_FINAL="${ARQUIVO_ENC}"
fi

chmod 600 "${ARQUIVO_FINAL}"

if [[ -n "${BACKUP_RCLONE_REMOTE:-}" ]]; then
  echo "[backup] Enviando para rclone (${BACKUP_RCLONE_REMOTE})..."
  rclone copy "${ARQUIVO_FINAL}" "${BACKUP_RCLONE_REMOTE}"
fi

if [[ -n "${BACKUP_RSYNC_TARGET:-}" ]]; then
  echo "[backup] Enviando via rsync (${BACKUP_RSYNC_TARGET})..."
  rsync -az "${ARQUIVO_FINAL}" "${BACKUP_RSYNC_TARGET}/"
fi

echo "[backup] Aplicando retenção local de ${RETENCAO_DIAS} dia(s)..."
find "${BACKUP_DIR}" -maxdepth 1 -type f \( -name "*.dump.gz" -o -name "*.dump.gz.enc" \) -mtime +"${RETENCAO_DIAS}" -delete

echo "[backup] Concluído: $(basename "${ARQUIVO_FINAL}")"
