import type {
  AdaptedChunk,
  LearnerProfile,
  QuizQuestion,
  VerificationResult,
} from '../types';

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      typeof data?.error === 'string'
        ? data.error
        : `Request failed with status ${res.status}`
    );
  }
  return data as T;
}

export async function extractLessonFromFile(params: {
  base64Data: string;
  mimeType: string;
  fileName: string;
}): Promise<{ text: string }> {
  return postJson<{ text: string }>('/api/extract', params);
}

export async function transformLesson(params: {
  sourceText: string;
  profile: LearnerProfile;
}): Promise<{
  title: string;
  summary: string;
  chunks: AdaptedChunk[];
}> {
  return postJson('/api/transform', params);
}

export async function verifyLesson(params: {
  sourceText: string;
  adaptedLesson: {
    title: string;
    summary: string;
    chunks: AdaptedChunk[];
  };
  profile: LearnerProfile;
}): Promise<VerificationResult> {
  return postJson('/api/verify', params);
}

export async function generateQuiz(params: {
  chunks: AdaptedChunk[];
  profile: LearnerProfile;
}): Promise<{ questions: QuizQuestion[] }> {
  return postJson('/api/quiz', params);
}
