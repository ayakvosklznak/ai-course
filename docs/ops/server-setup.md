# Новый сервер

Что нужно: VPS с Ubuntu LTS (2 vCPU, 4 ГБ), домен, доступ по SSH-ключу, бакет S3 для копий.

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
# заполнить DATABASE_URL, POSTGRES_*, DOMAIN, BACKUP_BUCKET
chmod 600 .env
```

## 5. DNS

A-запись домена на IP сервера. Проверить: `dig +short DOMAIN` возвращает этот IP.

## 6. Первый запуск

```bash
cd /opt/ai-course/infra
bash deploy.sh
```

`deploy.sh` соберёт образ, применит миграции, поднимет сервисы и проверит `/healthz`. Caddy сам получит сертификат.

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
