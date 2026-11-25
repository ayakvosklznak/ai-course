import type { AttemptView } from './quiz-attempts';
import type { Quiz } from './quiz';
import { renderInlineMarkdown, renderMarkdown } from './markdown';

export interface QuizOptionView {
  letter: string;
  textHtml: string;
}

export interface QuizQuestionView {
  number: number;
  promptHtml: string;
  type: 'single' | 'multiple' | 'open';
  options: QuizOptionView[];
}

export interface QuizResultAnswerView {
  number: number;
  selected: string[];
  text: string;
  correct: boolean | null;
}

export interface QuizExplanationView {
  correct: string[];
  textHtml: string;
}

export interface QuizResultView {
  attemptNumber: number;
  submittedAt: string;
  score: number;
  checkedMax: number;
  maxScore: number;
  pendingCount: number;
  revealed: boolean;
  answers: QuizResultAnswerView[];
  explanations: Record<number, QuizExplanationView>;
}

/** Вопросы без ключа ответов: именно эти данные уходят в браузер. */
export function questionViews(quiz: Quiz): QuizQuestionView[] {
  return quiz.questions.map((question) => {
    const title = `<p class="quiz-question-title">${renderInlineMarkdown(question.title)}</p>`;
    const body = question.body ? renderMarkdown(question.body).html : '';

    return {
      number: question.number,
      promptHtml: title + body,
      type: question.type,
      options: question.options.map((option) => ({
        letter: option.letter,
        textHtml: renderInlineMarkdown(option.text),
      })),
    };
  });
}

export function resultView(quiz: Quiz, attempt: AttemptView): QuizResultView {
  const explanations: Record<number, QuizExplanationView> = {};

  if (attempt.revealed) {
    for (const explanation of quiz.explanations) {
      explanations[explanation.number] = {
        correct: explanation.correct,
        textHtml: renderInlineMarkdown(explanation.text),
      };
    }
  }

  return {
    attemptNumber: attempt.attemptNumber,
    submittedAt: attempt.submittedAt.toISOString(),
    score: attempt.score,
    checkedMax: attempt.checkedMax,
    maxScore: attempt.maxScore,
    pendingCount: attempt.pendingCount,
    revealed: attempt.revealed,
    answers: attempt.answers,
    explanations,
  };
}
