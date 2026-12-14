import { useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, Square, Volume2 } from 'lucide-react';
import type { SupportedLanguage } from '../types';

export interface WordToken {
  text: string;
  isWord: boolean;
  wordIndex: number;
  startChar: number;
  endChar: number;
}

export function tokenizeText(input: string): WordToken[] {
  const tokens: WordToken[] = [];
  const regex = /(\S+|\s+)/g;
  let match: RegExpExecArray | null;
  let wordIdx = 0;

  while ((match = regex.exec(input)) !== null) {
    const tokenText = match[0];
    const isWord = /\S/.test(tokenText);
    tokens.push({
      text: tokenText,
      isWord,
      wordIndex: isWord ? wordIdx++ : -1,
      startChar: match.index,
      endChar: match.index + tokenText.length,
    });
  }
  return tokens;
}

interface ReadAloudBarProps {
  text: string;
  language: SupportedLanguage;
  chunkKey: string;
  onWordHighlightChange: (wordIndex: number | null, activeWordText: string) => void;
  onSpeakingChange?: (speaking: boolean) => void;
}

const LANG_CODES: Record<SupportedLanguage, string> = {
  English: 'en-US',
  Tamil: 'ta-IN',
  Hindi: 'hi-IN',
};

export function ReadAloudBar({
  text,
  language,
  chunkKey,
  onWordHighlightChange,
  onSpeakingChange,
}: ReadAloudBarProps) {
  const [status, setStatus] = useState<'idle' | 'playing' | 'paused'>('idle');
  const [rate, setRate] = useState<number>(1.0);
  const [speechSupported] = useState<boolean>(
    () => typeof window !== 'undefined' && 'speechSynthesis' in window
  );

  const tokens = useMemo(() => tokenizeText(text), [text]);
  const wordsOnly = useMemo(() => tokens.filter((t) => t.isWord), [tokens]);

  const fallbackTimerRef = useRef<number | null>(null);
  const boundaryReceivedRef = useRef<boolean>(false);
  const fallbackWordPosRef = useRef<number>(0);

  const clearFallbackTimer = () => {
    if (fallbackTimerRef.current !== null) {
      window.clearInterval(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
  };

  const stopSpeech = () => {
    clearFallbackTimer();
    if (speechSupported) {
      window.speechSynthesis.cancel();
    }
    setStatus('idle');
    onWordHighlightChange(null, '');
    onSpeakingChange?.(false);
  };

  // Stop when chunk changes or component unmounts
  useEffect(() => {
    return () => {
      clearFallbackTimer();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      onWordHighlightChange(null, '');
      onSpeakingChange?.(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chunkKey]);

  const startFallbackHighlight = (startIdx: number, currentRate: number) => {
    clearFallbackTimer();
    fallbackWordPosRef.current = startIdx;
    const msPerWord = Math.round(370 / currentRate);
    fallbackTimerRef.current = window.setInterval(() => {
      if (boundaryReceivedRef.current) {
        clearFallbackTimer();
        return;
      }
      const idx = fallbackWordPosRef.current;
      if (idx < wordsOnly.length) {
        onWordHighlightChange(idx, wordsOnly[idx].text);
        fallbackWordPosRef.current = idx + 1;
      } else {
        clearFallbackTimer();
      }
    }, msPerWord);
  };

  const handlePlayOrResume = () => {
    if (!speechSupported) return;

    if (status === 'paused') {
      window.speechSynthesis.resume();
      setStatus('playing');
      onSpeakingChange?.(true);
      if (!boundaryReceivedRef.current) {
        startFallbackHighlight(fallbackWordPosRef.current, rate);
      }
      return;
    }

    window.speechSynthesis.cancel();
    clearFallbackTimer();
    boundaryReceivedRef.current = false;
    fallbackWordPosRef.current = 0;

    const utterance = new SpeechSynthesisUtterance(text);
    const targetLang = LANG_CODES[language] || 'en-US';
    utterance.lang = targetLang;
    utterance.rate = rate;

    const voices = window.speechSynthesis.getVoices();
    const exactVoice = voices.find(
      (v) => v.lang.toLowerCase() === targetLang.toLowerCase()
    );
    const prefixVoice = voices.find((v) =>
      v.lang.toLowerCase().startsWith(targetLang.slice(0, 2).toLowerCase())
    );
    if (exactVoice || prefixVoice) {
      utterance.voice = exactVoice || prefixVoice || null;
    }

    utterance.onboundary = (event: SpeechSynthesisEvent) => {
      if (typeof event.charIndex === 'number') {
        boundaryReceivedRef.current = true;
        clearFallbackTimer();
        const found = wordsOnly.find(
          (w) => event.charIndex >= w.startChar && event.charIndex < w.endChar
        ) || wordsOnly.find((w) => w.startChar >= event.charIndex);
        if (found) {
          fallbackWordPosRef.current = found.wordIndex;
          onWordHighlightChange(found.wordIndex, found.text);
        }
      }
    };

    utterance.onend = () => {
      clearFallbackTimer();
      setStatus('idle');
      onWordHighlightChange(null, '');
      onSpeakingChange?.(false);
    };

    utterance.onerror = () => {
      clearFallbackTimer();
      setStatus('idle');
      onWordHighlightChange(null, '');
      onSpeakingChange?.(false);
    };

    setStatus('playing');
    onSpeakingChange?.(true);
    if (wordsOnly.length > 0) {
      onWordHighlightChange(0, wordsOnly[0].text);
    }

    window.speechSynthesis.speak(utterance);

    // Start calibrated fallback timer if browser voice doesn't fire onboundary
    window.setTimeout(() => {
      if (!boundaryReceivedRef.current && window.speechSynthesis.speaking) {
        startFallbackHighlight(1, rate);
      }
    }, 450);
  };

  const handlePause = () => {
    if (!speechSupported) return;
    clearFallbackTimer();
    window.speechSynthesis.pause();
    setStatus('paused');
    onSpeakingChange?.(false);
  };

  if (!speechSupported) {
    return (
      <div className="text-xs text-[var(--text-secondary)]">
        Read aloud is not supported in this browser.
      </div>
    );
  }

  return (
    <div
      role="region"
      aria-label="Read aloud controls"
      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2.5"
    >
      <div className="flex items-center gap-2">
        <Volume2
          className="h-4 w-4 text-[var(--accent-primary)] shrink-0"
          aria-hidden="true"
        />
        <span className="text-xs font-semibold text-[var(--text-primary)] whitespace-nowrap mr-1">
          Read aloud ({language})
        </span>

        {status !== 'playing' ? (
          <button
            type="button"
            onClick={handlePlayOrResume}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 text-xs font-semibold rounded-md bg-[var(--accent-primary)] text-[var(--accent-on)] hover:bg-[var(--accent-primary-hover)] whitespace-nowrap cursor-pointer"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{status === 'paused' ? 'Resume' : 'Play'}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={handlePause}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 text-xs font-semibold rounded-md bg-[var(--accent-primary)] text-[var(--accent-on)] hover:bg-[var(--accent-primary-hover)] whitespace-nowrap cursor-pointer"
          >
            <Pause className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Pause</span>
          </button>
        )}

        {status !== 'idle' && (
          <button
            type="button"
            onClick={stopSpeech}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-semibold rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-canvas)] whitespace-nowrap cursor-pointer"
          >
            <Square className="h-3 w-3" aria-hidden="true" />
            <span>Stop</span>
          </button>
        )}
      </div>

      {/* Speed Control */}
      <div className="flex items-center gap-2.5">
        <label
          htmlFor={`speed-${chunkKey}`}
          className="text-xs font-medium text-[var(--text-secondary)] whitespace-nowrap"
        >
          Speed: <span className="font-mono-tabular text-[var(--text-primary)]">{rate.toFixed(2)}x</span>
        </label>
        <input
          id={`speed-${chunkKey}`}
          type="range"
          min={0.6}
          max={1.6}
          step={0.1}
          value={rate}
          onChange={(e) => {
            const nextRate = Number(e.target.value);
            setRate(nextRate);
            if (status === 'playing') {
              stopSpeech();
            }
          }}
          className="w-24 accent-[var(--accent-primary)] cursor-pointer"
        />
      </div>
    </div>
  );
}
