import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contentAccess, isFreeChapter } from '../lib/access.ts';

test('без входа открыт только быстрый старт и бесплатные шаблоны', () => {
  for (const slug of ['quick-start', 'readiness', 'git-primer', 'setup-guide']) {
    assert.equal(
      isFreeChapter('course-unified', 'part-0', slug),
      true,
      `${slug} должен быть бесплатным`,
    );
  }

  assert.equal(isFreeChapter('course-unified', 'templates', 'AGENTS.template'), true);
  assert.equal(isFreeChapter('course-unified', 'templates', 'requirements'), true);
  assert.equal(isFreeChapter('course-unified', 'templates', 'review-checklist'), true);

  assert.equal(isFreeChapter('course-unified', 'templates', 'adr'), false);
  assert.equal(isFreeChapter('course-unified', 'part-1', 'chapter-01'), false);
  assert.equal(isFreeChapter('course-unified', 'part-5', 'track-developer'), false);
  assert.equal(isFreeChapter('course-unified', 'assessments', 'capstone-rubric'), false);
});

test('курс системной аналитики закрыт целиком для гостя', () => {
  assert.equal(isFreeChapter('course-sa', 'part-1', 'chapter-01'), false);
  assert.equal(isFreeChapter('course-sa', 'templates', 'requirements'), false);
  assert.equal(contentAccess(null, false, false), 'login');
});

test('главы, на которые ссылается быстрый старт, закрыты для гостя', () => {
  for (const slug of ['chapter-02', 'chapter-03']) {
    const free = isFreeChapter('course-unified', 'part-1', slug);
    assert.equal(free, false);
    assert.equal(contentAccess(null, free, false), 'login');
  }
});

test('гость уходит на вход, а бесплатный материал читает сразу', () => {
  assert.equal(contentAccess(null, false, false), 'login');
  assert.equal(contentAccess(null, true, false), 'allow');
});

test('ученик без доступа получает отказ, с доступом — читает', () => {
  assert.equal(contentAccess({ role: 'STUDENT' }, false, false), 'deny');
  assert.equal(contentAccess({ role: 'STUDENT' }, false, true), 'allow');
  assert.equal(contentAccess({ role: 'STUDENT' }, true, false), 'allow');
});

test('администратор и владелец читают платные главы без выдачи доступа', () => {
  assert.equal(contentAccess({ role: 'ADMIN' }, false, false), 'allow');
  assert.equal(contentAccess({ role: 'OWNER' }, false, false), 'allow');
});
