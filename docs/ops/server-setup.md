# Новый сервер

Что нужно: VPS с Ubuntu LTS (2 vCPU, 4 ГБ), домен, доступ по SSH-ключу, бакет S3 для копий.

4 ГБ — потому что образ собирается на самом сервере (`deploy.sh` → `next build`). На 2 ГБ работать можно, но нужны swap и сборка вне сервера; расчёт стоимости и ёмкости — в [costs.md](costs.md).

## 1. Пользователь и доступ

```bash
adduser deploy
usermod -aG sudo deploy
# с локальной машины:
ssh-copy-id deploy@SERVER_IP
```

Вход по паролю для root отключается в `/etc/ssh/sshd_config` (`PasswordAuthentication no`), затем `systemctl reload ssh`.

## 2. Базовая защита

```bash
apt update && apt upgrade -y
apt install -y ufw fail2ban
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw enable
```

## 3. Docker

```bash
curl -fsSL https://get.docker.com | sh
usermod -aG docker deploy
```

Перелогиниться, чтобы группа применилась.

## 4. Код и конфигурация

```bash
sudo mkdir -p /opt/ai-course && sudo chown deploy:deploy /opt/ai-course
git clone <адрес репозитория> /opt/ai-course
cd /opt/ai-course/infra
cp ../.env.example .env
# заполнить POSTGRES_PASSWORD (случайный), DOMAIN, SUPPORT_CONTACT,
# BACKUP_BUCKET и RCLONE_CONFIG
chmod 600 .env
```

`DATABASE_URL` в `.env` заполнять не нужно: compose собирает его сам из `POSTGRES_*` и хоста `db`.

## 5. Домен и DNS

Домен покупается у регистратора (например, Reg.ru, Namecheap, Cloudflare Registrar). После покупки в панели DNS создаётся запись:

| Тип | Имя | Значение |
|---|---|---|
| `A` | `@` (или поддомен, например `course`) | IPv4 сервера |
| `AAAA` | `@` | IPv6 сервера, если он есть; иначе не создавать |

Проверить, что DNS уже разошёлся (обычно 5–30 минут, иногда до нескольких часов):

```bash
dig +short DOMAIN
```

Домен должен вернуть IP сервера до первого запуска: Caddy выпускает сертификат Let's Encrypt через HTTP-проверку, и порты 80/443 должны быть открыты.

Если DNS ведётся в Cloudflare, на время первого запуска выключите прокси (серое облако). С включённым прокси нужен режим SSL «Full (strict)», иначе получится цикл редиректов.

## 6. Первый запуск

```bash
cd /opt/ai-course/infra
bash deploy.sh
```

`deploy.sh` соберёт образ, применит миграции, поднимет сервисы и проверит `/healthz`. Caddy сам получит сертификат.

Контент курса (`content/`) попадает в образ при сборке, поэтому после правок материалов нужен обычный деплой, а не правка файлов на сервере.

Создайте владельца — без него некому выдавать доступы:

```bash
cd /opt/ai-course/infra
docker compose --profile tools run --rm admin create-owner --login owner
```

Команда напечатает временный пароль; при первом входе сайт попросит его сменить. Остальные команды — в [auth.md](auth.md).

## 7. Бэкапы

```bash
# rclone настраивается один раз, конфигурация кладётся в /opt/ai-course/infra/rclone.conf
curl https://rclone.org/install.sh | sudo bash

# проверка вручную
bash backup.sh

# ежедневный запуск
sudo cp backup-timer.service backup-timer.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now backup-timer.timer
systemctl list-timers | grep backup
```

## 8. Проверка

| Что | Как |
|---|---|
| сайт открывается по HTTPS | `curl -I https://DOMAIN` → `200` |
| HTTP перенаправляется | `curl -I http://DOMAIN` → `301` |
| здоровье приложения | `curl https://DOMAIN/healthz` → `{"status":"ok","db":"up"}` |
| бэкап создан | `bash backup.sh`, затем файл в бакете |
| бэкап восстановим | [restore.md](restore.md) в отдельном окружении |
