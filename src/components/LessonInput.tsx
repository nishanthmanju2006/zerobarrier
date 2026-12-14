import { useRef, useState } from 'react';
import { FileText, Image as ImageIcon, Loader2, Upload, ArrowRight } from 'lucide-react';
import { extractLessonFromFile } from '../lib/api';
import { SAMPLE_LESSONS } from '../lib/samples';
import type { LearnerProfile } from '../types';

interface LessonInputProps {
  profile: LearnerProfile;
  sourceText: string;
  onChangeSourceText: (text: string) => void;
  onTransform: (text: string) => Promise<void>;
  transformStage: 'idle' | 'transforming' | 'verifying';
  errorMessage: string | null;
}

export function LessonInput({
  profile,
  sourceText,
  onChangeSourceText,
  onTransform,
  transformStage,
  errorMessage,
}: LessonInputProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const isBusy = extracting || transformStage !== 'idle';

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setUploadError(null);
    setUploadStatus(null);

    const nameLower = file.name.toLowerCase();
    const isTxt =
      file.type === 'text/plain' || nameLower.endsWith('.txt');
    const isPdf =
      file.type === 'application/pdf' || nameLower.endsWith('.pdf');
    const isImage =
      file.type.startsWith('image/') ||
      /\.(png|jpe?g|webp|gif)$/i.test(nameLower);

    if (!isTxt && !isPdf && !isImage) {
      setUploadError(
        'Unsupported file type. Please choose a .txt, .pdf, or page image (.png, .jpg, .webp).'
      );
      return;
    }

    if (isTxt) {
      try {
        const text = await file.text();
        if (!text.trim()) {
          setUploadError('The selected text file is empty.');
          return;
        }
        onChangeSourceText(text.trim());
        setUploadStatus(`Loaded text from ${file.name}`);
      } catch {
        setUploadError('Could not read the selected .txt file.');
      }
      return;
    }

    // PDF or Image -> read as base64 and extract via Gemini multimodal
    setExtracting(true);
    try {
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = String(reader.result || '');
          const commaIdx = result.indexOf(',');
          if (commaIdx === -1) {
            reject(new Error('Invalid file encoding'));
            return;
          }
          resolve(result.slice(commaIdx + 1));
        };
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsDataURL(file);
      });

      const mimeType =
        file.type ||
        (isPdf
          ? 'application/pdf'
          : nameLower.endsWith('.png')
            ? 'image/png'
            : nameLower.endsWith('.webp')
              ? 'image/webp'
              : 'image/jpeg');

      const { text } = await extractLessonFromFile({
        base64Data,
        mimeType,
        fileName: file.name,
      });
      onChangeSourceText(text);
      setUploadStatus(`Extracted lesson text from ${file.name}`);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Failed to extract text from file.'
      );
    } finally {
      setExtracting(false);
    }
  };

  const wordCount = sourceText.trim()
    ? sourceText.trim().split(/\s+/).length
    : 0;

  return (
    <section
      aria-labelledby="lesson-input-heading"
      className="hc-border rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
        <div>
          <h2
            id="lesson-input-heading"
            className="text-xl font-semibold text-[var(--text-primary)]"
          >
            Lesson Source Material
          </h2>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Paste any lesson, load a sample, or upload a .txt, .pdf, or page photo.
          </p>
        </div>

        {/* Active Profile Summary (unboxed clean metadata) */}
        <div className="text-xs text-[var(--text-secondary)] flex flex-wrap items-center gap-2 pt-1">
          <span>Target: {profile.language}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">Grade {profile.readingLevel}</span>
          <span aria-hidden="true">·</span>
          <span>{profile.chunkSize} chunks</span>
          <span aria-hidden="true">·</span>
          <span>{profile.needs.join(', ')}</span>
        </div>
      </div>

      {/* Starter Samples + File Upload Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-[var(--text-secondary)] mr-1">
            Try a sample:
          </span>
          {SAMPLE_LESSONS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              disabled={isBusy}
              onClick={() => {
                setUploadError(null);
                setUploadStatus(`Loaded sample: ${sample.title}`);
                onChangeSourceText(sample.text);
              }}
              className="min-h-[36px] px-3 py-1.5 text-xs font-semibold rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-50 whitespace-nowrap cursor-pointer"
            >
              {sample.title}
            </button>
          ))}
        </div>

        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.pdf,image/png,image/jpeg,image/webp"
            className="sr-only"
            id="lesson-file-upload"
            onChange={(e) => {
              const file = e.target.files?.[0];
              void handleFileSelected(file);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            disabled={isBusy}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 text-sm font-semibold rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {extracting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Extracting text...</span>
              </>
            ) : (
              <>
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>Upload .txt / .pdf / image</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Status & Errors */}
      {uploadStatus && !uploadError && (
        <div
          role="status"
          className="mb-3 flex items-center gap-2 text-xs font-medium text-[var(--status-ok-text)] bg-[var(--status-ok-bg)] border border-[var(--status-ok-border)] rounded-lg px-3 py-2"
        >
          <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{uploadStatus}</span>
        </div>
      )}

      {(uploadError || errorMessage) && (
        <div
          role="alert"
          className="mb-3 flex items-center gap-2 text-sm font-medium text-[var(--status-err-text)] bg-[var(--status-err-bg)] border border-[var(--status-err-border)] rounded-lg px-4 py-3"
        >
          <span>{uploadError || errorMessage}</span>
        </div>
      )}

      {/* Textarea */}
      <div>
        <label htmlFor="lesson-source-textarea" className="sr-only">
          Lesson text
        </label>
        <textarea
          id="lesson-source-textarea"
          rows={8}
          value={sourceText}
          onChange={(e) => onChangeSourceText(e.target.value)}
          disabled={isBusy}
          placeholder="Paste a textbook passage, science explanation, history reading, or upload a page photo/PDF above..."
          className="hc-border w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 text-base text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] leading-relaxed resize-y"
        />
      </div>

      {/* Footer Actions */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 text-xs text-[var(--text-secondary)]">
          <span className="font-mono-tabular">{wordCount} words</span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1">
            <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Supports printed page photos &amp; PDFs</span>
          </span>
        </div>

        <button
          type="button"
          disabled={isBusy || sourceText.trim().length < 20}
          onClick={() => void onTransform(sourceText)}
          className="inline-flex items-center gap-2 min-h-[44px] px-6 py-2.5 text-sm font-semibold rounded-lg bg-[var(--accent-primary)] text-[var(--accent-on)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {transformStage === 'transforming' ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Adapting lesson for your profile...</span>
            </>
          ) : transformStage === 'verifying' ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Verifying factual accuracy...</span>
            </>
          ) : (
            <>
              <span>Adapt Lesson</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </>
          )}
        </button>
      </div>
    </section>
  );
}
