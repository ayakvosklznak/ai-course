# Восстановление из копии

Бэкап, который ни разу не восстанавливали, бэкапом не считается. Проверка — раз в месяц.

## Восстановление на рабочем сервере

```bash
cd /opt/ai-course/infra
rclone copy BACKUP_BUCKET:aicourse-YYYYMMDDTHHMMSSZ.sql.gz ./restore/
rclone copy BACKUP_BUCKET:aicourse-YYYYMMDDTHHMMSSZ.sql.gz.sha256 ./restore/
bash restore.sh ./restore/aicourse-YYYYMMDDTHHMMSSZ.sql.gz
```

`restore.sh` проверит контрольную сумму, пересоздаст базу, загрузит дамп, применит недостающие миграции. Перед перезаписью он спросит подтверждение.

После восстановления: `curl https://DOMAIN/healthz` → `{"status":"ok","db":"up"}`.

## Ежемесячная проверка без риска для продакшена

1. Поднять отдельный сервер или локальное окружение.
2. Скопировать туда `infra/` и `.env` с другим `POSTGRES_DB`.
3. Запустить `docker compose up -d db` и применить дамп:

```bash
gunzip -c aicourse-*.sql.gz | docker compose exec -T db psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"
```

4. Проверить, что таблицы на месте: `docker compose exec -T db psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "\dt"`.
5. Записать результат в журнал проверок ниже.

## Журнал проверок

| Дата | Копия | Результат | Кто проверял |
|---|---|---|---|
| | | | |

Непригодная копия — инцидент: разобраться в причине до следующего месяца.

## Что делать при потере сервера

1. Новый сервер по [server-setup.md](server-setup.md), шаги 1–5.
2. `git clone` репозитория, восстановить `infra/.env` из менеджера паролей.
3. Запустить `docker compose up -d db` (без `web`).
4. Восстановить последнюю копию по инструкции выше.
5. `bash deploy.sh`.

Цель — не более часа и потери данных не более суток.
