import { useCallback, useEffect, useState } from 'react';
import { BookOpen, GraduationCap, User } from 'lucide-react';
import { AdaptedReader } from './components/AdaptedReader';
import { ComprehensionQuiz } from './components/ComprehensionQuiz';
import { LessonInput } from './components/LessonInput';
import { ProfileSetup } from './components/ProfileSetup';
import { ProgressPanel } from './components/ProgressPanel';
import { ReaderControls } from './components/ReaderControls';
import { TeacherReview } from './components/TeacherReview';
import { transformLesson, verifyLesson } from './lib/api';
import {
  loadProfile,
  loadProgress,
  loadReaderSettings,
  loadRenditions,
  saveProfile,
  saveProgress,
  saveReaderSettings,
  saveRenditions,
} from './lib/storage';
import type {
  LearnerProfile,
  LearnerProgress,
  LessonRendition,
  QuizAttempt,
  ReaderSettings,
  UserRole,
} from './types';

type LearnerTab = 'learn' | 'profile' | 'progress';
type TeacherTab = 'review' | 'progress';
type LearnSubView = 'input' | 'reader' | 'quiz';

export default function App() {
  const [role, setRole] = useState<UserRole>('Learner');
  const [learnerTab, setLearnerTab] = useState<LearnerTab>('learn');
  const [teacherTab, setTeacherTab] = useState<TeacherTab>('review');
  const [learnSubView, setLearnSubView] = useState<LearnSubView>('input');

  const [profile, setProfile] = useState<LearnerProfile>(() => loadProfile());
  const [readerSettings, setReaderSettings] = useState<ReaderSettings>(() =>
    loadReaderSettings()
  );
  const [renditions, setRenditions] = useState<LessonRendition[]>(() =>
    loadRenditions()
  );
  const [progress, setProgress] = useState<LearnerProgress>(() =>
    loadProgress()
  );

  const [sourceText, setSourceText] = useState<string>('');
  const [activeRenditionId, setActiveRenditionId] = useState<string | null>(
    () => loadRenditions()[0]?.id ?? null
  );
  const [transformStage, setTransformStage] = useState<
    'idle' | 'transforming' | 'verifying'
  >('idle');
  const [transformError, setTransformError] = useState<string | null>(null);
  const [adaptationNotice, setAdaptationNotice] = useState<string | null>(null);

  // Persist profile, readerSettings, renditions, progress
  useEffect(() => {
    saveProfile(profile);
  }, [profile]);

  useEffect(() => {
    saveReaderSettings(readerSettings);
  }, [readerSettings]);

  useEffect(() => {
    saveRenditions(renditions);
  }, [renditions]);

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  // Apply root accessibility theme & mode classes to <html>
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', readerSettings.theme === 'dark');
    root.classList.toggle('hc', readerSettings.theme === 'high-contrast');
    root.classList.toggle(
      'dyslexia-paper',
      profile.needs.includes('Dyslexia') && readerSettings.theme === 'light'
    );
    root.classList.toggle('autism-calm', profile.needs.includes('Autism'));
  }, [readerSettings.theme, profile.needs]);

  // Auto-suggest high contrast / larger text when Low vision is newly toggled on
  const handleProfileChange = (next: LearnerProfile) => {
    const hadLowVision = profile.needs.includes('Low vision');
    const hasLowVision = next.needs.includes('Low vision');
    setProfile(next);

    if (!hadLowVision && hasLowVision) {
      setReaderSettings((prev) => ({
        ...prev,
        theme: 'high-contrast',
        fontSize: Math.max(22, prev.fontSize),
      }));
    }
  };

  const handleTransformLesson = async (textToTransform: string) => {
    setTransformError(null);
    setTransformStage('transforming');
    try {
      const adapted = await transformLesson({
        sourceText: textToTransform,
        profile,
      });

      setTransformStage('verifying');
      const verification = await verifyLesson({
        sourceText: textToTransform,
        adaptedLesson: adapted,
        profile,
      });

      const now = new Date().toISOString();
      const newRendition: LessonRendition = {
        id: `lesson-${Date.now()}`,
        createdAt: now,
        updatedAt: now,
        title: adapted.title,
        sourceText: textToTransform,
        summary: adapted.summary,
        chunks: adapted.chunks,
        profileSnapshot: { ...profile },
        verification,
        status: 'Draft',
      };

      setRenditions((prev) => [newRendition, ...prev]);
      setActiveRenditionId(newRendition.id);
      setLearnSubView('reader');
      setLearnerTab('learn');
    } catch (err) {
      setTransformError(
        err instanceof Error ? err.message : 'Failed to adapt the lesson.'
      );
    } finally {
      setTransformStage('idle');
    }
  };

  const handleRecordChunkTime = useCallback(
    (
      renditionId: string,
      lessonTitle: string,
      chunkId: string,
      chunkTitle: string,
      seconds: number
    ) => {
      setProgress((prev) => {
        const existingIdx = prev.chunkTimes.findIndex(
          (c) => c.renditionId === renditionId && c.chunkId === chunkId
        );
        const now = new Date().toISOString();
        const nextTimes = [...prev.chunkTimes];
        if (existingIdx >= 0) {
          nextTimes[existingIdx] = {
            ...nextTimes[existingIdx],
            secondsSpent: nextTimes[existingIdx].secondsSpent + seconds,
            updatedAt: now,
          };
        } else {
          nextTimes.unshift({
            renditionId,
            lessonTitle,
            chunkId,
            chunkTitle,
            secondsSpent: seconds,
            updatedAt: now,
          });
        }
        return {
          ...prev,
          chunkTimes: nextTimes,
        };
      });
    },
    []
  );

  const handleRecordQuizAttempt = (attempt: QuizAttempt) => {
    setProgress((prev) => {
      const completed = prev.completedLessonIds.includes(attempt.renditionId)
        ? prev.completedLessonIds
        : [...prev.completedLessonIds, attempt.renditionId];
      return {
        ...prev,
        completedLessonIds: completed,
        quizAttempts: [...prev.quizAttempts, attempt],
      };
    });
  };

  const handleAdaptProfileFromQuiz = (
    nextProfile: LearnerProfile,
    notice: string
  ) => {
    setProfile(nextProfile);
    setAdaptationNotice(notice);
  };

  const handleUpdateRendition = (updated: LessonRendition) => {
    setRenditions((prev) =>
      prev.map((r) => (r.id === updated.id ? updated : r))
    );
  };

  const activeRendition =
    renditions.find((r) => r.id === activeRenditionId) ?? renditions[0] ?? null;

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element Brand Wordmark */}
          <button
            type="button"
            onClick={() => {
              setRole('Learner');
              setLearnerTab('learn');
            }}
            className="text-lg sm:text-xl font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            AdaptLearn
          </button>

          {/* Zone 2: Concise single-line navigation links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {role === 'Learner' ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setLearnerTab('learn');
                    setLearnSubView('input');
                  }}
                  className={`whitespace-nowrap shrink-0 py-1 border-b-2 cursor-pointer ${
                    learnerTab === 'learn' && learnSubView === 'input'
                      ? 'border-[var(--accent-primary)] text-[var(--text-primary)] font-semibold'
                      : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  New Lesson
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLearnerTab('learn');
                    setLearnSubView('reader');
                  }}
                  className={`whitespace-nowrap shrink-0 py-1 border-b-2 cursor-pointer ${
                    learnerTab === 'learn' &&
                    (learnSubView === 'reader' || learnSubView === 'quiz')
                      ? 'border-[var(--accent-primary)] text-[var(--text-primary)] font-semibold'
                      : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Lesson Reader
                </button>
                <button
                  type="button"
                  onClick={() => setLearnerTab('profile')}
                  className={`whitespace-nowrap shrink-0 py-1 border-b-2 cursor-pointer ${
                    learnerTab === 'profile'
                      ? 'border-[var(--accent-primary)] text-[var(--text-primary)] font-semibold'
                      : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  My Profile
                </button>
                <button
                  type="button"
                  onClick={() => setLearnerTab('progress')}
                  className={`whitespace-nowrap shrink-0 py-1 border-b-2 cursor-pointer ${
                    learnerTab === 'progress'
                      ? 'border-[var(--accent-primary)] text-[var(--text-primary)] font-semibold'
                      : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Progress
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setTeacherTab('review')}
                  className={`whitespace-nowrap shrink-0 py-1 border-b-2 cursor-pointer ${
                    teacherTab === 'review'
                      ? 'border-[var(--accent-primary)] text-[var(--text-primary)] font-semibold'
                      : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Review Queue
                </button>
                <button
                  type="button"
                  onClick={() => setTeacherTab('progress')}
                  className={`whitespace-nowrap shrink-0 py-1 border-b-2 cursor-pointer ${
                    teacherTab === 'progress'
                      ? 'border-[var(--accent-primary)] text-[var(--text-primary)] font-semibold'
                      : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Learner Progress
                </button>
              </>
            )}
          </nav>

          {/* Zone 3: Simple Role Switch (Learner / Teacher) */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() =>
                setRole((r) => (r === 'Learner' ? 'Teacher' : 'Learner'))
              }
              aria-label={`Switch role (currently ${role})`}
              className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-[var(--accent-primary)] text-[var(--accent-on)] hover:bg-[var(--accent-primary-hover)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              {role === 'Learner' ? (
                <>
                  <User className="h-4 w-4" aria-hidden="true" />
                  <span>Learner · Switch to Teacher</span>
                </>
              ) : (
                <>
                  <GraduationCap className="h-4 w-4" aria-hidden="true" />
                  <span>Teacher · Switch to Learner</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 py-6 space-y-6">
        {/* Mobile Navigation Strip */}
        <nav
          aria-label="Mobile section navigation"
          className="flex md:hidden items-center gap-2 overflow-x-auto pb-1"
        >
          {role === 'Learner' ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setLearnerTab('learn');
                  setLearnSubView('input');
                }}
                className={`min-h-[40px] px-3.5 py-2 text-xs font-semibold rounded-lg border whitespace-nowrap shrink-0 cursor-pointer ${
                  learnerTab === 'learn' && learnSubView === 'input'
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-tint)] text-[var(--accent-tint-text)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                }`}
              >
                New Lesson
              </button>
              <button
                type="button"
                onClick={() => {
                  setLearnerTab('learn');
                  setLearnSubView('reader');
                }}
                className={`min-h-[40px] px-3.5 py-2 text-xs font-semibold rounded-lg border whitespace-nowrap shrink-0 cursor-pointer ${
                  learnerTab === 'learn' &&
                  (learnSubView === 'reader' || learnSubView === 'quiz')
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-tint)] text-[var(--accent-tint-text)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                }`}
              >
                Lesson Reader
              </button>
              <button
                type="button"
                onClick={() => setLearnerTab('profile')}
                className={`min-h-[40px] px-3.5 py-2 text-xs font-semibold rounded-lg border whitespace-nowrap shrink-0 cursor-pointer ${
                  learnerTab === 'profile'
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-tint)] text-[var(--accent-tint-text)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                }`}
              >
                My Profile
              </button>
              <button
                type="button"
                onClick={() => setLearnerTab('progress')}
                className={`min-h-[40px] px-3.5 py-2 text-xs font-semibold rounded-lg border whitespace-nowrap shrink-0 cursor-pointer ${
                  learnerTab === 'progress'
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-tint)] text-[var(--accent-tint-text)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                }`}
              >
                Progress
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setTeacherTab('review')}
                className={`min-h-[40px] px-3.5 py-2 text-xs font-semibold rounded-lg border whitespace-nowrap shrink-0 cursor-pointer ${
                  teacherTab === 'review'
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-tint)] text-[var(--accent-tint-text)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                }`}
              >
                Review Queue
              </button>
              <button
                type="button"
                onClick={() => setTeacherTab('progress')}
                className={`min-h-[40px] px-3.5 py-2 text-xs font-semibold rounded-lg border whitespace-nowrap shrink-0 cursor-pointer ${
                  teacherTab === 'progress'
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-tint)] text-[var(--accent-tint-text)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                }`}
              >
                Learner Progress
              </button>
            </>
          )}
        </nav>

        {/* Always-Visible Display & Accessibility Controls */}
        <ReaderControls
          settings={readerSettings}
          onChange={setReaderSettings}
        />

        {/* Auto-adaptation Banner if present */}
        {adaptationNotice && learnerTab !== 'profile' && role === 'Learner' && (
          <div
            role="status"
            className="hc-border rounded-xl border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] px-4 py-3 flex flex-wrap items-center justify-between gap-3"
          >
            <p className="text-sm font-medium text-[var(--status-ok-text)]">
              {adaptationNotice}
            </p>
            <button
              type="button"
              onClick={() => setAdaptationNotice(null)}
              className="text-xs font-semibold underline text-[var(--status-ok-text)] cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* LEARNER WORKSPACE */}
        {role === 'Learner' && (
          <>
            {learnerTab === 'learn' && (
              <div className="space-y-6">
                {/* Workspace Sub-Navigation & Recent Lessons Picker */}
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div
                    role="group"
                    aria-label="Lesson workspace steps"
                    className="inline-flex items-center rounded-lg bg-[var(--bg-subtle)] p-1 border border-[var(--border-hairline)]"
                  >
                    <button
                      type="button"
                      onClick={() => setLearnSubView('input')}
                      className={`min-h-[38px] px-4 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer ${
                        learnSubView === 'input'
                          ? 'bg-[var(--accent-primary)] text-[var(--accent-on)]'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      1. Profile &amp; Lesson Input
                    </button>
                    <button
                      type="button"
                      disabled={!activeRendition}
                      onClick={() => setLearnSubView('reader')}
                      className={`min-h-[38px] px-4 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap disabled:opacity-40 cursor-pointer ${
                        learnSubView === 'reader'
                          ? 'bg-[var(--accent-primary)] text-[var(--accent-on)]'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      2. Adapted Reader
                    </button>
                    <button
                      type="button"
                      disabled={!activeRendition}
                      onClick={() => setLearnSubView('quiz')}
                      className={`min-h-[38px] px-4 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap disabled:opacity-40 cursor-pointer ${
                        learnSubView === 'quiz'
                          ? 'bg-[var(--accent-primary)] text-[var(--accent-on)]'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      3. Comprehension Quiz
                    </button>
                  </div>

                  {renditions.length > 0 && (
                    <div className="flex items-center gap-2">
                      <label
                        htmlFor="recent-lesson-select"
                        className="text-xs font-medium text-[var(--text-secondary)] whitespace-nowrap"
                      >
                        Saved lessons:
                      </label>
                      <select
                        id="recent-lesson-select"
                        value={activeRendition?.id ?? ''}
                        onChange={(e) => {
                          setActiveRenditionId(e.target.value);
                          setLearnSubView('reader');
                        }}
                        className="min-h-[38px] max-w-[260px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)]"
                      >
                        {renditions.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.title} ({r.profileSnapshot.language} · G
                            {r.profileSnapshot.readingLevel})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                {learnSubView === 'input' && (
                  <div className="space-y-6">
                    <ProfileSetup
                      profile={profile}
                      onChange={handleProfileChange}
                      adaptationNotice={adaptationNotice}
                      onDismissNotice={() => setAdaptationNotice(null)}
                      compact
                    />
                    <LessonInput
                      profile={profile}
                      sourceText={sourceText}
                      onChangeSourceText={setSourceText}
                      onTransform={handleTransformLesson}
                      transformStage={transformStage}
                      errorMessage={transformError}
                    />
                  </div>
                )}

                {learnSubView === 'reader' &&
                  (activeRendition ? (
                    <AdaptedReader
                      rendition={activeRendition}
                      profile={profile}
                      readerSettings={readerSettings}
                      onStartQuiz={() => setLearnSubView('quiz')}
                      onRecordChunkTime={handleRecordChunkTime}
                    />
                  ) : (
                    <div className="hc-border rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-10 text-center space-y-3">
                      <BookOpen
                        className="h-8 w-8 mx-auto text-[var(--text-secondary)]"
                        aria-hidden="true"
                      />
                      <p className="text-base font-semibold text-[var(--text-primary)]">
                        No adapted lesson selected yet
                      </p>
                      <p className="text-sm text-[var(--text-secondary)]">
                        Paste or upload a lesson in Step 1 to generate your personalized reading view.
                      </p>
                      <button
                        type="button"
                        onClick={() => setLearnSubView('input')}
                        className="min-h-[40px] px-5 py-2 text-sm font-semibold rounded-lg bg-[var(--accent-primary)] text-[var(--accent-on)] cursor-pointer"
                      >
                        Go to Lesson Input
                      </button>
                    </div>
                  ))}

                {learnSubView === 'quiz' && activeRendition && (
                  <ComprehensionQuiz
                    rendition={activeRendition}
                    profile={profile}
                    onAdaptProfile={handleAdaptProfileFromQuiz}
                    onRecordAttempt={handleRecordQuizAttempt}
                    onBackToLesson={() => setLearnSubView('reader')}
                  />
                )}
              </div>
            )}

            {learnerTab === 'profile' && (
              <ProfileSetup
                profile={profile}
                onChange={handleProfileChange}
                adaptationNotice={adaptationNotice}
                onDismissNotice={() => setAdaptationNotice(null)}
              />
            )}

            {learnerTab === 'progress' && (
              <ProgressPanel progress={progress} renditions={renditions} />
            )}
          </>
        )}

        {/* TEACHER WORKSPACE */}
        {role === 'Teacher' && (
          <>
            {teacherTab === 'review' && (
              <TeacherReview
                renditions={renditions}
                onUpdateRendition={handleUpdateRendition}
              />
            )}
            {teacherTab === 'progress' && (
              <ProgressPanel
                progress={progress}
                renditions={renditions}
                title="Student Progress Overview"
              />
            )}
          </>
        )}
      </main>

      <footer className="border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] mt-12">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4 text-xs text-[var(--text-secondary)]">
          <span>AdaptLearn · Accessible Adaptive Learning</span>
          <span>Profile, lessons, and progress saved locally in browser</span>
        </div>
      </footer>
    </div>
  );
}
