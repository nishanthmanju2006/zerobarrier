import { BookCheck, Clock, TrendingUp } from 'lucide-react';
import type { LearnerProgress, LessonRendition } from '../types';

interface ProgressPanelProps {
  progress: LearnerProgress;
  renditions: LessonRendition[];
  title?: string;
}

function formatDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
}

export function ProgressPanel({
  progress,
  renditions,
  title = 'Learner Progress',
}: ProgressPanelProps) {
  const totalTimeSeconds = progress.chunkTimes.reduce(
    (sum, item) => sum + item.secondsSpent,
    0
  );

  const avgScore =
    progress.quizAttempts.length > 0
      ? Math.round(
          progress.quizAttempts.reduce((sum, a) => sum + a.score, 0) /
            progress.quizAttempts.length
        )
      : null;

  const recentAttempts = progress.quizAttempts.slice(-10);
  const maxChunkSec = Math.max(
    1,
    ...progress.chunkTimes.map((c) => c.secondsSpent)
  );

  // SVG chart dimensions
  const chartW = 640;
  const chartH = 220;
  const padL = 44;
  const padR = 20;
  const padT = 20;
  const padB = 34;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const points = recentAttempts.map((attempt, idx) => {
    const x =
      recentAttempts.length === 1
        ? padL + plotW / 2
        : padL + (idx / (recentAttempts.length - 1)) * plotW;
    const y = padT + plotH - (attempt.score / 100) * plotH;
    return { x, y, attempt, idx };
  });

  const polylinePoints = points.map((p) => `${p.x},${p.y}`).join(' ');

  return (
    <section
      aria-labelledby="progress-heading"
      className="space-y-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2
            id="progress-heading"
            className="text-2xl font-semibold text-[var(--text-primary)]"
          >
            {title}
          </h2>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Completed lessons, comprehension scores over time, and reading pace per section.
          </p>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="hc-border rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)] mb-2">
            <span>Lessons completed</span>
            <BookCheck className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
          </div>
          <p className="text-3xl font-bold font-mono-tabular text-[var(--text-primary)]">
            {progress.completedLessonIds.length}
          </p>
          <p className="text-xs text-[var(--text-secondary)] mt-1 font-mono-tabular">
            of {renditions.length} adapted lessons
          </p>
        </div>

        <div className="hc-border rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)] mb-2">
            <span>Average quiz score</span>
            <TrendingUp className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
          </div>
          <p className="text-3xl font-bold font-mono-tabular text-[var(--text-primary)]">
            {avgScore !== null ? `${avgScore}%` : '—'}
          </p>
          <p className="text-xs text-[var(--text-secondary)] mt-1 font-mono-tabular">
            {progress.quizAttempts.length} quiz{' '}
            {progress.quizAttempts.length === 1 ? 'attempt' : 'attempts'}
          </p>
        </div>

        <div className="hc-border rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)] mb-2">
            <span>Active study time</span>
            <Clock className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
          </div>
          <p className="text-3xl font-bold font-mono-tabular text-[var(--text-primary)]">
            {formatDuration(totalTimeSeconds)}
          </p>
          <p className="text-xs text-[var(--text-secondary)] mt-1 font-mono-tabular">
            Across {progress.chunkTimes.length} lesson sections
          </p>
        </div>
      </div>

      {/* Quiz Scores Over Time Chart */}
      <div className="hc-border rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
        <h3 className="text-base font-semibold text-[var(--text-primary)] mb-1">
          Quiz Scores Over Time
        </h3>
        <p className="text-xs text-[var(--text-secondary)] mb-4">
          Tracks comprehension percentage across recent quizzes (50% and 85% adaptation thresholds marked).
        </p>

        {recentAttempts.length === 0 ? (
          <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-8 text-center">
            <p className="text-sm font-medium text-[var(--text-primary)]">
              No quiz attempts recorded yet
            </p>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              Complete a comprehension quiz after reading a lesson to plot your score trend here.
            </p>
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              role="img"
              aria-label="Line chart of quiz comprehension scores over time"
              className="w-full max-w-[700px] h-auto"
            >
              {/* Horizontal grid lines */}
              {[0, 25, 50, 75, 100].map((val) => {
                const y = padT + plotH - (val / 100) * plotH;
                const isThreshold = val === 50 || val === 85;
                return (
                  <g key={val}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={chartW - padR}
                      y2={y}
                      stroke="currentColor"
                      strokeOpacity={isThreshold ? 0.25 : 0.12}
                      strokeDasharray={val === 50 ? '4 4' : undefined}
                      className="text-[var(--text-secondary)]"
                    />
                    <text
                      x={padL - 8}
                      y={y + 4}
                      textAnchor="end"
                      fontSize="11"
                      className="fill-[var(--text-secondary)] font-mono-tabular"
                    >
                      {val}%
                    </text>
                  </g>
                );
              })}

              {/* 85% target reference line */}
              <line
                x1={padL}
                y1={padT + plotH - 0.85 * plotH}
                x2={chartW - padR}
                y2={padT + plotH - 0.85 * plotH}
                stroke="currentColor"
                strokeOpacity={0.28}
                strokeDasharray="4 4"
                className="text-[var(--accent-primary)]"
              />

              {/* Line connecting scores */}
              {points.length > 1 && (
                <polyline
                  fill="none"
                  stroke="var(--accent-primary)"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  points={polylinePoints}
                />
              )}

              {/* Data points & labels */}
              {points.map(({ x, y, attempt, idx }) => (
                <g key={attempt.id}>
                  <circle
                    cx={x}
                    cy={y}
                    r="5"
                    fill="var(--bg-surface)"
                    stroke="var(--accent-primary)"
                    strokeWidth="2.5"
                  >
                    <title>{`${attempt.lessonTitle}: ${attempt.score}%`}</title>
                  </circle>
                  <text
                    x={x}
                    y={y - 10}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="600"
                    className="fill-[var(--text-primary)] font-mono-tabular"
                  >
                    {attempt.score}%
                  </text>
                  <text
                    x={x}
                    y={chartH - 10}
                    textAnchor="middle"
                    fontSize="11"
                    className="fill-[var(--text-secondary)] font-mono-tabular"
                  >
                    #{idx + 1}
                  </text>
                </g>
              ))}
            </svg>
          </div>
        )}
      </div>

      {/* Time Spent Per Chunk */}
      <div className="hc-border rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
        <h3 className="text-base font-semibold text-[var(--text-primary)] mb-1">
          Time Spent Per Chunk
        </h3>
        <p className="text-xs text-[var(--text-secondary)] mb-4">
          Active reading duration recorded for each adapted section.
        </p>

        {progress.chunkTimes.length === 0 ? (
          <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-8 text-center">
            <p className="text-sm font-medium text-[var(--text-primary)]">
              No reading time logged yet
            </p>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              Open an adapted lesson in the Reader tab to track time spent per section.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {progress.chunkTimes.map((ct) => {
              const pct = Math.max(
                4,
                Math.round((ct.secondsSpent / maxChunkSec) * 100)
              );
              return (
                <div
                  key={`${ct.renditionId}-${ct.chunkId}`}
                  className="grid grid-cols-1 md:grid-cols-12 items-center gap-2 md:gap-4 py-2 border-b border-[var(--border-hairline)] last:border-b-0"
                >
                  <div className="md:col-span-5 min-w-0">
                    <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                      {ct.chunkTitle}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)] truncate">
                      {ct.lessonTitle}
                    </p>
                  </div>
                  <div className="md:col-span-5">
                    <div className="h-3 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden border border-[var(--border-hairline)]">
                      <div
                        className="h-full bg-[var(--accent-primary)]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                  <div className="md:col-span-2 md:text-right">
                    <span className="text-sm font-semibold font-mono-tabular text-[var(--text-primary)]">
                      {formatDuration(ct.secondsSpent)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
