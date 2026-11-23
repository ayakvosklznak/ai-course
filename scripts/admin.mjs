#!/usr/bin/env node
/**
 * Административные операции без интерфейса. Запуск на сервере или локально:
 *
 *   npm run admin -- create-owner --login owner [--password ...]
 *   npm run admin -- reset-password --login student
 *   npm run admin -- change-login --from ivan_pp --to ivan
 *   npm run admin -- list-users
 */
import fs from 'node:fs';
import path from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@ai-course/db/generated/prisma/client';
import {
  createTemporaryPassword,
  hashPassword,
  isValidLogin,
  LOGIN_MESSAGE,
  normalizeLogin,
} from '../packages/core/src/auth/index.ts';
import { isEntitlementActive } from '../packages/core/src/entitlements/index.ts';

function loadEnv() {
  const candidates = [
    path.join(import.meta.dirname, '..', '.env'),
    path.join(import.meta.dirname, '..', 'infra', '.env'),
  ];

  for (const file of candidates) {
    if (!fs.existsSync(file)) continue;
    for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
      const match = line.match(/^([A-Z_][A-Z0-9_]*)\s*=\s*(.*)$/);
      if (!match) continue;
      const value = match[2].trim().replace(/^"(.*)"$/, '$1');
      if (!process.env[match[1]]) process.env[match[1]] = value;
    }
    return file;
  }

  return null;
}

function parseArgs(argv) {
  const [command, ...rest] = argv;
  const options = {};

  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i];
    if (!arg.startsWith('--')) continue;
    const key = arg.slice(2);
    const value = rest[i + 1] && !rest[i + 1].startsWith('--') ? rest[++i] : 'true';
    options[key] = value;
  }

  return { command, options };
}

function fail(message) {
  console.error(`Ошибка: ${message}`);
  process.exit(1);
}

function requireLogin(value, flag) {
  if (!value) fail(`укажите ${flag}`);
  const login = normalizeLogin(value);
  if (!isValidLogin(login)) fail(LOGIN_MESSAGE);
  return login;
}

