/**
 * Роли системы. `guest` — не запись в базе, а состояние «сессии нет».
 * Матрица прав и проверки появляются в change `add-roles-and-access`.
 */
export const ROLES = ['guest', 'student', 'admin', 'owner'] as const;

export type Role = (typeof ROLES)[number];

/** Роли, которые можно хранить у пользователя: `guest` — это отсутствие сессии. */
export const ASSIGNABLE_ROLES = ['student', 'admin', 'owner'] as const;

export type AssignableRole = (typeof ASSIGNABLE_ROLES)[number];

export function isRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value);
}

export function isAssignableRole(value: string): value is AssignableRole {
  return (ASSIGNABLE_ROLES as readonly string[]).includes(value);
}
