import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileEdit,
  Loader2,
  RefreshCw,
  Save,
} from 'lucide-react';
import { verifyLesson } from '../lib/api';
import type { LessonRendition, RenditionStatus } from '../types';

interface TeacherReviewProps {
  renditions: LessonRendition[];
  onUpdateRendition: (updated: LessonRendition) => void;
}

export function TeacherReview({
  renditions,
  onUpdateRendition,
}: TeacherReviewProps) {
  const [filter, setFilter] = useState<'All' | RenditionStatus>('All');
  const [selectedId, setSelectedId] = useState<string | null>(
    renditions[0]?.id ?? null
  );
  const [draftSummary, setDraftSummary] = useState<string>('');
  const [draftChunkTexts, setDraftChunkTexts] = useState<Record<string, string>>(
    {}
  );
  const [reVerifying, setReVerifying] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const filtered = renditions.filter((r) =>
    filter === 'All' ? true : r.status === filter
  );

  const selected =
    filtered.find((r) => r.id === selectedId) ?? filtered[0] ?? null;

  useEffect(() => {
    if (!selected) return;
    setSelectedId(selected.id);
    setDraftSummary(selected.summary);
    const map: Record<string, string> = {};
    selected.chunks.forEach((c) => {
      map[c.id] = c.text;
    });
    setDraftChunkTexts(map);
    setFeedback(null);
  }, [selected?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const buildEditedRendition = (
    base: LessonRendition,
    nextStatus?: RenditionStatus
  ): LessonRendition => ({
    ...base,
    summary: draftSummary,
    chunks: base.chunks.map((c) => ({
      ...c,
      text: draftChunkTexts[c.id] ?? c.text,
    })),
    status: nextStatus ?? base.status,
    updatedAt: new Date().toISOString(),
  });

  const handleSaveDraft = () => {
    if (!selected) return;
    const updated = buildEditedRendition(selected);
    onUpdateRendition(updated);
    setFeedback('Saved teacher edits.');
  };

  const handleApprove = () => {
    if (!selected) return;
    const updated = buildEditedRendition(selected, 'Approved');
    onUpdateRendition(updated);
    setFeedback('Lesson approved for learner access.');
  };

  const handleReverify = async () => {
    if (!selected) return;
    setReVerifying(true);
    setFeedback(null);
    try {
      const edited = buildEditedRendition(selected);
      const verification = await verifyLesson({
        sourceText: edited.sourceText,
        adaptedLesson: {
          title: edited.title,
          summary: edited.summary,
          chunks: edited.chunks,
        },
        profile: edited.profileSnapshot,
      });
      onUpdateRendition({
        ...edited,
        verification,
      });
      setFeedback(
        `Verification updated. Confidence score: ${verification.confidenceScore.toFixed(2)}`
      );
    } catch (err) {
      setFeedback(
        err instanceof Error ? err.message : 'Re-verification failed.'
      );
    } finally {
      setReVerifying(false);
    }
  };

  if (renditions.length === 0) {
    return (
      <section className="hc-border rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-10 text-center">
        <h2 className="text-xl font-semibold text-[var(--text-primary)]">
          Teacher Review Queue
        </h2>
        <p className="text-sm text-[var(--text-secondary)] mt-2 max-w-md mx-auto">
          No adapted lessons have been generated yet. Switch to Learner mode and adapt a lesson to inspect verification scores and approve renditions here.
        </p>
      </section>
    );
  }

  return (
    <section aria-labelledby="teacher-review-heading" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2
            id="teacher-review-heading"
            className="text-2xl font-semibold text-[var(--text-primary)]"
          >
            Teacher Verification &amp; Review
          </h2>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Inspect confidence scores, review flagged accuracy issues, edit adapted chunks, and approve lessons.
          </p>
        </div>

        {/* Status Filter Tabs */}
        <div
          role="group"
          aria-label="Filter renditions by status"
          className="inline-flex items-center rounded-lg bg-[var(--bg-subtle)] p-1 border border-[var(--border-hairline)]"
        >
          {(['All', 'Draft', 'Approved'] as const).map((tab) => {
            const active = filter === tab;
            return (
              <button
                key={tab}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(tab)}
                className={`min-h-[36px] px-3.5 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-on)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Renditions List */}
        <div className="lg:col-span-4 space-y-3">
          {filtered.length === 0 ? (
            <div className="hc-border rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 text-sm text-[var(--text-secondary)]">
              No {filter.toLowerCase()} lessons found.
            </div>
          ) : (
            filtered.map((item) => {
              const isSelected = selected?.id === item.id;
              const lowConf = item.verification.confidenceScore < 0.7;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`hc-border w-full text-left rounded-xl border p-4 cursor-pointer transition-colors ${
                    isSelected
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-tint)] text-[var(--accent-tint-text)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                    <span className="inline-flex items-center gap-1 font-semibold">
                      {item.status === 'Approved' ? (
                        <>
                          <CheckCircle2
                            className="h-3.5 w-3.5 text-[var(--status-ok-text)]"
                            aria-hidden="true"
                          />
                          <span>Approved</span>
                        </>
                      ) : (
                        <>
                          <FileEdit className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Draft</span>
                        </>
                      )}
                    </span>
                    <span
                      className={`font-mono-tabular font-semibold ${
                        lowConf
                          ? 'text-[var(--status-warn-text)]'
                          : 'text-[var(--status-ok-text)]'
                      }`}
                    >
                      Confidence: {item.verification.confidenceScore.toFixed(2)}
                    </span>
                  </div>
                  <p className="text-sm font-semibold truncate">{item.title}</p>
                  <p className="text-xs opacity-80 mt-1 truncate">
                    {item.profileSnapshot.language} · Grade{' '}
                    {item.profileSnapshot.readingLevel} ·{' '}
                    {item.profileSnapshot.needs.join(', ')}
                  </p>
                </button>
              );
            })
          )}
        </div>

        {/* Right: Active Rendition Audit & Editor */}
        {selected && (
          <div className="lg:col-span-8 space-y-6">
            {/* Verification Audit Card */}
            <div className="hc-border rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)] mb-1">
                    <span className="font-semibold text-[var(--text-primary)]">
                      Status: {selected.status}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">
                      Confidence: {selected.verification.confidenceScore.toFixed(2)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{selected.profileSnapshot.language}</span>
                    <span aria-hidden="true">·</span>
                    <span>Grade {selected.profileSnapshot.readingLevel}</span>
                  </div>
                  <h3 className="text-xl font-semibold text-[var(--text-primary)]">
                    {selected.title}
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={reVerifying}
                    onClick={() => void handleReverify()}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs font-semibold rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-50 whitespace-nowrap cursor-pointer"
                  >
                    {reVerifying ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>Re-verify</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleSaveDraft}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs font-semibold rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] whitespace-nowrap cursor-pointer"
                  >
                    <Save className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Save edits</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleApprove}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--accent-primary)] text-[var(--accent-on)] hover:bg-[var(--accent-primary-hover)] whitespace-nowrap cursor-pointer"
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {selected.status === 'Approved'
                        ? 'Approved (Save updates)'
                        : 'Approve'}
                    </span>
                  </button>
                </div>
              </div>

              {feedback && (
                <div
                  role="status"
                  className="rounded-lg border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] px-4 py-2.5 text-sm font-medium text-[var(--status-ok-text)]"
                >
                  {feedback}
                </div>
              )}

              {/* Verification Summary & Flagged Issues */}
              <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-semibold text-[var(--text-primary)]">
                    Verification Audit
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold font-mono-tabular ${
                      selected.verification.confidenceScore < 0.7
                        ? 'text-[var(--status-warn-text)]'
                        : 'text-[var(--status-ok-text)]'
                    }`}
                  >
                    {selected.verification.confidenceScore < 0.7 ? (
                      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>
                      Score {selected.verification.confidenceScore.toFixed(2)} / 1.00
                    </span>
                  </span>
                </div>

                <p className="text-sm text-[var(--text-secondary)]">
                  {selected.verification.verificationSummary}
                </p>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-[var(--border-hairline)]">
                  <div>
                    <p className="text-xs font-semibold text-[var(--text-primary)] mb-1">
                      Missing facts ({selected.verification.missingFacts.length})
                    </p>
                    {selected.verification.missingFacts.length === 0 ? (
                      <p className="text-xs text-[var(--text-secondary)]">None flagged</p>
                    ) : (
                      <ul className="list-disc pl-4 space-y-1 text-xs text-[var(--status-warn-text)]">
                        {selected.verification.missingFacts.map((f, i) => (
                          <li key={i}>{f}</li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-[var(--text-primary)] mb-1">
                      Unsupported claims ({selected.verification.unsupportedClaims.length})
                    </p>
                    {selected.verification.unsupportedClaims.length === 0 ? (
                      <p className="text-xs text-[var(--text-secondary)]">None flagged</p>
                    ) : (
                      <ul className="list-disc pl-4 space-y-1 text-xs text-[var(--status-err-text)]">
                        {selected.verification.unsupportedClaims.map((c, i) => (
                          <li key={i}>{c}</li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-[var(--text-primary)] mb-1">
                      Too-complex sentences ({selected.verification.tooComplexSentences.length})
                    </p>
                    {selected.verification.tooComplexSentences.length === 0 ? (
                      <p className="text-xs text-[var(--text-secondary)]">None flagged</p>
                    ) : (
                      <ul className="list-disc pl-4 space-y-1 text-xs text-[var(--status-warn-text)]">
                        {selected.verification.tooComplexSentences.map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </div>

              {/* Editable Summary */}
              <div>
                <label
                  htmlFor="teacher-summary-edit"
                  className="block text-sm font-semibold text-[var(--text-primary)] mb-1.5"
                >
                  Lesson Summary (editable)
                </label>
                <textarea
                  id="teacher-summary-edit"
                  rows={2}
                  value={draftSummary}
                  onChange={(e) => setDraftSummary(e.target.value)}
                  className="hc-border w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-sm text-[var(--text-primary)] leading-relaxed"
                />
              </div>

              {/* Editable Chunks */}
              <div className="space-y-4">
                {selected.chunks.map((chunk, idx) => (
                  <div key={chunk.id}>
                    <label
                      htmlFor={`teacher-chunk-${chunk.id}`}
                      className="block text-sm font-semibold text-[var(--text-primary)] mb-1.5"
                    >
                      <span className="font-mono-tabular text-[var(--accent-primary)] mr-1.5">
                        {String(idx + 1).padStart(2, '0')}.
                      </span>
                      {chunk.title}
                    </label>
                    <textarea
                      id={`teacher-chunk-${chunk.id}`}
                      rows={4}
                      value={draftChunkTexts[chunk.id] ?? chunk.text}
                      onChange={(e) =>
                        setDraftChunkTexts((prev) => ({
                          ...prev,
                          [chunk.id]: e.target.value,
                        }))
                      }
                      className="hc-border w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-sm text-[var(--text-primary)] leading-relaxed"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
