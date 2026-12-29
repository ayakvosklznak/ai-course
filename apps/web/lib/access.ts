/**
 * Что открыто без действующего доступа в основном курсе: бесплатный быстрый старт
 * (часть 0) и три шаблона из бесплатного набора. Остальные курсы закрыты целиком.
 */
const FREE_COURSE = 'course-unified';

const FREE_PARTS = new Set(['part-0']);

const FREE_CHAPTERS = new Set([
  'templates/AGENTS.template',
  'templates/requirements',
  'templates/review-checklist',
]);

export function isFreeChapter(courseDir: string, partDir: string, slug: string): boolean {
  if (courseDir !== FREE_COURSE) return false;
  return FREE_PARTS.has(partDir) || FREE_CHAPTERS.has(`${partDir}/${slug}`);
}

export type AccessUser = {
  role: 'STUDENT' | 'ADMIN' | 'OWNER';
};

export type ContentAccess = 'allow' | 'login' | 'deny';

/**
 * Решение по материалу: гость уходит на вход, ученик без доступа получает отказ,
 * администратор и владелец читают без отдельной выдачи доступа.
 */
export function contentAccess(
  user: AccessUser | null,
  isFree: boolean,
  hasEntitlement: boolean,
): ContentAccess {
  if (isFree) return 'allow';
  if (!user) return 'login';
  if (user.role === 'ADMIN' || user.role === 'OWNER') return 'allow';
  return hasEntitlement ? 'allow' : 'deny';
}
