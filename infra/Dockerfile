# syntax=docker/dockerfile:1

# --- зависимости -----------------------------------------------------------------
FROM node:22-alpine AS deps
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/package.json
COPY packages/core/package.json packages/core/package.json
COPY packages/db/package.json packages/db/package.json
RUN npm ci

# --- сборка приложения ------------------------------------------------------------
FROM deps AS builder
WORKDIR /app
COPY . .
# Схема нужна только для генерации клиента; к базе на этом шаге не подключаемся.
ENV DATABASE_URL="postgresql://build:build@127.0.0.1:5432/build?schema=public"
RUN cd packages/db && npx prisma generate
RUN npm run build

# --- миграции ---------------------------------------------------------------------
FROM deps AS migrator
WORKDIR /app
COPY packages/db ./packages/db
WORKDIR /app/packages/db
CMD ["npx", "prisma", "migrate", "deploy"]

# --- рабочее окружение ------------------------------------------------------------
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
RUN addgroup -g 1001 -S nodejs && adduser -S nextjs -u 1001
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/public ./apps/web/public
# Контент читается с диска во время запроса (поиск, /me, динамические страницы),
# поэтому каталог нужен в образе: в standalone-сборку markdown не попадает.
COPY --from=builder --chown=nextjs:nodejs /app/content ./content
USER nextjs
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
