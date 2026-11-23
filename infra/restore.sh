#!/usr/bin/env bash
# Восстановление базы из копии, выгруженной backup.sh.
# Использование: ./restore.sh /path/to/aicourse-YYYYMMDDTHHMMSSZ.sql.gz
set -euo pipefail
cd "$(dirname "$0")"

if [ $# -ne 1 ]; then
  echo "Использование: $0 <файл дампа .sql.gz>" >&2
  exit 1
fi

DUMP="$1"
SUMS="$DUMP.sha256"

if [ ! -f "$DUMP" ]; then
  echo "Файл не найден: $DUMP" >&2
  exit 1
fi

if [ -f "$SUMS" ]; then
  echo "==> Проверяем контрольную сумму"
  (cd "$(dirname "$DUMP")" && sha256sum -c "$(basename "$SUMS")")
else
  echo "ВНИМАНИЕ: контрольная сумма не найдена, проверка пропущена" >&2
fi

set -a
# shellcheck disable=SC1091
source .env
set +a

: "${POSTGRES_USER:?POSTGRES_USER не задан}"
: "${POSTGRES_DB:?POSTGRES_DB не задан}"

read -r -p "Восстановить $POSTGRES_DB из $(basename "$DUMP")? Текущие данные будут перезаписаны. [y/N] " answer
case "$answer" in
  [yY]*) ;;
  *) echo "Отменено"; exit 1 ;;
esac

echo "==> Пересоздаём базу"
docker compose exec -T db psql -U "$POSTGRES_USER" -d postgres -v ON_ERROR_STOP=1 \
  -c "DROP DATABASE IF EXISTS \"$POSTGRES_DB\";" \
  -c "CREATE DATABASE \"$POSTGRES_DB\";"

echo "==> Загружаем дамп"
gunzip -c "$DUMP" | docker compose exec -T db psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1

echo "==> Применяем миграции на случай более новой схемы"
docker compose --profile tools run --rm migrate

echo "Готово. Проверьте сайт и /healthz."
