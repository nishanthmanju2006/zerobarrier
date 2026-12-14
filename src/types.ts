export type AccessibilityNeed =
  | 'Dyslexia'
  | 'ADHD'
  | 'Autism'
  | 'Low vision'
  | 'Hearing loss'
  | 'Cognitive/learning difference'
  | 'None';

export type SupportedLanguage = 'English' | 'Tamil' | 'Hindi';

export type ChunkSize = 'Short' | 'Medium' | 'Long';

export type ThemeMode = 'light' | 'dark' | 'high-contrast';

export type SpacingMode = 'compact' | 'standard' | 'wide';

export type UserRole = 'Learner' | 'Teacher';

export interface LearnerProfile {
  needs: AccessibilityNeed[];
  language: SupportedLanguage;
  readingLevel: number; // Grade 2 to Grade 10
  chunkSize: ChunkSize;
}

export interface ReaderSettings {
  fontSize: number; // px, 14 to 32
  spacing: SpacingMode;
  theme: ThemeMode;
}

export interface KeyTerm {
  term: string;
  meaning: string;
}

export interface AdaptedChunk {
  id: string;
  title: string;
  text: string;
  keyTerms: KeyTerm[];
  example: string;
}

export interface VerificationResult {
  missingFacts: string[];
  unsupportedClaims: string[];
  tooComplexSentences: string[];
  confidenceScore: number; // 0 to 1
  verificationSummary: string;
}

export type RenditionStatus = 'Draft' | 'Approved';

export interface LessonRendition {
  id: string;
  createdAt: string;
  updatedAt: string;
  title: string;
  sourceText: string;
  summary: string;
  chunks: AdaptedChunk[];
  profileSnapshot: LearnerProfile;
  verification: VerificationResult;
  status: RenditionStatus;
  teacherNote?: string;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface QuizAttempt {
  id: string;
  renditionId: string;
  lessonTitle: string;
  date: string;
  score: number; // percentage 0-100
  correctCount: number;
  totalQuestions: number;
  adaptationNotice?: string;
}

export interface ChunkTimeRecord {
  renditionId: string;
  lessonTitle: string;
  chunkId: string;
  chunkTitle: string;
  secondsSpent: number;
  updatedAt: string;
}

export interface LearnerProgress {
  completedLessonIds: string[];
  quizAttempts: QuizAttempt[];
  chunkTimes: ChunkTimeRecord[];
}
