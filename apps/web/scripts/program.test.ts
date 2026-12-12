import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getFirstCourse } from '../lib/content.ts';
import { getProgramOverview } from '../lib/program.ts';

test('программа курса собирается из материалов курса', () => {
  const course = getFirstCourse();
  assert.ok(course, 'нет видимого курса');

  const program = getProgramOverview(course);

  assert.ok(program.facts.promise, 'не найдено обещание курса');
  assert.ok(program.outcomes, 'не найден раздел «Чему учит курс»');
  assert.ok(program.parts.length > 0, 'в программе нет частей');
  assert.equal(
    program.chapterCount,
    course.parts.reduce((total, part) => total + part.chapters.length, 0),
  );
});

test('у основной части программы есть назначение и время', () => {
  const course = getFirstCourse();
  assert.ok(course, 'нет видимого курса');

  for (const part of getProgramOverview(course).parts) {
    if (part.isAppendix) continue;

    assert.ok(part.duration, `нет ориентировочного времени у ${part.dir}`);
    assert.ok(part.goal, `нет задачи части у ${part.dir}`);
    assert.ok(part.chapters.length > 0, `нет материалов в ${part.dir}`);
  }
});
