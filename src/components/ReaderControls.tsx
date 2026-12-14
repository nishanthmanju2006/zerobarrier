import { Moon, Sun, Contrast, Type as TypeIcon, AlignJustify } from 'lucide-react';
import type { ReaderSettings, SpacingMode, ThemeMode } from '../types';

interface ReaderControlsProps {
  settings: ReaderSettings;
  onChange: (next: ReaderSettings) => void;
}

export function ReaderControls({ settings, onChange }: ReaderControlsProps) {
  const themes: { id: ThemeMode; label: string; icon: typeof Sun }[] = [
    { id: 'light', label: 'Light', icon: Sun },
    { id: 'dark', label: 'Dark', icon: Moon },
    { id: 'high-contrast', label: 'High contrast', icon: Contrast },
  ];

  const spacings: { id: SpacingMode; label: string }[] = [
    { id: 'compact', label: 'Compact' },
    { id: 'standard', label: 'Standard' },
    { id: 'wide', label: 'Wide' },
  ];

  return (
    <section
      aria-label="Reading display controls"
      className="hc-border rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        {/* Font Size Slider */}
        <div className="flex items-center gap-3 min-w-[210px]">
          <TypeIcon
            className="h-4 w-4 shrink-0 text-[var(--text-secondary)]"
            aria-hidden="true"
          />
          <label
            htmlFor="reader-font-size"
            className="text-sm font-medium text-[var(--text-primary)] whitespace-nowrap"
          >
            Text size: <span className="font-mono-tabular">{settings.fontSize}px</span>
          </label>
          <input
            id="reader-font-size"
            type="range"
            min={14}
            max={32}
            step={1}
            value={settings.fontSize}
            onChange={(e) =>
              onChange({ ...settings, fontSize: Number(e.target.value) })
            }
            className="w-28 accent-[var(--accent-primary)] cursor-pointer"
          />
        </div>

        {/* Spacing Control */}
        <div className="flex items-center gap-2">
          <AlignJustify
            className="h-4 w-4 shrink-0 text-[var(--text-secondary)]"
            aria-hidden="true"
          />
          <span className="text-sm font-medium text-[var(--text-primary)] whitespace-nowrap mr-1">
            Spacing:
          </span>
          <div
            role="group"
            aria-label="Text spacing"
            className="inline-flex items-center rounded-lg bg-[var(--bg-subtle)] p-1 border border-[var(--border-hairline)]"
          >
            {spacings.map((sp) => {
              const active = settings.spacing === sp.id;
              return (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => onChange({ ...settings, spacing: sp.id })}
                  aria-pressed={active}
                  className={`min-h-[34px] px-3 py-1 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-on)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {sp.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Theme Switcher */}
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-[var(--text-primary)] whitespace-nowrap mr-1">
            Theme:
          </span>
          <div
            role="group"
            aria-label="Color theme"
            className="inline-flex items-center rounded-lg bg-[var(--bg-subtle)] p-1 border border-[var(--border-hairline)]"
          >
            {themes.map((t) => {
              const Icon = t.icon;
              const active = settings.theme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onChange({ ...settings, theme: t.id })}
                  aria-pressed={active}
                  className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-on)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
