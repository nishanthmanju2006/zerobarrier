import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Eye,
  HelpCircle,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Subtitles,
} from 'lucide-react';
import type {
  AdaptedChunk,
  LearnerProfile,
  LessonRendition,
  ReaderSettings,
} from '../types';
import { ReadAloudBar, tokenizeText } from './ReadAloudBar';

interface AdaptedReaderProps {
  rendition: LessonRendition;
  profile: LearnerProfile;
  readerSettings: ReaderSettings;
  onStartQuiz: () => void;
  onRecordChunkTime: (
    renditionId: string,
    lessonTitle: string,
    chunkId: string,
    chunkTitle: string,
    seconds: number
  ) => void;
}

function HighlightedParagraph({
  text,
  activeWordIndex,
  isActiveChunk,
}: {
  text: string;
  activeWordIndex: number | null;
  isActiveChunk: boolean;
}) {
  const tokens = useMemo(() => tokenizeText(text), [text]);
  return (
    <p className="m-0">
      {tokens.map((tok, i) => {
        if (!tok.isWord) {
          return <span key={i}>{tok.text}</span>;
        }
        const highlighted =
          isActiveChunk &&
          activeWordIndex !== null &&
          tok.wordIndex === activeWordIndex;
        return (
          <span
            key={i}
            className={
              highlighted
                ? 'rounded px-0.5 font-semibold bg-[var(--highlight-word-bg)] text-[var(--highlight-word-text)]'
                : undefined
            }
          >
            {tok.text}
          </span>
        );
      })}
    </p>
  );
}

