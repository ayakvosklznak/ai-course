import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  getQuiz,
  getQuizForChapter,
  getQuizzes,
  gradeQuiz,
  isReviewRevealed,
  matchedKeywords,
  quizProblems,
  validateQuiz,
  type Quiz,
} from '../lib/quiz.ts';

function quizOf(slug: string): Quiz {
  const quiz = getQuiz(slug);
  assert.ok(quiz, `нет квиза ${slug}`);
  return quiz;
}

test('ключ ответов каждого квиза сходится с разбором', () => {
  const problems = quizProblems();
  assert.deepEqual(problems, [], JSON.stringify(problems, null, 2));
  assert.equal(getQuizzes().length, 14);
});

test('квизы основного курса не привязываются к главам другого курса', () => {
  assert.equal(getQuizzes('course-unified').length, 14);
  assert.equal(getQuizzes('course-sa').length, 0);
  assert.equal(getQuizForChapter('course-sa', 1), null);
  assert.ok(getQuizForChapter('course-unified', 1));
});

test('тип вопроса берётся из пометки в заголовке', () => {
  const quiz = quizOf('chapter-01-quiz');
  assert.equal(quiz.questions[0].type, 'single');
  assert.equal(quiz.questions[1].type, 'multiple');
  assert.equal(quiz.questions[6].type, 'single');
});

test('вопрос без вариантов считается открытым', () => {
  const quiz = quizOf('chapter-07-quiz');
  const question = quiz.questions[6];
  assert.equal(question.type, 'open');
  assert.equal(question.options.length, 0);
  assert.equal(quiz.key.find((entry) => entry.number === 7)?.open, true);
});

test('текст ситуации перед вариантами входит в вопрос', () => {
  const question = quizOf('chapter-01-quiz').questions[6];

  assert.match(question.title, /что сделать в первую очередь/i);
  assert.match(question.body, /не ссылается на файлы проекта/);
  assert.match(question.prompt, /не ссылается на файлы проекта/);
});

test('вопрос без формулировки и с односложным заголовком — ошибка', () => {
  const base = quizOf('chapter-01-quiz');
  const quiz: Quiz = {
    ...base,
    questions: base.questions.map((question) =>
      question.number === 7 ? { ...question, title: 'Ситуация', body: '' } : question,
    ),
  };

  const problems = validateQuiz(quiz);
  assert.ok(
    problems.some((problem) => problem.question === 7 && /нет формулировки/.test(problem.problem)),
    JSON.stringify(problems),
  );
});

test('вопрос, где все варианты верные, — ошибка', () => {
  const base = quizOf('chapter-07-quiz');
  const all = ['A', 'B', 'C', 'D'];
  const quiz: Quiz = {
    ...base,
    key: base.key.map((entry) => (entry.number === 3 ? { ...entry, correct: all } : entry)),
    explanations: base.explanations.map((entry) =>
      entry.number === 3 ? { ...entry, correct: all } : entry,
    ),
  };

  const problems = validateQuiz(quiz);
  assert.ok(
    problems.some((problem) => problem.question === 3 && /все варианты верные/.test(problem.problem)),
    JSON.stringify(problems),
  );
});

test('верные ответы распределены по буквам, а не тянутся к одной', () => {
  const counts = new Map<string, number>();
  let total = 0;

  for (const quiz of getQuizzes()) {
    for (const entry of quiz.key) {
      for (const letter of entry.correct) {
        counts.set(letter, (counts.get(letter) ?? 0) + 1);
        total += 1;
      }
    }
  }

  for (const letter of ['A', 'B', 'C', 'D']) {
    const share = (counts.get(letter) ?? 0) / total;
    assert.ok(share < 0.4, `буква ${letter}: ${counts.get(letter) ?? 0} из ${total}`);
  }

  for (const quiz of getQuizzes()) {
    const letters = new Set(quiz.key.flatMap((entry) => entry.correct));
    assert.ok(letters.size >= 3, `${quiz.slug}: верные только ${[...letters].join(', ')}`);
  }
});

test('верный ответ в одном варианте засчитывается, лишний выбранный — нет', () => {
  const quiz = quizOf('chapter-07-quiz');
  const correct = quiz.key.find((entry) => entry.number === 1)!.correct;
  const wrong = quiz.questions[0].options
    .map((option) => option.letter)
    .find((letter) => !correct.includes(letter))!;

  const graded = gradeQuiz(quiz, [
    { number: 1, selected: correct, text: '' },
    { number: 2, selected: [wrong], text: '' },
  ]);

  const first = graded.answers.find((answer) => answer.number === 1);
  const second = graded.answers.find((answer) => answer.number === 2);
  assert.equal(first?.correct, true);
  assert.equal(second?.correct, false);
});

test('вопрос с несколькими ответами требует все верные варианты', () => {
  const quiz = quizOf('chapter-07-quiz');
  const correct = quiz.key.find((entry) => entry.number === 3)!.correct;

  const partial = gradeQuiz(quiz, [{ number: 3, selected: correct.slice(1), text: '' }]);
  const full = gradeQuiz(quiz, [{ number: 3, selected: correct, text: '' }]);

  assert.equal(partial.answers[2].correct, false);
  assert.equal(full.answers[2].correct, true);
});

test('открытый ответ засчитывается по ключевым словам', () => {
  const quiz = quizOf('chapter-07-quiz');
  const entry = quiz.key.find((item) => item.number === 7)!;
  assert.ok(entry.keywords.length >= 4);

  const good = gradeQuiz(quiz, [
    {
      number: 7,
      selected: [],
      text: 'Зафиксировать сценарий, источник данных, доступные инструменты и права.',
    },
  ]);
  const weak = gradeQuiz(quiz, [{ number: 7, selected: [], text: 'Сценарий и всё.' }]);

  assert.equal(good.answers[6].correct, true);
  assert.equal(weak.answers[6].correct, false);
});

test('ключевые слова учитывают падежи ответа', () => {
  const quiz = quizOf('chapter-07-quiz');
  const keywords = quiz.key.find((item) => item.number === 7)!.keywords;

  assert.ok(matchedKeywords('Описал сценарии и риски', keywords).length >= 2);
  assert.equal(matchedKeywords('Ничего не знаю', keywords).length, 0);
});

test('пустой открытый ответ не засчитывается', () => {
  const quiz = quizOf('chapter-07-quiz');
  const graded = gradeQuiz(quiz, [{ number: 7, selected: [], text: '' }]);

  assert.equal(graded.answers[6].correct, false);
  assert.equal(graded.answers[6].status, 'skipped');
});

test('разбор раскрывается после исчерпания попыток с ошибками', () => {
  const base = { score: 3, checkedMax: 7, maxScore: 7, hasErrors: true };

  assert.equal(isReviewRevealed({ ...base, attemptsUsed: 1 }), false);
  assert.equal(isReviewRevealed({ ...base, attemptsUsed: 3 }), true);
  assert.equal(
    isReviewRevealed({ ...base, hasErrors: false, score: 7, attemptsUsed: 3 }),
    true,
  );
});
