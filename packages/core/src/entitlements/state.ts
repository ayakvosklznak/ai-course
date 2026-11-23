export interface EntitlementState {
  revokedAt: Date | null;
  validUntil: Date | null;
}

/**
 * Действует ли доступ на момент `now`.
 * Отозванный доступ не действует всегда; срочный — до указанной даты.
 */
export function isEntitlementActive(state: EntitlementState, now: Date = new Date()): boolean {
  if (state.revokedAt) return false;
  if (state.validUntil && state.validUntil.getTime() <= now.getTime()) return false;
  return true;
}

export function formatValidity(validUntil: Date | null): string {
  if (!validUntil) return 'бессрочно';
  return `до ${validUntil.toLocaleDateString('ru-RU')}`;
}