export function AdaptedReader({
  rendition,
  profile,
  readerSettings,
  onStartQuiz,
  onRecordChunkTime,
}: AdaptedReaderProps) {
  const hasDyslexia = profile.needs.includes('Dyslexia');
  const hasAdhd = profile.needs.includes('ADHD');
  const hasAutism = profile.needs.includes('Autism');
  const hasLowVision = profile.needs.includes('Low vision');
  const hasHearingLoss = profile.needs.includes('Hearing loss');

  const [focusMode, setFocusMode] = useState<boolean>(hasAdhd);
  const [currentChunkIndex, setCurrentChunkIndex] = useState<number>(0);

  // Sync focus mode default when profile ADHD changes
  useEffect(() => {
    setFocusMode(hasAdhd);
  }, [hasAdhd]);

  // Reset chunk index when switching lessons
  useEffect(() => {
    setCurrentChunkIndex(0);
  }, [rendition.id]);

  // 5-minute optional ADHD timer (300 seconds)
  const [timerSeconds, setTimerSeconds] = useState<number>(300);
  const [timerRunning, setTimerRunning] = useState<boolean>(false);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerSeconds((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  // Read aloud highlight state
  const [speakingChunkId, setSpeakingChunkId] = useState<string | null>(null);
  const [activeWordIndex, setActiveWordIndex] = useState<number | null>(null);
  const [activeWordText, setActiveWordText] = useState<string>('');
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);

  // Track time spent per chunk (ticks every 5 seconds for active chunk in focus mode or visible chunk 0)
  const activeChunk: AdaptedChunk | undefined =
    rendition.chunks[currentChunkIndex] ?? rendition.chunks[0];

  const elapsedBufferRef = useRef<number>(0);
  useEffect(() => {
    if (!activeChunk) return;
    elapsedBufferRef.current = 0;

    const timer = window.setInterval(() => {
      elapsedBufferRef.current += 1;
      if (elapsedBufferRef.current >= 5) {
        onRecordChunkTime(
          rendition.id,
          rendition.title,
          activeChunk.id,
          activeChunk.title,
          elapsedBufferRef.current
        );
        elapsedBufferRef.current = 0;
      }
    }, 1000);

    return () => {
      window.clearInterval(timer);
      if (elapsedBufferRef.current > 0) {
        onRecordChunkTime(
          rendition.id,
          rendition.title,
          activeChunk.id,
          activeChunk.title,
          elapsedBufferRef.current
        );
        elapsedBufferRef.current = 0;
      }
    };
  }, [rendition.id, rendition.title, activeChunk, onRecordChunkTime]);

  // Keyboard navigation in focus mode (ArrowLeft / ArrowRight)
  useEffect(() => {
    if (!focusMode) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight') {
        setCurrentChunkIndex((idx) =>
          Math.min(rendition.chunks.length - 1, idx + 1)
        );
      } else if (e.key === 'ArrowLeft') {
        setCurrentChunkIndex((idx) => Math.max(0, idx - 1));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [focusMode, rendition.chunks.length]);

  const spacingStyles = useMemo(() => {
    const baseSpacing = readerSettings.spacing;
    if (hasDyslexia || baseSpacing === 'wide') {
      return {
        lineHeight: hasDyslexia ? 2.0 : 1.85,
        letterSpacing: hasDyslexia ? '0.05em' : '0.03em',
        wordSpacing: hasDyslexia ? '0.12em' : '0.06em',
      };
    }
    if (baseSpacing === 'compact') {
      return {
        lineHeight: 1.45,
        letterSpacing: '0em',
        wordSpacing: '0em',
      };
    }
    return {
      lineHeight: 1.7,
      letterSpacing: '0.01em',
      wordSpacing: '0.02em',
    };
  }, [hasDyslexia, readerSettings.spacing]);

  const needsTeacherApprovalNotice =
    rendition.verification.confidenceScore < 0.7 &&
    rendition.status !== 'Approved';

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const visibleChunks = focusMode
    ? activeChunk
      ? [activeChunk]
      : []
    : rendition.chunks;

  const progressPercent = Math.round(
    ((currentChunkIndex + 1) / Math.max(1, rendition.chunks.length)) * 100
  );

  // Caption sentence preview for Hearing loss
  const activeCaptionSentence = useMemo(() => {
    const targetChunk =
      rendition.chunks.find((c) => c.id === speakingChunkId) ?? activeChunk;
    if (!targetChunk) return '';
    if (!isSpeaking || activeWordIndex === null) {
      return targetChunk.text.split(/(?<=[.!?])\s+/)[0] || targetChunk.text;
    }
    const tokens = tokenizeText(targetChunk.text);
    const words = tokens.filter((t) => t.isWord);
    const start = Math.max(0, activeWordIndex - 4);
    const end = Math.min(words.length, activeWordIndex + 8);
    return words
      .slice(start, end)
      .map((w) => w.text)
      .join(' ');
  }, [rendition.chunks, speakingChunkId, activeChunk, isSpeaking, activeWordIndex]);

  return (
    <div
      className={`space-y-6 ${hasDyslexia ? 'font-dyslexia' : ''}`}
      aria-label="Adapted lesson reader"
    >
      {/* Awaiting teacher review notice if confidence < 0.7 and not approved */}
      {needsTeacherApprovalNotice && (
        <div
          role="alert"
          className="hc-border rounded-xl border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] px-5 py-4 flex items-start gap-3"
        >
          <AlertTriangle
            className="h-5 w-5 shrink-0 text-[var(--status-warn-text)] mt-0.5"
            aria-hidden="true"
          />
          <div>
            <p className="text-sm font-semibold text-[var(--status-warn-text)]">
              Awaiting teacher review
            </p>
            <p className="text-sm text-[var(--status-warn-text)] mt-0.5 opacity-90">
              Our accuracy check scored this adaptation at{' '}
              <span className="font-mono-tabular font-semibold">
                {rendition.verification.confidenceScore.toFixed(2)}
              </span>{' '}
              (below 0.70). You can still study it below while a teacher reviews and approves it.
            </p>
          </div>
        </div>
      )}

      {/* Lesson Header + Short Summary */}
      <article className="hc-border rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
          <div className={hasDyslexia ? 'max-w-[56ch]' : 'max-w-3xl'}>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)] mb-2">
              {rendition.status === 'Approved' ? (
                <span className="inline-flex items-center gap-1 font-semibold text-[var(--status-ok-text)]">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Teacher approved</span>
                </span>
              ) : (
                <span>Draft adaptation</span>
              )}
              <span aria-hidden="true">·</span>
              <span>{rendition.profileSnapshot.language}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                Grade {rendition.profileSnapshot.readingLevel}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {rendition.chunks.length} sections
              </span>
            </div>
            <h2 className="text-2xl font-semibold text-[var(--text-primary)]">
              {rendition.title}
            </h2>
          </div>

          {/* Focus Mode Toggle & Optional 5-min ADHD Timer */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setFocusMode((prev) => !prev)}
              aria-pressed={focusMode}
              className={`inline-flex items-center gap-2 min-h-[40px] px-4 py-2 text-xs font-semibold rounded-lg border whitespace-nowrap cursor-pointer ${
                focusMode
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-tint)] text-[var(--accent-tint-text)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
              }`}
            >
              <Eye className="h-4 w-4" aria-hidden="true" />
              <span>{focusMode ? 'Focus mode: On' : 'Focus mode: Off'}</span>
            </button>

            {(hasAdhd || focusMode) && (
              <div
                aria-label="5-minute focus timer"
                className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5"
              >
                <Clock
                  className="h-4 w-4 text-[var(--accent-primary)]"
                  aria-hidden="true"
                />
                <span className="text-sm font-semibold font-mono-tabular text-[var(--text-primary)]">
                  {formatTimer(timerSeconds)}
                </span>
                <button
                  type="button"
                  onClick={() => setTimerRunning((r) => !r)}
                  className="min-h-[30px] px-2.5 py-1 text-xs font-semibold rounded bg-[var(--accent-primary)] text-[var(--accent-on)] cursor-pointer"
                >
                  {timerRunning ? (
                    <span className="inline-flex items-center gap-1">
                      <Pause className="h-3 w-3" aria-hidden="true" />
                      Pause
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1">
                      <Play className="h-3 w-3" aria-hidden="true" />
                      5m Timer
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTimerRunning(false);
                    setTimerSeconds(300);
                  }}
                  aria-label="Reset 5-minute timer"
                  className="min-h-[30px] p-1.5 text-xs rounded border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Summary */}
        <div
          className={`rounded-lg bg-[var(--bg-subtle)] p-4 border border-[var(--border-hairline)] ${
            hasDyslexia ? 'max-w-[56ch]' : 'max-w-[70ch]'
          }`}
        >
          <p className="text-xs font-semibold text-[var(--text-secondary)] mb-1">
            Lesson Summary
          </p>
          <p
            style={{
              fontSize: `${Math.max(15, readerSettings.fontSize - 1)}px`,
              ...spacingStyles,
            }}
            className="text-[var(--text-primary)] text-left"
          >
            {rendition.summary}
          </p>
        </div>

        {/* Focus Mode Progress Bar */}
        {focusMode && (
          <div className="mt-5">
            <div className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              <span aria-live="polite">
                Section {currentChunkIndex + 1} of {rendition.chunks.length}
              </span>
              <span className="font-mono-tabular">{progressPercent}%</span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden border border-[var(--border-hairline)]">
              <div
                className="h-full bg-[var(--accent-primary)]"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            {hasLowVision && (
              <p className="text-xs text-[var(--text-secondary)] mt-1.5">
                Keyboard tip: Use Left and Right arrow keys to move between sections.
              </p>
            )}
          </div>
        )}
      </article>

      {/* Hearing Loss: Live Captions-Style Transcript Bar */}
      {hasHearingLoss && (
        <section
          aria-label="Captions transcript"
          aria-live="polite"
          className="hc-border rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent-primary)] mb-1.5">
            <Subtitles className="h-4 w-4" aria-hidden="true" />
            <span>
              Live Audio Captions {isSpeaking ? '(Speaking)' : '(Ready)'}
            </span>
          </div>
          <div className="rounded-lg bg-slate-950 text-white px-4 py-3 text-base font-medium leading-relaxed">
            {activeCaptionSentence}
            {isSpeaking && activeWordText && (
              <span className="ml-2 inline-block rounded bg-amber-300 text-slate-950 px-1.5 py-0.5 text-sm font-bold">
                {activeWordText}
              </span>
            )}
          </div>
        </section>
      )}

      {/* Chunks */}
      <div className="space-y-6">
        {visibleChunks.map((chunk, idx) => {
          const realIndex = focusMode ? currentChunkIndex : idx;
          const isSpeakingThis = speakingChunkId === chunk.id;
          return (
            <section
              key={chunk.id}
              aria-labelledby={`chunk-title-${chunk.id}`}
              className="hc-border rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-5"
            >
              {/* Chunk Header */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3
                  id={`chunk-title-${chunk.id}`}
                  className="text-lg font-semibold text-[var(--text-primary)]"
                >
                  <span className="font-mono-tabular text-[var(--accent-primary)] mr-2">
                    {String(realIndex + 1).padStart(2, '0')}.
                  </span>
                  {chunk.title}
                </h3>
                {hasAutism && (
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    Part {realIndex + 1} of {rendition.chunks.length}
                  </span>
                )}
              </div>

              {/* Read Aloud Controls */}
              <ReadAloudBar
                text={`${chunk.title}. ${chunk.text}`}
                language={rendition.profileSnapshot.language}
                chunkKey={`${rendition.id}-${chunk.id}`}
                onSpeakingChange={(speaking) => {
                  setIsSpeaking(speaking);
                  setSpeakingChunkId(speaking ? chunk.id : null);
                }}
                onWordHighlightChange={(wordIdx, wordTxt) => {
                  // Offset by title word count so highlighting matches chunk.text cleanly
                  const titleWordCount = tokenizeText(chunk.title).filter(
                    (t) => t.isWord
                  ).length;
                  if (wordIdx === null) {
                    setActiveWordIndex(null);
                    setActiveWordText('');
                  } else {
                    const textWordIdx = wordIdx - titleWordCount;
                    setActiveWordIndex(textWordIdx >= 0 ? textWordIdx : null);
                    setActiveWordText(wordTxt);
                    setSpeakingChunkId(chunk.id);
                  }
                }}
              />

              {/* Main Adapted Body Text */}
              <div
                style={{
                  fontSize: `${readerSettings.fontSize}px`,
                  ...spacingStyles,
                }}
                className={`text-[var(--text-primary)] text-left ${
                  hasDyslexia ? 'max-w-[54ch]' : 'max-w-[68ch]'
                }`}
              >
                <HighlightedParagraph
                  text={chunk.text}
                  activeWordIndex={activeWordIndex}
                  isActiveChunk={isSpeakingThis}
                />
              </div>

              {/* Key Terms */}
              {chunk.keyTerms.length > 0 && (
                <div className="pt-4 border-t border-[var(--border-hairline)]">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)] mb-3">
                    <Layers
                      className="h-4 w-4 text-[var(--accent-primary)]"
                      aria-hidden="true"
                    />
                    <span>
                      {hasHearingLoss ? 'Visual Key-Term Cards' : 'Key Terms'}
                    </span>
                  </div>
                  <div
                    className={`grid gap-3 ${
                      hasHearingLoss
                        ? 'grid-cols-1 sm:grid-cols-2'
                        : 'grid-cols-1 md:grid-cols-2'
                    }`}
                  >
                    {chunk.keyTerms.map((kt, kIdx) => (
                      <div
                        key={kIdx}
                        className="hc-border rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5"
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <BookOpen
                            className="h-4 w-4 text-[var(--accent-primary)] shrink-0"
                            aria-hidden="true"
                          />
                          <span className="text-sm font-semibold text-[var(--text-primary)]">
                            {kt.term}
                          </span>
                        </div>
                        <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                          {kt.meaning}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Concrete Example */}
              {chunk.example && (
                <div className="rounded-lg bg-[var(--accent-tint)] border border-[var(--border-hairline)] p-4">
                  <p className="text-xs font-semibold text-[var(--accent-tint-text)] mb-1">
                    Concrete Example
                  </p>
                  <p
                    style={{
                      fontSize: `${Math.max(15, readerSettings.fontSize - 1)}px`,
                      ...spacingStyles,
                    }}
                    className="text-[var(--accent-tint-text)] text-left max-w-[65ch]"
                  >
                    {chunk.example}
                  </p>
                </div>
              )}

              {/* Focus Mode Next/Back Navigation */}
              {focusMode && (
                <div className="flex items-center justify-between gap-4 pt-4 border-t border-[var(--border-hairline)]">
                  <button
                    type="button"
                    disabled={currentChunkIndex === 0}
                    onClick={() =>
                      setCurrentChunkIndex((i) => Math.max(0, i - 1))
                    }
                    className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 text-sm font-semibold rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-40 whitespace-nowrap cursor-pointer"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    <span>Back</span>
                  </button>

                  {currentChunkIndex < rendition.chunks.length - 1 ? (
                    <button
                      type="button"
                      onClick={() =>
                        setCurrentChunkIndex((i) =>
                          Math.min(rendition.chunks.length - 1, i + 1)
                        )
                      }
                      className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 text-sm font-semibold rounded-lg bg-[var(--accent-primary)] text-[var(--accent-on)] hover:bg-[var(--accent-primary-hover)] whitespace-nowrap cursor-pointer"
                    >
                      <span>Next chunk</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onStartQuiz}
                      className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 text-sm font-semibold rounded-lg bg-[var(--accent-primary)] text-[var(--accent-on)] hover:bg-[var(--accent-primary-hover)] whitespace-nowrap cursor-pointer"
                    >
                      <HelpCircle className="h-4 w-4" aria-hidden="true" />
                      <span>Check Understanding Quiz</span>
                    </button>
                  )}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* Bottom Quiz CTA (always available when scrolling all chunks or on any chunk) */}
      <div className="hc-border rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-semibold text-[var(--text-primary)]">
            Ready to check your understanding?
          </h3>
          <p className="text-sm text-[var(--text-secondary)] mt-0.5">
            Complete a short 3–5 question quiz at Grade {profile.readingLevel} in{' '}
            {profile.language}. Your profile adapts automatically based on your score.
          </p>
        </div>
        <button
          type="button"
          onClick={onStartQuiz}
          className="inline-flex items-center gap-2 min-h-[44px] px-6 py-2.5 text-sm font-semibold rounded-lg bg-[var(--accent-primary)] text-[var(--accent-on)] hover:bg-[var(--accent-primary-hover)] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <HelpCircle className="h-4 w-4" aria-hidden="true" />
          <span>Start Comprehension Quiz</span>
        </button>
      </div>
    </div>
  );
}
