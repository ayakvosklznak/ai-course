import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getCourse, getFirstCourse } from '../lib/content.ts';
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

test('программа системной аналитики собирается из восьми этапов', () => {
  const course = getCourse('course-sa');
  assert.ok(course, 'нет курса системной аналитики');

  const program = getProgramOverview(course);
  const stages = program.parts.filter((part) => !part.isAppendix);

  assert.ok(program.facts.promise, 'не найдено обещание курса');
  assert.ok(program.outcomes, 'не найден раздел «Чему учит курс»');
  assert.equal(stages.length, 8);

  for (const stage of stages) {
    assert.ok(stage.duration, `нет ориентировочного времени у ${stage.dir}`);
    assert.ok(stage.goal, `нет задачи части у ${stage.dir}`);
    assert.ok(stage.chapters.length > 0, `нет материалов в ${stage.dir}`);
  }
});
