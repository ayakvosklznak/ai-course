import type { QuizQuestionView, QuizResultView } from '@/lib/quiz-view';

export function scoreLine(result: QuizResultView): string {
  const checked = `${result.score} из ${result.checkedMax} зачтённых`;
  if (result.pendingCount > 0) {
    return `${checked}, ${result.pendingCount} на проверке`;
  }
  return `${result.score} из ${result.maxScore}`;
}

export default function QuizResult({
  result,
  questions,
}: {
  result: QuizResultView;
  questions: QuizQuestionView[];
}) {
  const answers = new Map(result.answers.map((answer) => [answer.number, answer]));

  return (
    <section className="quiz-result">
      <div className="quiz-result-head">
        <h2>Попытка {result.attemptNumber}</h2>
        <span className="quiz-score">{scoreLine(result)}</span>
      </div>

      {result.pendingCount > 0 ? (
        <p className="quiz-note">
          Открытый ответ отправлен на проверку преподавателю. Балл уточнится после проверки.
        </p>
      ) : null}

      <ol className="quiz-review">
        {questions.map((question) => {
          const answer = answers.get(question.number);
          const mark =
            answer?.correct === true ? 'ok' : answer?.correct === null ? 'pending' : 'fail';
          const explanation = result.explanations[question.number];

          return (
            <li key={question.number} className={`quiz-review-item is-${mark}`}>
              <div className="quiz-review-head">
                <span className={`quiz-mark quiz-mark-${mark}`} aria-hidden="true" />
                <span className="quiz-review-num">Вопрос {question.number}</span>
                <span className="quiz-review-state">
                  {mark === 'ok' ? 'верно' : mark === 'pending' ? 'на проверке' : 'неверно'}
                </span>
              </div>
              <div className="quiz-prompt">
                <div
                  className="quiz-prompt-body"
                  dangerouslySetInnerHTML={{ __html: question.promptHtml }}
                />
              </div>

              {question.type === 'open' ? (
                answer?.text ? (
                  <blockquote className="quiz-open-answer">{answer.text}</blockquote>
                ) : (
                  <p className="quiz-note">Ответ не отправлен.</p>
                )
              ) : (
                <ul className="quiz-review-options">
                  {question.options.map((option) => {
                    const chosen = answer?.selected.includes(option.letter) ?? false;
                    const isAnswer = result.revealed
                      ? (explanation?.correct.includes(option.letter) ?? false)
                      : false;

                    return (
                      <li
                        key={option.letter}
                        className={[
                          'quiz-review-option',
                          chosen ? 'is-chosen' : '',
                          chosen && answer?.correct ? 'is-ok' : '',
                          chosen && answer?.correct === false ? 'is-fail' : '',
                          isAnswer ? 'is-answer' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                      >
                        <span className="quiz-letter">{option.letter}</span>
                        <span dangerouslySetInnerHTML={{ __html: option.textHtml }} />
                      </li>
                    );
                  })}
                </ul>
              )}

              {explanation ? (
                <div className="quiz-explanation">
                  {explanation.correct.length > 0 ? (
                    <span className="quiz-explanation-key">
                      Верно: {explanation.correct.join(', ')}
                    </span>
                  ) : null}
                  <span dangerouslySetInnerHTML={{ __html: explanation.textHtml }} />
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
