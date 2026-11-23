import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getAllChapters, getCourses, parseFrontMatter, VISIBLE_COURSES } from '../lib/content.ts';

test('front-matter разбирается вместе с кавычками', () => {
  const { data, body } = parseFrontMatter('---\ntitle: "Глава 1"\norder: 2\n---\n\nТекст');

  assert.equal(data.title, 'Глава 1');
  assert.equal(data.order, '2');
  assert.equal(body.trim(), 'Текст');
});

test('показываются только продукты из конфигурации видимых', () => {
  const courses = getCourses();

  assert.ok(courses.length > 0, 'нет ни одного курса в конфигурации видимых');
  assert.deepEqual(
    courses.map((course) => course.dir).sort(),
    [...VISIBLE_COURSES].sort(),
  );
});

test('у каждого материала есть заголовок и адрес внутри курса', () => {
  const chapters = getAllChapters();

  assert.ok(chapters.length > 0, 'курс не содержит материалов');
  for (const chapter of chapters) {
    assert.ok(chapter.title.length > 0, `пустой заголовок у ${chapter.filePath}`);
    assert.match(chapter.href, /^\/course\/[^/]+\/[^/]+$/);
  }
});

test('материалы внутри части идут по возрастанию порядка', () => {
  for (const course of getCourses()) {
    for (const part of course.parts) {
      const orders = part.chapters.map((chapter) => chapter.order);
      const sorted = [...orders].sort((a, b) => a - b);
      assert.deepEqual(orders, sorted, `порядок нарушен в ${part.dir}`);
    }
  }
});

test('приложения идут после частей курса', () => {
  for (const course of getCourses()) {
    const appendixFrom = course.parts.findIndex((part) => part.isAppendix);
    if (appendixFrom === -1) continue;

    const hasPartAfterAppendix = course.parts
      .slice(appendixFrom)
      .some((part) => !part.isAppendix);
    assert.equal(hasPartAfterAppendix, false, `приложение стоит перед частью в ${course.dir}`);
  }
});

test('квизы идут по номеру главы, а не по алфавиту', () => {
  for (const course of getCourses()) {
    const quizzes = course.parts
      .flatMap((part) => part.chapters)
      .filter((chapter) => /^Квиз к главе /.test(chapter.title))
      .map((chapter) => chapter.number);

    assert.deepEqual(quizzes, [...quizzes].sort((a, b) => a - b), 'квизы отсортированы неверно');
  }
});

test('авторские заготовки не попадают в читалку', () => {
  const hrefs = getAllChapters().map((chapter) => chapter.href);

  assert.equal(hrefs.includes('/course/assessments/quiz-template'), false);
});
