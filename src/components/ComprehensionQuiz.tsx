import { useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  RefreshCw,
  Sliders,
  XCircle,
} from 'lucide-react';
import { generateQuiz } from '../lib/api';
import type {
  LearnerProfile,
  LessonRendition,
  QuizAttempt,
  QuizQuestion,
} from '../types';

interface ComprehensionQuizProps {
  rendition: LessonRendition;
  profile: LearnerProfile;
  onAdaptProfile: (nextProfile: LearnerProfile, notice: string) => void;
  onRecordAttempt: (attempt: QuizAttempt) => void;
  onBackToLesson: () => void;
}

export function ComprehensionQuiz({
  rendition,
  profile,
  onAdaptProfile,
  onRecordAttempt,
  onBackToLesson,
}: ComprehensionQuizProps) {
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>(
    {}
  );
  const [submitted, setSubmitted] = useState<boolean>(false);
  const [adaptationMessage, setAdaptationMessage] = useState<string | null>(
    null
  );

  const handleLoadQuiz = async () => {
    setLoading(true);
    setError(null);
    setSubmitted(false);
    setSelectedAnswers({});
    setAdaptationMessage(null);
    try {
      const res = await generateQuiz({
        chunks: rendition.chunks,
        profile,
      });
      setQuestions(res.questions);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to generate quiz.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitQuiz = () => {
    if (questions.length === 0) return;
    let correctCount = 0;
    questions.forEach((q, idx) => {
      if (selectedAnswers[idx] === q.correctIndex) {
        correctCount += 1;
      }
    });
    const score = Math.round((correctCount / questions.length) * 100);

    let notice = '';
    const nextProfile: LearnerProfile = { ...profile };

    if (score < 50) {
      const prevSize = profile.chunkSize;
      const prevLevel = profile.readingLevel;
      if (profile.chunkSize === 'Long') nextProfile.chunkSize = 'Medium';
      else if (profile.chunkSize === 'Medium') nextProfile.chunkSize = 'Short';

      nextProfile.readingLevel = Math.max(2, profile.readingLevel - 1);

      const changes: string[] = [];
      if (nextProfile.chunkSize !== prevSize) {
        changes.push(`chunk size reduced from ${prevSize} to ${nextProfile.chunkSize}`);
      }
      if (nextProfile.readingLevel !== prevLevel) {
        changes.push(
          `reading level simplified from Grade ${prevLevel} to Grade ${nextProfile.readingLevel}`
        );
      }
      if (changes.length === 0) {
        changes.push('kept your settings at Short chunks and Grade 2 for maximum clarity');
      }
      notice = `Profile adapted after ${score}% score: ${changes.join(' and ')}.`;
      onAdaptProfile(nextProfile, notice);
    } else if (score > 85) {
      const prevSize = profile.chunkSize;
      if (profile.chunkSize === 'Short') nextProfile.chunkSize = 'Medium';
      else if (profile.chunkSize === 'Medium') nextProfile.chunkSize = 'Long';

      if (nextProfile.chunkSize !== prevSize) {
        notice = `Profile adapted after ${score}% score: chunk size increased from ${prevSize} to ${nextProfile.chunkSize} so you can read more at once.`;
        onAdaptProfile(nextProfile, notice);
      } else {
        notice = `Great score (${score}%). Your chunk size is already set to Long.`;
      }
    }

    setAdaptationMessage(notice || null);
    setSubmitted(true);

    onRecordAttempt({
      id: `quiz-${Date.now()}`,
      renditionId: rendition.id,
      lessonTitle: rendition.title,
      date: new Date().toISOString(),
      score,
      correctCount,
      totalQuestions: questions.length,
      adaptationNotice: notice || undefined,
    });
  };

  const allAnswered =
    questions.length > 0 &&
    questions.every((_, idx) => typeof selectedAnswers[idx] === 'number');

  const correctTotal = submitted
    ? questions.reduce(
        (acc, q, idx) => acc + (selectedAnswers[idx] === q.correctIndex ? 1 : 0),
        0
      )
    : 0;
  const percentScore =
    submitted && questions.length > 0
      ? Math.round((correctTotal / questions.length) * 100)
      : 0;

  return (
    <section
      aria-labelledby="quiz-heading"
      className="hc-border rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2
            id="quiz-heading"
            className="text-xl font-semibold text-[var(--text-primary)]"
          >
            Comprehension Quiz: {rendition.title}
          </h2>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Questions tailored to Grade {profile.readingLevel} in {profile.language}.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBackToLesson}
            className="min-h-[40px] px-4 py-2 text-sm font-medium rounded-lg border border-[var(--border-hairline)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] whitespace-nowrap cursor-pointer"
          >
            Back to lesson
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleLoadQuiz()}
            className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 text-sm font-semibold rounded-lg bg-[var(--accent-primary)] text-[var(--accent-on)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Generating quiz...</span>
              </>
            ) : (
              <>
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>
                  {questions.length > 0 ? 'New Questions' : 'Generate Quiz'}
                </span>
              </>
            )}
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-[var(--status-err-border)] bg-[var(--status-err-bg)] px-4 py-3 text-sm text-[var(--status-err-text)]"
        >
          {error}
        </div>
      )}

      {questions.length === 0 && !loading && !error && (
        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-8 text-center">
          <p className="text-base font-medium text-[var(--text-primary)]">
            Test your understanding of this adapted lesson
          </p>
          <p className="text-sm text-[var(--text-secondary)] mt-1 max-w-md mx-auto">
            Click Generate Quiz to create 3 to 5 multiple-choice questions from the sections you just read.
          </p>
        </div>
      )}

      {submitted && (
        <div
          role="status"
          className="hc-border rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-[var(--text-secondary)]">
                Quiz Result
              </p>
              <p className="text-2xl font-bold font-mono-tabular text-[var(--text-primary)]">
                {correctTotal} / {questions.length} ({percentScore}%)
              </p>
            </div>
          </div>

          {adaptationMessage && (
            <div className="flex items-start gap-2.5 rounded-lg border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] p-3.5 text-sm text-[var(--status-ok-text)]">
              <Sliders className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span className="font-medium">{adaptationMessage}</span>
            </div>
          )}
        </div>
      )}

      {questions.length > 0 && (
        <div className="space-y-6">
          {questions.map((q, qIdx) => {
            const chosen = selectedAnswers[qIdx];
            const isCorrect = submitted && chosen === q.correctIndex;
            return (
              <fieldset
                key={qIdx}
                className="hc-border rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-5"
              >
                <legend className="text-base font-semibold text-[var(--text-primary)] mb-3">
                  <span className="font-mono-tabular text-[var(--accent-primary)] mr-2">
                    Q{qIdx + 1}.
                  </span>
                  {q.question}
                </legend>

                <div className="space-y-2">
                  {q.options.map((opt, oIdx) => {
                    const isSelected = chosen === oIdx;
                    const isAnswer = q.correctIndex === oIdx;
                    let optionStyle =
                      'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]';

                    if (submitted) {
                      if (isAnswer) {
                        optionStyle =
                          'border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] text-[var(--status-ok-text)]';
                      } else if (isSelected && !isAnswer) {
                        optionStyle =
                          'border-[var(--status-err-border)] bg-[var(--status-err-bg)] text-[var(--status-err-text)]';
                      }
                    } else if (isSelected) {
                      optionStyle =
                        'border-[var(--accent-primary)] bg-[var(--accent-tint)] text-[var(--accent-tint-text)]';
                    }

                    return (
                      <label
                        key={oIdx}
                        className={`hc-border flex items-center gap-3 rounded-lg border p-3.5 cursor-pointer ${optionStyle}`}
                      >
                        <input
                          type="radio"
                          name={`question-${qIdx}`}
                          value={oIdx}
                          checked={isSelected}
                          disabled={submitted}
                          onChange={() =>
                            setSelectedAnswers((prev) => ({
                              ...prev,
                              [qIdx]: oIdx,
                            }))
                          }
                          className="h-4 w-4 accent-[var(--accent-primary)]"
                        />
                        <span className="text-sm font-medium flex-1">{opt}</span>
                        {submitted && isAnswer && (
                          <CheckCircle2
                            className="h-4 w-4 shrink-0"
                            aria-label="Correct answer"
                          />
                        )}
                        {submitted && isSelected && !isAnswer && (
                          <XCircle
                            className="h-4 w-4 shrink-0"
                            aria-label="Incorrect choice"
                          />
                        )}
                      </label>
                    );
                  })}
                </div>

                {submitted && (
                  <p
                    className={`mt-3 text-sm font-medium ${
                      isCorrect
                        ? 'text-[var(--status-ok-text)]'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    Explanation: {q.explanation}
                  </p>
                )}
              </fieldset>
            );
          })}

          {!submitted && (
            <div className="flex justify-end">
              <button
                type="button"
                disabled={!allAnswered}
                onClick={handleSubmitQuiz}
                className="min-h-[44px] px-6 py-2.5 text-sm font-semibold rounded-lg bg-[var(--accent-primary)] text-[var(--accent-on)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 cursor-pointer"
              >
                Submit Quiz Answers
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
