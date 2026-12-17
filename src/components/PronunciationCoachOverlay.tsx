import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Mic,
  Square,
  Volume2,
  Turtle,
  Play,
  X,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  ArrowRightLeft,
  Sparkles,
  Award,
  Sliders,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { WordItem } from '../types';
import { speakText, playSound } from '../utils/audio';
import { addXP, unlockBadge } from '../utils/gamification';
import {
  PronunciationScoreBreakdown,
  StoredWordPronunciation,
  evaluateWordPronunciation,
  generateNativeEnvelope,
  getWordPronunciationRecord,
  isWebSpeechSupported,
  saveWordPronunciationScore,
  splitIntoSyllables,
} from '../utils/pronunciationCoach';

interface PronunciationCoachOverlayProps {
  word: WordItem;
  words: WordItem[];
  soundEnabled: boolean;
  onClose: () => void;
  onSelectWord: (word: WordItem) => void;
  onXpEarned?: (amount: number) => void;
}

const LIVE_BAR_COUNT = 24;

export const PronunciationCoachOverlay: React.FC<PronunciationCoachOverlayProps> = ({
  word,
  words,
  soundEnabled,
  onClose,
  onSelectWord,
  onXpEarned,
}) => {
  const [accent, setAccent] = useState<'US' | 'UK'>('US');
  const [isPlayingNative, setIsPlayingNative] = useState(false);
  const [isComparingAB, setIsComparingAB] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [liveBars, setLiveBars] = useState<number[]>(() => new Array(LIVE_BAR_COUNT).fill(0.12));
  const [recordedAudioUrl, setRecordedAudioUrl] = useState<string | null>(null);
  const [isPlayingUserAudio, setIsPlayingUserAudio] = useState(false);
  const [scoreBreakdown, setScoreBreakdown] = useState<PronunciationScoreBreakdown | null>(null);
  const [savedRecord, setSavedRecord] = useState<StoredWordPronunciation | null>(() =>
    getWordPronunciationRecord(word.id)
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [manualFallbackText, setManualFallbackText] = useState('');
  const [aiTipData, setAiTipData] = useState<{
    phoneticBreakdown?: string;
    commonMistake?: string;
    practiceTip?: string;
  } | null>(null);
  const [loadingAiTip, setLoadingAiTip] = useState(false);

  const speechSupported = useMemo(() => isWebSpeechSupported(), []);
  const syllables = useMemo(() => splitIntoSyllables(word.word), [word.word]);
  const defaultNativeEnvelope = useMemo(() => generateNativeEnvelope(word.word), [word.word]);

  const currentIndex = useMemo(
    () => Math.max(0, words.findIndex((item) => item.id === word.id)),
    [words, word.id]
  );

  // Refs for Web Speech + Web Audio + MediaRecorder lifecycle
  const recognitionRef = useRef<any>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const energySamplesRef = useRef<number[]>([]);
  const voicedMsRef = useRef<number>(0);
  const lastFrameTimeRef = useRef<number>(0);
  const userAudioRef = useRef<HTMLAudioElement | null>(null);
  const recordedUrlRef = useRef<string | null>(null);
  const hasEvaluatedTurnRef = useRef<boolean>(false);

  const stopAudioCapture = useCallback((): Promise<string | null> => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }

    return new Promise((resolve) => {
      const recorder = mediaRecorderRef.current;
      if (recorder && recorder.state !== 'inactive') {
        recorder.onstop = () => {
          const blobType = recorder.mimeType || 'audio/webm';
          const blob = new Blob(audioChunksRef.current, { type: blobType });
          const nextUrl = blob.size > 0 ? URL.createObjectURL(blob) : null;
          if (recordedUrlRef.current) {
            URL.revokeObjectURL(recordedUrlRef.current);
          }
          recordedUrlRef.current = nextUrl;
          setRecordedAudioUrl(nextUrl);

          if (mediaStreamRef.current) {
            mediaStreamRef.current.getTracks().forEach((track) => track.stop());
            mediaStreamRef.current = null;
          }
          mediaRecorderRef.current = null;
          resolve(nextUrl);
        };
        try {
          recorder.stop();
        } catch {
          resolve(null);
        }
      } else {
        if (mediaStreamRef.current) {
          mediaStreamRef.current.getTracks().forEach((track) => track.stop());
          mediaStreamRef.current = null;
        }
        mediaRecorderRef.current = null;
        resolve(recordedUrlRef.current);
      }
    });
  }, []);

  const stopAllActiveSessions = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // Ignore stop race
      }
      recognitionRef.current = null;
    }
    stopAudioCapture();
    setIsListening(false);
    setLiveBars(new Array(LIVE_BAR_COUNT).fill(0.12));
  }, [stopAudioCapture]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopAllActiveSessions();
      if (recordedUrlRef.current) {
        URL.revokeObjectURL(recordedUrlRef.current);
        recordedUrlRef.current = null;
      }
    };
  }, [stopAllActiveSessions]);

  // Reset state when active word changes
  useEffect(() => {
    stopAllActiveSessions();
    setScoreBreakdown(null);
    setInterimTranscript('');
    setErrorMessage(null);
    setAiTipData(null);
    setManualFallbackText('');
    setSavedRecord(getWordPronunciationRecord(word.id));
    if (recordedUrlRef.current) {
      URL.revokeObjectURL(recordedUrlRef.current);
      recordedUrlRef.current = null;
    }
    setRecordedAudioUrl(null);
  }, [word.id, stopAllActiveSessions]);

  const finalizeEvaluation = useCallback(
    (alternatives: { transcript: string; confidence: number }[]) => {
      if (hasEvaluatedTurnRef.current) return;
      hasEvaluatedTurnRef.current = true;

      const breakdown = evaluateWordPronunciation({
        targetWord: word.word,
        rawAlternatives: alternatives,
        voicedDurationMs: voicedMsRef.current,
        energySamples: energySamplesRef.current,
      });

      setScoreBreakdown(breakdown);
      const updatedRecord = saveWordPronunciationScore(word.id, breakdown.similarityScore);
      setSavedRecord(updatedRecord);

      if (breakdown.similarityScore >= 85) {
        if (soundEnabled) playSound('fanfare');
        confetti({
          particleCount: 70,
          spread: 65,
          origin: { y: 0.6 },
        });
        unlockBadge('shadow_master');
        addXP(25);
        if (onXpEarned) onXpEarned(25);
      } else if (breakdown.similarityScore >= 60) {
        if (soundEnabled) playSound('correct');
        addXP(15);
        if (onXpEarned) onXpEarned(15);
      } else {
        if (soundEnabled) playSound('click');
        addXP(5);
        if (onXpEarned) onXpEarned(5);
      }
    },
    [word.id, word.word, soundEnabled, onXpEarned]
  );

  const startMicrophoneVisualizerAndRecorder = useCallback(async (): Promise<boolean> => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];
      energySamplesRef.current = [];
      voicedMsRef.current = 0;
      lastFrameTimeRef.current = performance.now();

      // MediaRecorder for side-by-side playback
      if (typeof MediaRecorder !== 'undefined') {
        const recorder = new MediaRecorder(stream);
        recorder.ondataavailable = (evt) => {
          if (evt.data && evt.data.size > 0) {
            audioChunksRef.current.push(evt.data);
          }
        };
        recorder.start(100);
        mediaRecorderRef.current = recorder;
      }

      // Web Audio AnalyserNode for real-time waveform & voiced duration measurement
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        audioContextRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        analyser.smoothingTimeConstant = 0.72;
        source.connect(analyser);

        const freqData = new Uint8Array(analyser.frequencyBinCount);
        const timeData = new Uint8Array(analyser.fftSize);

        const tick = () => {
          const now = performance.now();
          const dt = Math.min(100, Math.max(0, now - lastFrameTimeRef.current));
          lastFrameTimeRef.current = now;

          analyser.getByteFrequencyData(freqData);
          analyser.getByteTimeDomainData(timeData);

          let sumSq = 0;
          for (let i = 0; i < timeData.length; i++) {
            const norm = (timeData[i] - 128) / 128;
            sumSq += norm * norm;
          }
          const rms = Math.sqrt(sumSq / timeData.length);

          if (rms > 0.022) {
            voicedMsRef.current += dt;
            energySamplesRef.current.push(rms);
          } else if (voicedMsRef.current > 0 && energySamplesRef.current.length > 0) {
            energySamplesRef.current.push(rms * 0.5);
          }

          const nextBars: number[] = [];
          for (let b = 0; b < LIVE_BAR_COUNT; b++) {
            const binIdx = Math.min(freqData.length - 1, Math.floor((b / LIVE_BAR_COUNT) * (freqData.length * 0.85)));
            const level = freqData[binIdx] / 255;
            nextBars.push(Math.max(0.12, Math.min(1, Number((level * 1.15).toFixed(2)))));
          }
          setLiveBars(nextBars);

          rafRef.current = requestAnimationFrame(tick);
        };

        rafRef.current = requestAnimationFrame(tick);
      }

      return true;
    } catch (err) {
      console.warn('Microphone access error:', err);
      setErrorMessage('Mikrofon icazəsi verilmədi və ya səs girişi tapılmadı. Brauzer icazəsini yoxlayın.');
      return false;
    }
  }, []);

  const handleStartCoachingAttempt = useCallback(async () => {
    if (isListening) {
      // Stop manually
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
      await stopAudioCapture();
      setIsListening(false);
      return;
    }

    setErrorMessage(null);
    setInterimTranscript('');
    setScoreBreakdown(null);
    hasEvaluatedTurnRef.current = false;

    const SpeechRec =
      (window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: any }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setErrorMessage(
        'Brauzeriniz Web Speech API (SpeechRecognition) dəstəkləmir. Canlı səs müqayisəsi üçün Chrome və ya Edge istifadə edin, yaxud aşağıdakı simulyasiya sahəsindən yoxlayın.'
      );
      return;
    }

    const micStarted = await startMicrophoneVisualizerAndRecorder();
    if (!micStarted) return;

    const recognition = new SpeechRec();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 5;
    recognition.lang = accent === 'UK' ? 'en-GB' : 'en-US';
    recognitionRef.current = recognition;

    let latestInterim = '';

    recognition.onresult = (event: any) => {
      let interim = '';
      const finalAlternatives: { transcript: string; confidence: number }[] = [];

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        if (res.isFinal) {
          for (let a = 0; a < res.length; a++) {
            finalAlternatives.push({
              transcript: res[a].transcript || '',
              confidence: typeof res[a].confidence === 'number' ? res[a].confidence : 0,
            });
          }
        } else {
          interim += res[0]?.transcript || '';
        }
      }

      if (interim) {
        latestInterim = interim;
        setInterimTranscript(interim);
      }

      if (finalAlternatives.length > 0) {
        setInterimTranscript(finalAlternatives[0].transcript);
        stopAudioCapture().then(() => {
          setIsListening(false);
          setLiveBars(new Array(LIVE_BAR_COUNT).fill(0.12));
          finalizeEvaluation(finalAlternatives);
        });
      }
    };

    recognition.onerror = (evt: any) => {
      const code = evt?.error || '';
      stopAudioCapture().then(() => {
        setIsListening(false);
        setLiveBars(new Array(LIVE_BAR_COUNT).fill(0.12));
      });

      if (code === 'no-speech') {
        setErrorMessage('Səs aşkarlanmadı. Mikrofona bir qədər yaxın danışaraq sözü aydın tələffüz edin.');
      } else if (code === 'not-allowed' || code === 'service-not-allowed') {
        setErrorMessage('Mikrofon və ya nitq tanıma icazəsi bloklanıb. Brauzer ünvan sətrindən icazə verin.');
      } else if (code !== 'aborted') {
        setErrorMessage(`Nitq tanıma xətası (${code || 'naməlum'}). Yenidən cəhd edin.`);
      }
    };

    recognition.onend = () => {
      if (!hasEvaluatedTurnRef.current && latestInterim.trim().length > 0) {
        stopAudioCapture().then(() => {
          setIsListening(false);
          setLiveBars(new Array(LIVE_BAR_COUNT).fill(0.12));
          finalizeEvaluation([{ transcript: latestInterim.trim(), confidence: 0.82 }]);
        });
      } else {
        stopAudioCapture().then(() => {
          setIsListening(false);
          setLiveBars(new Array(LIVE_BAR_COUNT).fill(0.12));
        });
      }
    };

    try {
      setIsListening(true);
      if (soundEnabled) playSound('click');
      recognition.start();
    } catch (e) {
      await stopAudioCapture();
      setIsListening(false);
      setErrorMessage('Nitq tanıma sessiyası başladıla bilmədi. Yenidən cəhd edin.');
    }
  }, [accent, finalizeEvaluation, isListening, soundEnabled, startMicrophoneVisualizerAndRecorder, stopAudioCapture]);

  const handlePlayNative = useCallback(
    async (slow: boolean = false) => {
      if (isPlayingNative) return;
      setIsPlayingNative(true);
      await speakText(word.word, slow, accent);
      setIsPlayingNative(false);
    },
    [accent, isPlayingNative, word.word]
  );

  const handlePlayUserRecording = useCallback(() => {
    if (!recordedAudioUrl || !userAudioRef.current) return;
    userAudioRef.current.currentTime = 0;
    setIsPlayingUserAudio(true);
    userAudioRef.current.play().catch(() => setIsPlayingUserAudio(false));
  }, [recordedAudioUrl]);

  // Sequential A/B Comparison: Native voice -> short pause -> User's recorded voice
  const handleSequentialCompare = useCallback(async () => {
    if (!recordedAudioUrl || isComparingAB) return;
    setIsComparingAB(true);
    setIsPlayingNative(true);
    await speakText(word.word, false, accent);
    setIsPlayingNative(false);

    window.setTimeout(() => {
      if (userAudioRef.current) {
        userAudioRef.current.currentTime = 0;
        setIsPlayingUserAudio(true);
        userAudioRef.current
          .play()
          .catch(() => {
            setIsPlayingUserAudio(false);
            setIsComparingAB(false);
          });
      } else {
        setIsComparingAB(false);
      }
    }, 320);
  }, [accent, isComparingAB, recordedAudioUrl, word.word]);

  const handleFetchAiArticulationTip = useCallback(async () => {
    if (loadingAiTip) return;
    setLoadingAiTip(true);
    try {
      const res = await fetch('/api/gemini/pronunciation-guide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          word: word.word,
          sentence: word.example || `${word.word} is used in daily communication.`,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setAiTipData(data);
      } else {
        setErrorMessage(data.error || 'Əlavə artikulyasiya təlimatı alına bilmədi.');
      }
    } catch {
      setErrorMessage('Serverlə əlaqə zamanı xəta baş verdi.');
    } finally {
      setLoadingAiTip(false);
    }
  }, [loadingAiTip, word.example, word.word]);

  const handleManualFallbackSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (!manualFallbackText.trim()) return;
      hasEvaluatedTurnRef.current = false;
      finalizeEvaluation([{ transcript: manualFallbackText.trim(), confidence: 0.86 }]);
    },
    [finalizeEvaluation, manualFallbackText]
  );

  const handleStepWord = useCallback(
    (direction: -1 | 1) => {
      if (words.length === 0) return;
      const nextIdx = (currentIndex + direction + words.length) % words.length;
      onSelectWord(words[nextIdx]);
    },
    [currentIndex, onSelectWord, words]
  );

  // Keyboard shortcuts inside overlay: Escape to close, R for native audio
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') {
        if (e.key === 'Escape') onClose();
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key.toLowerCase() === 'r') {
        e.preventDefault();
        handlePlayNative(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePlayNative, onClose]);

  // SVG circular gauge geometry
  const gaugeRadius = 52;
  const gaugeCircumference = 2 * Math.PI * gaugeRadius;
  const activeScore = scoreBreakdown?.similarityScore ?? 0;
  const gaugeDashOffset =
    gaugeCircumference - (Math.max(0, Math.min(100, activeScore)) / 100) * gaugeCircumference;

  const gaugeStrokeClass = !scoreBreakdown
    ? 'stroke-slate-700'
    : scoreBreakdown.verdict === 'excellent'
    ? 'stroke-emerald-400'
    : scoreBreakdown.verdict === 'good'
    ? 'stroke-amber-400'
    : 'stroke-rose-400';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pronunciation-coach-title"
    >
      <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-5xl w-full shadow-2xl overflow-hidden my-auto">
        {/* Top Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 sm:px-7 py-4 border-b border-slate-800 bg-slate-900">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
              <Mic className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 id="pronunciation-coach-title" className="text-base sm:text-lg font-bold text-white truncate">
                Pronunciation Coach & Similarity Score
              </h2>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span>Web Speech API + Akustik Dalğa Müqayisəsi</span>
                {savedRecord && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-emerald-400 font-semibold">
                      Rekord: %{savedRecord.bestScore} ({savedRecord.attempts} cəhd)
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleStepWord(-1)}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
              title="Əvvəlki söz"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <select
              value={word.id}
              onChange={(e) => {
                const next = words.find((w) => w.id === Number(e.target.value));
                if (next) onSelectWord(next);
              }}
              aria-label="Məşq ediləcək sözü seçin"
              className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-200 max-w-[180px] sm:max-w-[220px] truncate focus:outline-none focus:border-amber-500"
            >
              {words.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.word} — {item.az}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => handleStepWord(1)}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
              title="Növbəti söz"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onClose}
              className="ml-1 p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
              title="Bağla [Esc]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Two-Zone Sandbox Layout (Interactive Stage + Similarity Score Overlay Deck) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch divide-y lg:divide-y-0 lg:divide-x divide-slate-800 max-h-[82vh] overflow-y-auto">
          {/* LEFT ZONE: Interactive Native vs User Stage (7 cols) */}
          <div className="lg:col-span-7 p-5 sm:p-7 flex flex-col justify-between space-y-6 bg-slate-900">
            {/* Word Metadata & Accent Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                {word.level && <span className="font-semibold text-amber-400">{word.level}</span>}
                {word.partOfSpeech && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="italic text-slate-300">{word.partOfSpeech}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{syllables.length} heca</span>
                {word.category && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{word.category}</span>
                  </>
                )}
              </div>

              {/* US / UK Interactive Segmented Toggle */}
              <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-950 border border-slate-800">
                <button
                  type="button"
                  onClick={() => setAccent('US')}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    accent === 'US'
                      ? 'bg-amber-500 text-slate-950 font-bold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  US Tələffüz
                </button>
                <button
                  type="button"
                  onClick={() => setAccent('UK')}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    accent === 'UK'
                      ? 'bg-amber-500 text-slate-950 font-bold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  UK Tələffüz
                </button>
              </div>
            </div>

            {/* Target Word Focal Display */}
            <div className="py-2 text-center space-y-2.5">
              <h3
                className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight"
                style={{ textWrap: 'balance' }}
              >
                {word.word}
              </h3>

              <div className="flex flex-wrap items-center justify-center gap-3 text-sm">
                {word.phonetic && (
                  <span className="font-mono text-amber-400 font-semibold">{word.phonetic}</span>
                )}
                {syllables.length > 1 && (
                  <>
                    <span className="text-slate-600" aria-hidden="true">
                      /
                    </span>
                    <span className="font-mono text-slate-300 tracking-wide">
                      {syllables.join(' · ')}
                    </span>
                  </>
                )}
              </div>

              <p className="text-sm sm:text-base font-medium text-slate-300 pt-0.5">{word.az}</p>

              {/* Step 1: Native Reference Playback Buttons */}
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-3">
                <button
                  type="button"
                  onClick={() => handlePlayNative(false)}
                  disabled={isPlayingNative}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <Volume2 className="w-4 h-4 text-amber-400" />
                  <span>{isPlayingNative ? 'Səsləndirilir...' : 'Native Dinlə (1.0x) [R]'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handlePlayNative(true)}
                  disabled={isPlayingNative}
                  className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <Turtle className="w-4 h-4 text-amber-400" />
                  <span>Yavaş (0.7x)</span>
                </button>
              </div>
            </div>

            {/* Live Microphone & Acoustic Envelope Stage */}
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 font-semibold text-slate-300">
                  {isListening && (
                    <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse shrink-0" />
                  )}
                  <span>
                    {isListening
                      ? `Mikrofon aktivdir (${accent}) — sözü aydın tələffüz edin...`
                      : 'Səs Dalğası və Canlı Nitq Müqayisəsi'}
                  </span>
                </div>
                <span className="font-mono tabular-nums text-slate-400">
                  {scoreBreakdown
                    ? `${scoreBreakdown.voicedDurationMs} ms / ~${scoreBreakdown.expectedDurationMs} ms`
                    : `${accent === 'UK' ? 'en-GB' : 'en-US'}`}
                </span>
              </div>

              {/* 24-Bar Live / Comparative Waveform */}
              <div className="space-y-2">
                <div
                  className="h-16 flex items-end justify-between gap-1 px-2 py-2 rounded-lg bg-slate-900/90 border border-slate-800/80"
                  aria-label="Səs dalğası indikatoru"
                >
                  {(isListening
                    ? liveBars
                    : scoreBreakdown
                    ? scoreBreakdown.userEnvelope
                    : defaultNativeEnvelope
                  ).map((val, idx) => {
                    const heightPct = Math.max(12, Math.round(val * 100));
                    const nativeRefVal = defaultNativeEnvelope[idx] || 0.2;
                    return (
                      <div key={idx} className="flex-1 h-full flex items-end justify-center relative">
                        {/* Subtle native reference ghost marker when showing recorded result */}
                        {!isListening && scoreBreakdown && (
                          <div
                            className="w-full rounded-sm bg-slate-700/45 absolute bottom-0 inset-x-0"
                            style={{ height: `${Math.max(12, Math.round(nativeRefVal * 100))}%` }}
                            title="Native ritm profili"
                          />
                        )}
                        <div
                          className={`w-full rounded-sm transition-transform duration-150 relative z-10 ${
                            isListening
                              ? 'bg-amber-400'
                              : scoreBreakdown
                              ? scoreBreakdown.verdict === 'excellent'
                                ? 'bg-emerald-400'
                                : scoreBreakdown.verdict === 'good'
                                ? 'bg-amber-400'
                                : 'bg-rose-400'
                              : 'bg-slate-700'
                          }`}
                          style={{ height: `${heightPct}%` }}
                        />
                      </div>
                    );
                  })}
                </div>

                {interimTranscript && (
                  <div className="flex items-center justify-between text-xs px-1">
                    <span className="text-slate-400">Eşidilən nitq:</span>
                    <span className="font-mono font-semibold text-amber-300">
                      "{interimTranscript}"
                    </span>
                  </div>
                )}
              </div>

              {/* Primary Speak & Compare Controls */}
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleStartCoachingAttempt}
                  className={`flex items-center gap-2 px-5 py-3 rounded-xl font-bold text-xs sm:text-sm transition-all active:scale-95 whitespace-nowrap shrink-0 ${
                    isListening
                      ? 'bg-rose-500 hover:bg-rose-400 text-white shadow-lg shadow-rose-500/20'
                      : 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-lg shadow-amber-500/20'
                  }`}
                >
                  {isListening ? (
                    <>
                      <Square className="w-4 h-4 fill-current" />
                      <span>Dayandır & Xalı Hesabla</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-4 h-4" />
                      <span>Mikrofona De & Müqayisə Et</span>
                    </>
                  )}
                </button>

                {recordedAudioUrl && (
                  <>
                    <button
                      type="button"
                      onClick={handlePlayUserRecording}
                      disabled={isPlayingUserAudio}
                      className="flex items-center gap-1.5 px-3.5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-emerald-300 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>{isPlayingUserAudio ? 'Oxunur...' : 'Sənin Səsin'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleSequentialCompare}
                      disabled={isComparingAB}
                      className="flex items-center gap-1.5 px-3.5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                      title="Əvvəl Native tələffüzü, dərhal sonra isə sənin səsini səsləndirir"
                    >
                      <ArrowRightLeft className="w-3.5 h-3.5 text-amber-400" />
                      <span>{isComparingAB ? 'Müqayisə edilir...' : 'Native → Sən'}</span>
                    </button>
                  </>
                )}
              </div>

              {errorMessage && (
                <div className="flex items-start gap-2 rounded-lg bg-rose-950/40 border border-rose-500/30 px-3 py-2 text-xs text-rose-300">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* Fallback input if browser lacks Web Speech API */}
              {!speechSupported && (
                <form onSubmit={handleManualFallbackSubmit} className="pt-2 border-t border-slate-800 space-y-2">
                  <label className="block text-xs text-slate-400">
                    Brauzerdə Web Speech API aktiv deyil — tələffüz simulyasiyası üçün eşitdiyiniz/dediyiniz formanı daxil edin:
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={manualFallbackText}
                      onChange={(e) => setManualFallbackText(e.target.value)}
                      placeholder={`Məsələn: ${word.word}`}
                      className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs whitespace-nowrap shrink-0"
                    >
                      Xalı Yoxla
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Articulation Hint & Optional AI Deep Guide */}
            <div className="space-y-3 pt-1 border-t border-slate-800/80">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-300">
                  Artikulyasiya Məsləhəti
                </span>
                <button
                  type="button"
                  onClick={handleFetchAiArticulationTip}
                  disabled={loadingAiTip}
                  className="flex items-center gap-1.5 text-xs font-semibold text-amber-400 hover:text-amber-300 transition-colors whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{loadingAiTip ? 'Yüklənir...' : 'Detallı Fərdi Təhlil Al'}</span>
                </button>
              </div>

              <p className="text-xs text-slate-400 leading-relaxed">
                {scoreBreakdown?.articulationHint ||
                  'Əvvəlcə Native 1.0x və 0.7x sürətlərini dinləyin, sonra mikrofona tək sözü aydın səslə deyin.'}
              </p>

              {aiTipData && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-xs">
                  {aiTipData.phoneticBreakdown && (
                    <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
                      <span className="text-slate-400 block mb-0.5">Vurğu Sxemi</span>
                      <span className="font-mono font-bold text-amber-400">
                        {aiTipData.phoneticBreakdown}
                      </span>
                    </div>
                  )}
                  {aiTipData.commonMistake && (
                    <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
                      <span className="text-slate-400 block mb-0.5">Tipik Xəta</span>
                      <span className="text-rose-300">{aiTipData.commonMistake}</span>
                    </div>
                  )}
                  {aiTipData.practiceTip && (
                    <div className="sm:col-span-2 bg-slate-950 border border-slate-800 rounded-lg p-3 text-slate-300">
                      <strong className="text-white">Dodaq və Dil Mövqeyi:</strong> {aiTipData.practiceTip}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT ZONE: 'Similarity Score' UI Overlay Deck (5 cols) */}
          <div className="lg:col-span-5 p-5 sm:p-7 bg-slate-950/70 flex flex-col justify-between space-y-6">
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-amber-400" />
                  <span>Similarity Score Overlay</span>
                </h4>
                {scoreBreakdown && (
                  <button
                    type="button"
                    onClick={handleStartCoachingAttempt}
                    className="flex items-center gap-1 text-xs font-semibold text-amber-400 hover:text-amber-300 whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Yenidən Ölç</span>
                  </button>
                )}
              </div>

              {/* Radial Similarity Gauge Card */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col items-center text-center space-y-3">
                <div className="relative w-32 h-32 flex items-center justify-center">
                  <svg className="w-32 h-32 -rotate-90" viewBox="0 0 120 120">
                    <circle
                      cx="60"
                      cy="60"
                      r={gaugeRadius}
                      fill="none"
                      strokeWidth="9"
                      className="stroke-slate-800"
                    />
                    <circle
                      cx="60"
                      cy="60"
                      r={gaugeRadius}
                      fill="none"
                      strokeWidth="9"
                      strokeLinecap="round"
                      strokeDasharray={gaugeCircumference}
                      strokeDashoffset={gaugeDashOffset}
                      className={`${gaugeStrokeClass} transition-all duration-300`}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-3xl font-extrabold text-white font-mono tabular-nums">
                      {scoreBreakdown ? `${scoreBreakdown.similarityScore}%` : '—'}
                    </span>
                    <span className="text-[11px] text-slate-400">Similarity</span>
                  </div>
                </div>

                {/* Explicit Text + Icon State Signaling (Never Color Alone) */}
                {scoreBreakdown ? (
                  <div className="space-y-1.5">
                    <div
                      className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                        scoreBreakdown.verdict === 'excellent'
                          ? 'text-emerald-400'
                          : scoreBreakdown.verdict === 'good'
                          ? 'text-amber-400'
                          : 'text-rose-400'
                      }`}
                    >
                      {scoreBreakdown.verdict === 'excellent' ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                      ) : scoreBreakdown.verdict === 'good' ? (
                        <Award className="w-4 h-4 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                      )}
                      <span>{scoreBreakdown.verdictLabel}</span>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      {scoreBreakdown.feedbackTip}
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 max-w-xs leading-relaxed">
                    «Mikrofona De & Müqayisə Et» düyməsini sıxıb <strong className="text-slate-200">{word.word}</strong> sözünü tələffüz edin — sistem səsinizi native tələffüzlə müqayisə edərək oxşarlıq xalını hesablayacaq.
                  </p>
                )}
              </div>

              {/* 3 Quantitative Sub-Scores */}
              <div className="space-y-3">
                {[
                  {
                    label: 'Fonetik və Hərf Uyğunluğu',
                    value: scoreBreakdown?.phoneticScore ?? 0,
                  },
                  {
                    label: 'Nitq Tanıma Əminliyi (ASR)',
                    value: scoreBreakdown?.confidenceScore ?? 0,
                  },
                  {
                    label: 'Heca və Ritm Balansı',
                    value: scoreBreakdown?.rhythmScore ?? 0,
                  },
                ].map((metric) => (
                  <div key={metric.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-300">{metric.label}</span>
                      <span className="font-mono tabular-nums font-bold text-white">
                        {scoreBreakdown ? `${metric.value}%` : '—'}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          !scoreBreakdown
                            ? 'bg-slate-700'
                            : metric.value >= 82
                            ? 'bg-emerald-400'
                            : metric.value >= 60
                            ? 'bg-amber-400'
                            : 'bg-rose-400'
                        }`}
                        style={{ width: `${scoreBreakdown ? metric.value : 0}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Character-by-Character Alignment Breakdown */}
              {scoreBreakdown && (
                <div className="space-y-2.5 pt-2 border-t border-slate-800">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-300">Hərf / Səs Diaqnostikası</span>
                    <span className="text-[11px] text-slate-400 font-mono">
                      ✓ Dəqiq · ≈ Yaxın · × Fərqli
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {scoreBreakdown.charAlignment.map((item, idx) => (
                      <div
                        key={`${item.targetChar}-${idx}`}
                        className={`min-w-[30px] px-1.5 py-1.5 rounded-lg border text-center font-mono ${
                          item.status === 'exact'
                            ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
                            : item.status === 'close'
                            ? 'bg-amber-500/10 border-amber-500/35 text-amber-300'
                            : 'bg-rose-500/10 border-rose-500/35 text-rose-300'
                        }`}
                        title={
                          item.status === 'exact'
                            ? `Dəqiq uyğunluq: ${item.targetChar}`
                            : item.status === 'close'
                            ? `Yaxın səs (${item.spokenChar})`
                            : `Fərqli və ya buraxılıb (${item.spokenChar})`
                        }
                      >
                        <div className="text-sm font-bold leading-none">{item.targetChar}</div>
                        <div className="text-[10px] opacity-85 mt-1 leading-none">
                          {item.status === 'exact' ? '✓' : item.status === 'close' ? '≈' : '×'}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Spoken Transcript & Ranked Alternatives */}
                  <div className="pt-2 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between text-slate-300">
                      <span>Tanınan söz:</span>
                      <span className="font-mono font-bold text-white">
                        "{scoreBreakdown.spokenTranscript || '—'}"
                      </span>
                    </div>

                    {scoreBreakdown.alternatives.length > 1 && (
                      <div className="text-[11px] text-slate-400 leading-relaxed">
                        <span>Alternativ hipotezlər: </span>
                        {scoreBreakdown.alternatives.slice(1).map((alt, i) => (
                          <React.Fragment key={`${alt.transcript}-${i}`}>
                            {i > 0 && <span aria-hidden="true"> · </span>}
                            <span className="font-mono text-slate-300">
                              {alt.transcript} ({alt.similarity}%)
                            </span>
                          </React.Fragment>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Footer Summary inside Right Deck */}
            <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
              <span>
                Söz {currentIndex + 1} / {words.length}
              </span>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                Məşqçini Bağla
              </button>
            </div>
          </div>
        </div>

        {/* Hidden Audio Element for Recorded Voice Playback */}
        {recordedAudioUrl && (
          <audio
            ref={userAudioRef}
            src={recordedAudioUrl}
            onEnded={() => {
              setIsPlayingUserAudio(false);
              setIsComparingAB(false);
            }}
            className="hidden"
          />
        )}
      </div>
    </div>
  );
};
