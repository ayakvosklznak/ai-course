'use client';

import { useState } from 'react';
import type { QuizQuestionView } from '@/lib/quiz-view';

interface Props {
  slug: string;
  attemptNumber: number;
  attemptsTotal: number;
  questions: QuizQuestionView[];
}

function newAttemptId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `a-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

const MESSAGES: Record<string, string> = {
  limit: 'Попытки закончились. Обновите страницу, чтобы увидеть итог и разбор.',
  forbidden: 'Доступ к курсу больше не действует. Обратитесь к администратору.',
  unauthorized: 'Сессия истекла. Войдите заново.',
  'bad-answer': 'Ответы не приняты: обновите страницу и ответьте заново.',
  throttled: 'Слишком много отправок подряд. Подождите минуту и попробуйте снова.',
};

export default function QuizForm({ slug, attemptNumber, attemptsTotal, questions }: Props) {
  const [attemptId] = useState(newAttemptId);
  const [choice, setChoice] = useState<Record<number, string[]>>({});
  const [openText, setOpenText] = useState<Record<number, string>>({});
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const closed = questions.filter((question) => question.type !== 'open');
  const unanswered = closed.filter((question) => (choice[question.number] ?? []).length === 0).length;

  function pick(question: QuizQuestionView, letter: string) {
    setChoice((current) => {
      if (question.type === 'single') {
        return { ...current, [question.number]: [letter] };
      }
      const selected = current[question.number] ?? [];
      return {
        ...current,
        [question.number]: selected.includes(letter)
          ? selected.filter((item) => item !== letter)
          : [...selected, letter],
      };
    });
  }

  async function submit() {
    setSending(true);
    setError(null);

    const answers = questions.map((question) =>
      question.type === 'open'
        ? { number: question.number, selected: [], text: openText[question.number] ?? '' }
        : { number: question.number, selected: choice[question.number] ?? [], text: '' },
    );

    try {
      const response = await fetch(`/api/quizzes/${slug}/attempts`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ attemptId, answers }),
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        setError(MESSAGES[data.error ?? ''] ?? 'Не удалось отправить ответы. Попробуйте ещё раз.');
        setSending(false);
        return;
      }

      // Балл и разбор считает сервер: страница перерисовывается с результатом попытки.
      // Адрес без `?start=1`, чтобы после отправки показать результат, а не новую форму.
      window.location.assign(window.location.pathname);
    } catch {
      setError('Нет связи с сервером. Проверьте подключение и отправьте снова.');
      setSending(false);
    }
  }

  return (
    <div className="quiz">
      <div className="quiz-meta">
        <span className="quiz-note">
          Попытка {attemptNumber} из {attemptsTotal}
        </span>
        <span className="quiz-count">
          {unanswered > 0 ? `Осталось ответить: ${unanswered}` : 'Все вопросы отвечены'}
        </span>
      </div>

      <form
        className="quiz-form"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        {questions.map((question) => (
          <div
            key={question.number}
            className="quiz-question"
            role="group"
            aria-labelledby={`quiz-q-${question.number}`}
          >
            <div className="quiz-prompt" id={`quiz-q-${question.number}`}>
              <span className="quiz-num" aria-hidden="true">
                {question.number}
              </span>
              <div
                className="quiz-prompt-body"
                dangerouslySetInnerHTML={{ __html: question.promptHtml }}
              />
            </div>

            {question.type === 'open' ? (
              <label className="quiz-open">
                <span className="quiz-note">Открытый вопрос: ответ проверит преподаватель.</span>
                <textarea
                  value={openText[question.number] ?? ''}
                  onChange={(event) =>
                    setOpenText((current) => ({ ...current, [question.number]: event.target.value }))
                  }
                  rows={4}
                  placeholder="Ваш ответ"
                />
              </label>
            ) : (
              <div className="quiz-options">
                {question.options.map((option) => {
                  const checked = (choice[question.number] ?? []).includes(option.letter);

                  return (
                    <label
                      key={option.letter}
                      className={`quiz-option${checked ? ' is-checked' : ''}`}
                    >
                      <input
                        type={question.type === 'single' ? 'radio' : 'checkbox'}
                        name={`q-${question.number}`}
                        value={option.letter}
                        checked={checked}
                        onChange={() => pick(question, option.letter)}
                      />
                      <span className="quiz-letter">{option.letter}</span>
                      <span
                        className="quiz-option-text"
                        dangerouslySetInnerHTML={{ __html: option.textHtml }}
                      />
                    </label>
                  );
                })}
              </div>
            )}

            {question.type === 'multiple' ? (
              <p className="quiz-note">Можно выбрать несколько вариантов.</p>
            ) : null}
          </div>
        ))}

        {error ? <div className="auth-error">{error}</div> : null}

        <div className="quiz-footer">
          <button className="btn primary" type="submit" disabled={unanswered > 0 || sending}>
            {sending ? 'Отправляем…' : 'Отправить ответы'}
          </button>
          {unanswered > 0 ? (
            <span className="quiz-note">Ответьте на все вопросы с вариантами.</span>
          ) : null}
        </div>
      </form>
    </div>
  );
}
