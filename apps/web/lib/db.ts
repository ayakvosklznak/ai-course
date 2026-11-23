import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@ai-course/db/generated/prisma/client';

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error('DATABASE_URL не задан: приложение не знает, к какой базе подключаться');
  }

  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

/**
 * Клиент создаётся при первом обращении, а не при импорте: сборка и страницы,
 * которым база не нужна, не должны падать без DATABASE_URL.
 */
export function getPrisma(): PrismaClient {
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = createClient();
  }
  return globalForPrisma.prisma;
}
