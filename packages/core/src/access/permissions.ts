import type { Role } from './roles.ts';

export type Permission = string;

/**
 * Запрещено по умолчанию: права не выдаются, пока действие не описано явно.
 * Матрица «роль → действия» и проверки появляются в `add-roles-and-access`.
 */
const GRANTED: Record<Role, ReadonlySet<Permission>> = {
  guest: new Set<Permission>(),
  student: new Set<Permission>(),
  admin: new Set<Permission>(),
  owner: new Set<Permission>(),
};

export function isAllowed(role: Role, permission: Permission): boolean {
  if (role === 'owner') return true;
  return GRANTED[role]?.has(permission) ?? false;
}
