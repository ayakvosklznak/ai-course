#!/usr/bin/env bash
# Деплой на сервер: подтянуть код, собрать образ, применить миграции, перезапустить.
# Запускать на сервере из каталога infra/.
set -euo pipefail
cd "$(dirname "$0")"

echo "==> Забираем код"
git -C .. pull --ff-only

echo "==> Собираем образ приложения"
docker compose build web

echo "==> Собираем образ миграций"
docker compose --profile tools build migrate

echo "==> Применяем миграции"
docker compose --profile tools run --rm migrate

echo "==> Перезапускаем приложение и прокси"
docker compose up -d --remove-orphans web caddy

echo "==> Проверяем /healthz"
for _ in $(seq 1 30); do
  if docker compose exec -T web wget -qO- http://127.0.0.1:3000/healthz >/dev/null 2>&1; then
    echo "OK: сайт отвечает"
    exit 0
  fi
  sleep 2
done

echo "ОШИБКА: /healthz не ответил за минуту. Смотрите: docker compose logs --tail=100 web" >&2
exit 1