async function main() {
  const envFile = loadEnv();
  if (!process.env.DATABASE_URL) {
    fail(`DATABASE_URL не задан${envFile ? ` (файл ${envFile} прочитан)` : ''}`);
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  });
  const { command, options } = parseArgs(process.argv.slice(2));

  try {
    switch (command) {
      case 'create-owner': {
        const login = requireLogin(options.login, '--login');
        const existing = await prisma.user.findUnique({ where: { login } });

        if (existing && !options.force) {
          console.log(`Пользователь ${login} уже существует (роль ${existing.role}). Ничего не меняем.`);
          return;
        }

        const password = options.password ?? createTemporaryPassword();
        const passwordHash = await hashPassword(password);

        const user = existing
          ? await prisma.user.update({
              where: { id: existing.id },
              data: { passwordHash, role: 'OWNER', mustChangePassword: !options.password },
            })
          : await prisma.user.create({
              data: { login, passwordHash, role: 'OWNER', mustChangePassword: !options.password },
            });

        await prisma.auditLog.create({
          data: { actorId: user.id, subjectId: user.id, action: 'user.owner_created' },
        });

        console.log(`Владелец ${login} готов.`);
        if (!options.password) {
          console.log(`Временный пароль: ${password}`);
          console.log('При первом входе потребуется задать свой пароль.');
        }
        return;
      }

      case 'reset-password': {
        const login = requireLogin(options.login, '--login');
        const user = await prisma.user.findUnique({ where: { login } });
        if (!user) fail(`пользователь ${login} не найден`);

        const password = options.password ?? createTemporaryPassword();
        const passwordHash = await hashPassword(password);

        await prisma.user.update({
          where: { id: user.id },
          data: { passwordHash, mustChangePassword: !options.password },
        });
        await prisma.session.updateMany({
          where: { userId: user.id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
        await prisma.auditLog.create({
          data: { subjectId: user.id, action: 'user.password_reset' },
        });

        console.log(`Пароль для ${login} сброшен, все сессии завершены.`);
        if (!options.password) {
          console.log(`Временный пароль: ${password}`);
          console.log('Передайте его ученику: при входе он обязан задать свой пароль.');
        }
        return;
      }

      case 'change-login': {
        const from = requireLogin(options.from, '--from');
        const to = requireLogin(options.to, '--to');
        const user = await prisma.user.findUnique({ where: { login: from } });
        if (!user) fail(`пользователь ${from} не найден`);
        if (await prisma.user.findUnique({ where: { login: to } })) fail(`логин ${to} уже занят`);

        await prisma.user.update({ where: { id: user.id }, data: { login: to } });
        await prisma.auditLog.create({
          data: {
            subjectId: user.id,
            action: 'user.login_changed',
            details: { from, to },
          },
        });

        console.log(`Логин изменён: ${from} → ${to}`);
        return;
      }

      case 'grant': {
        const logins = options.file
          ? fs
              .readFileSync(options.file, 'utf8')
              .split(/\r?\n/)
              .map((line) => line.trim())
              .filter(Boolean)
          : [requireLogin(options.login, '--login или --file')];

        const productSlug = options.product ?? 'course-unified';
        const validUntil = options.until ? new Date(`${options.until}T23:59:59`) : null;
        if (options.until && Number.isNaN(validUntil?.getTime())) fail('дата в --until неверна');

        for (const raw of logins) {
          const login = normalizeLogin(raw);
          if (!isValidLogin(login)) {
            console.error(`пропущен ${raw}: ${LOGIN_MESSAGE}`);
            continue;
          }

          const user =
            (await prisma.user.findUnique({ where: { login } })) ??
            (await prisma.user.create({ data: { login } }));

          const active = await prisma.entitlement.findFirst({
            where: { userId: user.id, productSlug, revokedAt: null },
          });

          if (active) {
            await prisma.entitlement.update({
              where: { id: active.id },
              data: { validUntil },
            });
            await prisma.auditLog.create({
              data: {
                subjectId: user.id,
                action: 'entitlement.extended',
                details: { productSlug, validUntil: validUntil?.toISOString() ?? null, channel: 'cli' },
              },
            });
            console.log(`${login}: срок обновлён (${productSlug})`);
          } else {
            await prisma.entitlement.create({
              data: { userId: user.id, productSlug, validUntil, source: 'manual' },
            });
            await prisma.auditLog.create({
              data: {
                subjectId: user.id,
                action: 'entitlement.granted',
                details: { productSlug, validUntil: validUntil?.toISOString() ?? null, channel: 'cli' },
              },
            });
            console.log(`${login}: доступ выдан (${productSlug})`);
          }
        }
        return;
      }

      case 'revoke': {
        const login = requireLogin(options.login, '--login');
        const productSlug = options.product ?? 'course-unified';
        const reason = options.reason ?? 'без причины';

        const user = await prisma.user.findUnique({ where: { login } });
        if (!user) fail(`пользователь ${login} не найден`);

        const active = await prisma.entitlement.findFirst({
          where: { userId: user.id, productSlug, revokedAt: null },
        });
        if (!active) fail(`у ${login} нет действующего доступа к ${productSlug}`);

        await prisma.entitlement.update({
          where: { id: active.id },
          data: { revokedAt: new Date(), revokeReason: reason },
        });
        await prisma.auditLog.create({
          data: {
            subjectId: user.id,
            action: 'entitlement.revoked',
            details: { productSlug, reason, channel: 'cli' },
          },
        });

        console.log(`Доступ ${login} к ${productSlug} отозван: ${reason}`);
        return;
      }

      case 'list-access': {
        const login = requireLogin(options.login, '--login');
        const user = await prisma.user.findUnique({
          where: { login },
          include: { entitlements: { orderBy: { grantedAt: 'desc' } } },
        });
        if (!user) fail(`пользователь ${login} не найден`);

        if (user.entitlements.length === 0) {
          console.log(`${login}: доступов нет`);
          return;
        }

        for (const item of user.entitlements) {
          const state = isEntitlementActive(item) ? 'действует' : item.revokedAt ? 'отозван' : 'истёк';
          const until = item.validUntil ? `до ${item.validUntil.toISOString().slice(0, 10)}` : 'бессрочно';
          console.log(`${item.productSlug.padEnd(18)} ${until.padEnd(24)} ${state}`);
        }
        return;
      }

      case 'clear-throttle': {
        const { count } = await prisma.throttleCounter.deleteMany({});
        console.log(`Счётчики попыток очищены: ${count}`);
        return;
      }

      case 'list-users': {        const users = await prisma.user.findMany({
          orderBy: { createdAt: 'desc' },
          select: { login: true, role: true, contact: true, createdAt: true, passwordHash: true },
        });

        if (users.length === 0) {
          console.log('Пользователей нет');
          return;
        }

        for (const user of users) {
          const state = user.passwordHash ? 'активен' : 'без пароля';
          console.log(
            `${user.login.padEnd(24)} ${user.role.padEnd(7)} ${state.padEnd(11)} ${
              user.contact ?? ''
            }`,
          );
        }
        return;
      }

      default:
        console.log(
          [
            'Команды:',
            '  create-owner --login <логин> [--password <пароль>] [--force]',
            '  reset-password --login <логин> [--password <пароль>]',
            '  change-login --from <старый> --to <новый>',
            '  grant --login <логин> [--product course-unified] [--until 2027-01-01] [--file logins.txt]',
            '  revoke --login <логин> [--product course-unified] [--reason "возврат"]',
            '  list-access --login <логин>',
            '  clear-throttle',
            '  list-users',
          ].join('\n'),
        );
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
