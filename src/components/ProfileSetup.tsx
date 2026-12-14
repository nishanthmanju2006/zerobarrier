import { Check, RotateCcw } from 'lucide-react';
import type {
  AccessibilityNeed,
  ChunkSize,
  LearnerProfile,
  SupportedLanguage,
} from '../types';
import { DEFAULT_PROFILE } from '../lib/storage';

interface ProfileSetupProps {
  profile: LearnerProfile;
  onChange: (next: LearnerProfile) => void;
  adaptationNotice?: string | null;
  onDismissNotice?: () => void;
  compact?: boolean;
}

const ALL_NEEDS: { id: AccessibilityNeed; hint: string }[] = [
  { id: 'Dyslexia', hint: 'Lexend font, wide spacing, short lines, warm paper' },
  { id: 'ADHD', hint: 'Single-chunk focus mode, progress bar, 5-min timer' },
  { id: 'Autism', hint: 'Literal phrasing, steady layout, zero animations' },
  { id: 'Low vision', hint: 'High contrast option, larger text, keyboard support' },
  { id: 'Hearing loss', hint: 'Live captions transcript & visual key-term cards' },
  {
    id: 'Cognitive/learning difference',
    hint: 'Step-by-step plain language with concrete examples',
  },
  { id: 'None', hint: 'Standard adaptive simplification' },
];

const LANGUAGES: SupportedLanguage[] = ['English', 'Tamil', 'Hindi'];
const CHUNK_SIZES: { id: ChunkSize; desc: string }[] = [
  { id: 'Short', desc: '2–3 sentences' },
  { id: 'Medium', desc: '3–5 sentences' },
  { id: 'Long', desc: '5–7 sentences' },
];

export function ProfileSetup({
  profile,
  onChange,
  adaptationNotice,
  onDismissNotice,
  compact = false,
}: ProfileSetupProps) {
  const toggleNeed = (need: AccessibilityNeed) => {
    if (need === 'None') {
      onChange({ ...profile, needs: ['None'] });
      return;
    }
    const withoutNone = profile.needs.filter((n) => n !== 'None');
    const exists = withoutNone.includes(need);
    const updated = exists
      ? withoutNone.filter((n) => n !== need)
      : [...withoutNone, need];
    onChange({
      ...profile,
      needs: updated.length === 0 ? ['None'] : updated,
    });
  };

  return (
    <section
      aria-labelledby="profile-heading"
      className="hc-border rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <h2
            id="profile-heading"
            className="text-xl font-semibold text-[var(--text-primary)]"
          >
            Learner Accessibility Profile
          </h2>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Saved automatically to your device. Every adapted lesson uses these settings.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onChange(DEFAULT_PROFILE)}
          className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 text-sm font-medium rounded-lg border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>Reset defaults</span>
        </button>
      </div>

      {adaptationNotice && (
        <div
          role="status"
          className="mb-6 rounded-lg border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] px-4 py-3 flex items-center justify-between gap-4"
        >
          <p className="text-sm font-medium text-[var(--status-ok-text)]">
            {adaptationNotice}
          </p>
          {onDismissNotice && (
            <button
              type="button"
              onClick={onDismissNotice}
              className="text-xs font-semibold underline text-[var(--status-ok-text)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          )}
        </div>
      )}

      {/* Multi-select Needs */}
      <fieldset className="mb-6">
        <legend className="text-sm font-semibold text-[var(--text-primary)] mb-3">
          Learning & accessibility needs (select all that apply)
        </legend>
        <div
          className={`grid gap-3 ${
            compact
              ? 'grid-cols-1 sm:grid-cols-2'
              : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
          }`}
        >
          {ALL_NEEDS.map((item) => {
            const selected = profile.needs.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                role="checkbox"
                aria-checked={selected}
                onClick={() => toggleNeed(item.id)}
                className={`hc-border text-left rounded-lg border p-3.5 transition-colors cursor-pointer flex items-start gap-3 ${
                  selected
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-tint)] text-[var(--accent-tint-text)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
                    selected
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-on)]'
                      : 'border-[var(--text-secondary)] bg-[var(--bg-surface)]'
                  }`}
                >
                  {selected && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">{item.id}</span>
                  <span
                    className={`block text-xs mt-0.5 leading-snug ${
                      selected
                        ? 'text-[var(--accent-tint-text)] opacity-90'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {item.hint}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>

      {/* Language, Reading Level, Chunk Size */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-[var(--border-hairline)]">
        {/* Language */}
        <div>
          <label className="block text-sm font-semibold text-[var(--text-primary)] mb-2">
            Lesson language
          </label>
          <div
            role="group"
            aria-label="Lesson language"
            className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)]"
          >
            {LANGUAGES.map((lang) => {
              const active = profile.language === lang;
              return (
                <button
                  key={lang}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChange({ ...profile, language: lang })}
                  className={`min-h-[40px] px-3 py-2 text-sm font-semibold rounded-md whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-on)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {lang}
                </button>
              );
            })}
          </div>
        </div>

        {/* Reading Level */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label
              htmlFor="reading-level-slider"
              className="text-sm font-semibold text-[var(--text-primary)]"
            >
              Reading level
            </label>
            <span className="text-sm font-semibold font-mono-tabular text-[var(--accent-primary)]">
              Grade {profile.readingLevel}
            </span>
          </div>
          <input
            id="reading-level-slider"
            type="range"
            min={2}
            max={10}
            step={1}
            value={profile.readingLevel}
            onChange={(e) =>
              onChange({ ...profile, readingLevel: Number(e.target.value) })
            }
            className="w-full accent-[var(--accent-primary)] cursor-pointer mt-2"
          />
          <div className="flex justify-between text-xs text-[var(--text-secondary)] font-mono-tabular mt-1">
            <span>Grade 2</span>
            <span>Grade 6</span>
            <span>Grade 10</span>
          </div>
        </div>

        {/* Chunk Size */}
        <div>
          <label className="block text-sm font-semibold text-[var(--text-primary)] mb-2">
            Chunk size
          </label>
          <div
            role="group"
            aria-label="Chunk size"
            className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)]"
          >
            {CHUNK_SIZES.map((sz) => {
              const active = profile.chunkSize === sz.id;
              return (
                <button
                  key={sz.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChange({ ...profile, chunkSize: sz.id })}
                  title={sz.desc}
                  className={`min-h-[40px] px-2.5 py-2 text-sm font-semibold rounded-md whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-on)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {sz.id}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-[var(--text-secondary)] mt-1.5">
            {CHUNK_SIZES.find((s) => s.id === profile.chunkSize)?.desc} per section
          </p>
        </div>
      </div>
    </section>
  );
}
