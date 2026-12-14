import type {
  LearnerProfile,
  LearnerProgress,
  LessonRendition,
  ReaderSettings,
} from '../types';

const KEYS = {
  PROFILE: 'adaptlearn_profile_v1',
  SETTINGS: 'adaptlearn_reader_settings_v1',
  RENDITIONS: 'adaptlearn_renditions_v1',
  PROGRESS: 'adaptlearn_progress_v1',
};

export const DEFAULT_PROFILE: LearnerProfile = {
  needs: ['None'],
  language: 'English',
  readingLevel: 6,
  chunkSize: 'Medium',
};

export const DEFAULT_READER_SETTINGS: ReaderSettings = {
  fontSize: 18,
  spacing: 'standard',
  theme: 'light',
};

export const DEFAULT_PROGRESS: LearnerProgress = {
  completedLessonIds: [],
  quizAttempts: [],
  chunkTimes: [],
};

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors cleanly
  }
}

export function loadProfile(): LearnerProfile {
  const loaded = safeRead<LearnerProfile>(KEYS.PROFILE, DEFAULT_PROFILE);
  return {
    needs: Array.isArray(loaded.needs) && loaded.needs.length > 0 ? loaded.needs : ['None'],
    language: loaded.language || 'English',
    readingLevel:
      typeof loaded.readingLevel === 'number'
        ? Math.min(10, Math.max(2, loaded.readingLevel))
        : 6,
    chunkSize: loaded.chunkSize || 'Medium',
  };
}

export function saveProfile(profile: LearnerProfile): void {
  safeWrite(KEYS.PROFILE, profile);
}

export function loadReaderSettings(): ReaderSettings {
  return safeRead<ReaderSettings>(KEYS.SETTINGS, DEFAULT_READER_SETTINGS);
}

export function saveReaderSettings(settings: ReaderSettings): void {
  safeWrite(KEYS.SETTINGS, settings);
}

export function loadRenditions(): LessonRendition[] {
  const list = safeRead<LessonRendition[]>(KEYS.RENDITIONS, []);
  return Array.isArray(list) ? list : [];
}

export function saveRenditions(renditions: LessonRendition[]): void {
  safeWrite(KEYS.RENDITIONS, renditions);
}

export function loadProgress(): LearnerProgress {
  const loaded = safeRead<LearnerProgress>(KEYS.PROGRESS, DEFAULT_PROGRESS);
  return {
    completedLessonIds: Array.isArray(loaded.completedLessonIds)
      ? loaded.completedLessonIds
      : [],
    quizAttempts: Array.isArray(loaded.quizAttempts) ? loaded.quizAttempts : [],
    chunkTimes: Array.isArray(loaded.chunkTimes) ? loaded.chunkTimes : [],
  };
}

export function saveProgress(progress: LearnerProgress): void {
  safeWrite(KEYS.PROGRESS, progress);
}
