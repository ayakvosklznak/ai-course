#!/usr/bin/env bash
# Ежедневный бэкап базы: дамп, контрольная сумма, выгрузка в S3-совместимое хранилище.
# Запускается системным таймером (см. backup-timer.service / backup-timer.timer).
set -euo pipefail
cd "$(dirname "$0")"

# Переменные читаются из infra/.env, чтобы таймер работал без интерактивной оболочки.
set -a
# shellcheck disable=SC1091
source .env
set +a

: "${POSTGRES_USER:?POSTGRES_USER не задан}"
: "${POSTGRES_DB:?POSTGRES_DB не задан}"
: "${BACKUP_BUCKET:?BACKUP_BUCKET не задан}"

STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

DUMP="$WORK/aicourse-$STAMP.sql.gz"

echo "[$(date -u +%FT%TZ)] Дамп базы $POSTGRES_DB"
docker compose exec -T db pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" | gzip -9 > "$DUMP"
sha256sum "$DUMP" > "$DUMP.sha256"

echo "[$(date -u +%FT%TZ)] Выгрузка в $BACKUP_BUCKET"
if ! rclone copy "$DUMP" "$BACKUP_BUCKET"; then
  echo "[$(date -u +%FT%TZ)] ОШИБКА: не удалось выгрузить дамп" >&2
  exit 1
fi
if ! rclone copy "$DUMP.sha256" "$BACKUP_BUCKET"; then
  echo "[$(date -u +%FT%TZ)] ОШИБКА: не удалось выгрузить контрольную сумму" >&2
  exit 1
fi

echo "[$(date -u +%FT%TZ)] Готово: $(basename "$DUMP")"
