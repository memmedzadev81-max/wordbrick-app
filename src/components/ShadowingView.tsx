import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { 
  Mic, 
  Square, 
  Play, 
  RotateCcw, 
  Volume2, 
  Turtle, 
  CheckCircle2, 
  Sparkles, 
  HelpCircle,
  Headphones,
  Award,
  CircleDot,
  Radio,
  Check,
  AlertCircle
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { WordItem } from '../types';
import { speakText, playSound, VoiceRecorder } from '../utils/audio';
import { SpeechEvaluator, PronunciationResult } from '../utils/speechRecognition';
import { addXP, unlockBadge } from '../utils/gamification';
import { getWordPronunciationRecord } from '../utils/pronunciationCoach';

interface ShadowingViewProps {
  words: WordItem[];
  selectedWord?: WordItem;
  onSelectWord: (word: WordItem) => void;
  onOpenPronunciationCoach?: (word: WordItem) => void;
  soundEnabled: boolean;
  onXpEarned?: (amount: number) => void;
}

export const ShadowingView: React.FC<ShadowingViewProps> = ({
  words,
  selectedWord,
  onSelectWord,
  onOpenPronunciationCoach,
  soundEnabled,
  onXpEarned,
}) => {
  const currentWord = selectedWord || words[0];
  const targetSentence = currentWord?.example || `${currentWord?.word} is an essential concept.`;
  const targetSentenceAz = currentWord?.example_az || currentWord?.az;

  const wordsById = useMemo(() => {
    const map = new Map<number, WordItem>();
    for (let i = 0; i < words.length; i++) {
      map.set(words[i].id, words[i]);
    }
    return map;
  }, [words]);

  const wordSelectOptions = useMemo(
    () =>
      words.map((w) => ({
        id: w.id,
        label: `${w.word} (${w.az.slice(0, 20)}...)`,
      })),
    [words]
  );

  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1);
  const [completedCircles, setCompletedCircles] = useState<[boolean, boolean, boolean]>([false, false, false]);

  const [isPlayingNative, setIsPlayingNative] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordedAudioUrl, setRecordedAudioUrl] = useState<string | null>(null);
  const [, setIsPlayingRecorded] = useState(false);

  // Live Speech Recognition assessment
  const [isListeningSpeech, setIsListeningSpeech] = useState(false);
  const [speechResult, setSpeechResult] = useState<PronunciationResult | null>(null);
  const [speechError, setSpeechError] = useState<string | null>(null);

  const [aiGuide, setAiGuide] = useState<any | null>(null);
  const [loadingAiGuide, setLoadingAiGuide] = useState(false);

  const recorderRef = useRef<VoiceRecorder | null>(null);
  const recordedAudioRef = useRef<HTMLAudioElement | null>(null);
  const speechEvaluatorRef = useRef<SpeechEvaluator | null>(null);

  useEffect(() => {
    recorderRef.current = new VoiceRecorder();
    speechEvaluatorRef.current = new SpeechEvaluator();
    return () => {
      recorderRef.current?.cleanup();
      speechEvaluatorRef.current?.stop();
    };
  }, []);

  const handleWordSelect = useCallback((word: WordItem) => {
    speechEvaluatorRef.current?.stop();
    if (isRecording) {
      recorderRef.current?.stop();
      setIsRecording(false);
    }
    setIsListeningSpeech(false);
    onSelectWord(word);
    setCurrentStep(1);
    setCompletedCircles([false, false, false]);
    setRecordedAudioUrl(null);
    setSpeechResult(null);
    setSpeechError(null);
    setAiGuide(null);
  }, [isRecording, onSelectWord]);

  const handleSelectChange = useCallback((e: React.ChangeEvent<HTMLSelectElement>) => {
    const found = wordsById.get(Number(e.target.value));
    if (found) handleWordSelect(found);
  }, [wordsById, handleWordSelect]);

  const handlePlayNative = useCallback(async (slow: boolean = false) => {
    setIsPlayingNative(true);
    await speakText(targetSentence, slow);
    setIsPlayingNative(false);
  }, [targetSentence]);

  const handleToggleCircle = useCallback((index: number) => {
    setCompletedCircles((prev) => {
      const updated: [boolean, boolean, boolean] = [...prev];
      updated[index] = !updated[index];

      if (soundEnabled) playSound('click');

      if (updated[0] && updated[1] && updated[2]) {
        if (soundEnabled) playSound('fanfare');
        confetti({
          particleCount: 70,
          spread: 60,
          origin: { y: 0.6 },
        });
        addXP(25);
        if (onXpEarned) onXpEarned(25);
      }
      return updated;
    });
  }, [soundEnabled, onXpEarned]);

  // Live Speech Recognition Evaluation
  const handleStartSpeechEvaluation = async () => {
    if (!speechEvaluatorRef.current) return;
    setIsListeningSpeech(true);
    setSpeechResult(null);
    setSpeechError(null);

    try {
      const result = await speechEvaluatorRef.current.listenAndEvaluate(targetSentence);
      setSpeechResult(result);

      if (result.accuracy >= 80) {
        if (soundEnabled) playSound('fanfare');
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 },
        });
        unlockBadge('shadow_master');
        addXP(30);
        if (onXpEarned) onXpEarned(30);
      } else {
        if (soundEnabled) playSound('correct');
        addXP(15);
        if (onXpEarned) onXpEarned(15);
      }

      // Automatically complete Step 3 circle
      const updated: [boolean, boolean, boolean] = [...completedCircles];
      updated[2] = true;
      setCompletedCircles(updated);
    } catch (err: any) {
      console.warn('Speech recognition error:', err);
      setSpeechError(err.message || 'Mikrofon xətası baş verdi.');
    } finally {
      setIsListeningSpeech(false);
    }
  };

  // Microphone Audio Recording
  const handleStartRecording = async () => {
    if (!recorderRef.current) return;
    setSpeechError(null);
    const ok = await recorderRef.current.start();
    if (ok) {
      setIsRecording(true);
      setRecordedAudioUrl(null);
      if (soundEnabled) playSound('click');
    } else {
      setSpeechError('Mikrofon icazəsi verilmədi və ya cihaz tapılmadı.');
    }
  };

  const handleStopRecording = async () => {
    if (!recorderRef.current) return;
    const url = await recorderRef.current.stop();
    setIsRecording(false);
    setRecordedAudioUrl(url);
    if (soundEnabled) playSound('correct');

    const updated: [boolean, boolean, boolean] = [...completedCircles];
    updated[2] = true;
    setCompletedCircles(updated);
  };

  const handlePlayRecorded = () => {
    if (!recordedAudioUrl) return;
    if (recordedAudioRef.current) {
      recordedAudioRef.current.currentTime = 0;
      recordedAudioRef.current.play();
      setIsPlayingRecorded(true);
    }
  };

  // AI Pronunciation Guide
  const handleFetchAiGuide = async () => {
    if (!currentWord) return;
    setLoadingAiGuide(true);
    try {
      const res = await fetch('/api/gemini/pronunciation-guide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          word: currentWord.word,
          sentence: targetSentence,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setAiGuide(data);
      } else {
        setSpeechError(data.error || 'Tələffüz rəyi alına bilmədi.');
      }
    } catch (err) {
      console.error(err);
      setSpeechError('Serverlə əlaqə zamanı xəta baş verdi.');
    } finally {
      setLoadingAiGuide(false);
    }
  };

  if (!currentWord) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <p className="text-slate-400 text-sm">Kölgələmə məşqi üçün əvvəlcə lüğətə söz əlavə edin.</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      {/* Top Header Card */}
      <div className="bg-slate-800/80 rounded-2xl p-6 border border-slate-700/80 shadow-xl mb-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
                Kölgə Üsulu (Shadowing + Canlı Qiymətləndirmə)
              </span>
              <span className="text-xs text-slate-400">Danışıq, intonasiya və dəqiqlik xalı</span>
            </div>

            <div className="flex items-center gap-3">
              <h2 className="text-2xl font-bold text-white">
                {currentWord?.word}
              </h2>
              {currentWord?.phonetic && (
                <span className="font-mono text-sm text-amber-400">
                  {currentWord.phonetic}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-0.5">Məna: {currentWord?.az}</p>
          </div>

          <select
            value={currentWord?.id}
            onChange={handleSelectChange}
            className="bg-slate-900 border border-slate-700 text-slate-200 text-sm rounded-xl px-3 py-2 focus:outline-none focus:border-indigo-500 font-medium"
          >
            {wordSelectOptions.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* 3-Circle Repetition Counter */}
        <div className="mt-6 pt-4 border-t border-slate-700/60 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Təkrar Sayğacı:
            </span>
            <div className="flex items-center gap-2">
              {[0, 1, 2].map((idx) => (
                <button
                  key={idx}
                  onClick={() => handleToggleCircle(idx)}
                  className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs transition-all duration-200 ${
                    completedCircles[idx]
                      ? 'bg-emerald-500 text-slate-950 scale-105 shadow-md shadow-emerald-500/30'
                      : 'bg-slate-900 text-slate-500 border border-slate-700 hover:border-slate-500'
                  }`}
                  title={`${idx + 1}-ci təkrarı tamamlandı kimi qeyd et`}
                >
                  {completedCircles[idx] ? '✓' : idx + 1}
                </button>
              ))}
            </div>
            <span className="text-xs text-slate-400">
              ({completedCircles.filter(Boolean).length} / 3 məşq)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenPronunciationCoach && currentWord && (
              <button
                type="button"
                onClick={() => onOpenPronunciationCoach(currentWord)}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap shrink-0"
              >
                <Mic className="w-3.5 h-3.5" />
                <span>
                  Pronunciation Coach
                  {getWordPronunciationRecord(currentWord.id)
                    ? ` (%${getWordPronunciationRecord(currentWord.id)?.bestScore})`
                    : ''}
                </span>
              </button>
            )}

            <button
              onClick={handleFetchAiGuide}
              disabled={loadingAiGuide}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 text-xs font-semibold transition-colors border border-indigo-500/20 whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{loadingAiGuide ? 'Məsləhətlər yüklənir...' : 'Azərbaycanlılar üçün Tələffüz Məsləhəti'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* 3 Steps Navigation */}
      <div className="grid grid-cols-3 gap-2 sm:gap-4 mb-6">
        <button
          onClick={() => setCurrentStep(1)}
          className={`p-3.5 rounded-xl border text-left transition-all ${
            currentStep === 1
              ? 'bg-indigo-500/15 border-indigo-500 text-white shadow-lg shadow-indigo-950/40'
              : 'bg-slate-800/40 border-slate-700/60 text-slate-400 hover:text-slate-200'
          }`}
        >
          <div className="text-xs font-bold text-indigo-400 mb-1">Mərhələ 1</div>
          <div className="text-sm font-semibold flex items-center gap-1.5">
            <Turtle className="w-4 h-4 text-amber-400" />
            <span>Yavaş Dinlə</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1 hidden sm:block">Vurğu və ritmi qavrayın</p>
        </button>

        <button
          onClick={() => setCurrentStep(2)}
          className={`p-3.5 rounded-xl border text-left transition-all ${
            currentStep === 2
              ? 'bg-indigo-500/15 border-indigo-500 text-white shadow-lg shadow-indigo-950/40'
              : 'bg-slate-800/40 border-slate-700/60 text-slate-400 hover:text-slate-200'
          }`}
        >
          <div className="text-xs font-bold text-indigo-400 mb-1">Mərhələ 2</div>
          <div className="text-sm font-semibold flex items-center gap-1.5">
            <Headphones className="w-4 h-4 text-blue-400" />
            <span>Birlikdə Oxu</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1 hidden sm:block">Səslə eyni anda tələffüz</p>
        </button>

        <button
          onClick={() => setCurrentStep(3)}
          className={`p-3.5 rounded-xl border text-left transition-all ${
            currentStep === 3
              ? 'bg-indigo-500/15 border-indigo-500 text-white shadow-lg shadow-indigo-950/40'
              : 'bg-slate-800/40 border-slate-700/60 text-slate-400 hover:text-slate-200'
          }`}
        >
          <div className="text-xs font-bold text-indigo-400 mb-1">Mərhələ 3</div>
          <div className="text-sm font-semibold flex items-center gap-1.5">
            <Mic className="w-4 h-4 text-rose-400" />
            <span>Tək De & Xal Al</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1 hidden sm:block">Canlı nitq qiymətləndirməsi</p>
        </button>
      </div>

      {/* Target Sentence Display Card */}
      <div className="bg-slate-800/90 rounded-2xl p-6 sm:p-8 border border-slate-700 shadow-2xl space-y-6 text-center">
        <div className="space-y-3">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Kölgələmə Cümləsi
          </span>
          <h3 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight leading-snug">
            "{targetSentence}"
          </h3>
          {targetSentenceAz && (
            <p className="text-sm sm:text-base text-slate-400 italic">
              {targetSentenceAz}
            </p>
          )}
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          {currentStep === 1 && (
            <button
              onClick={() => {
                handlePlayNative(true);
                handleToggleCircle(0);
              }}
              disabled={isPlayingNative}
              className="flex items-center gap-2 px-6 py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm shadow-lg shadow-amber-500/20 active:scale-95 transition-all"
            >
              <Turtle className="w-5 h-5 text-slate-950" />
              <span>{isPlayingNative ? 'Oxunur...' : 'Yavaş Sürətlə Dinlə (0.7x)'}</span>
            </button>
          )}

          {currentStep === 2 && (
            <button
              onClick={() => {
                handlePlayNative(false);
                handleToggleCircle(1);
              }}
              disabled={isPlayingNative}
              className="flex items-center gap-2 px-6 py-3.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-bold text-sm shadow-lg shadow-indigo-500/20 active:scale-95 transition-all"
            >
              <Volume2 className="w-5 h-5" />
              <span>{isPlayingNative ? 'Oxunur (Birlikdə deyin)...' : 'Normal Sürətlə Oxu (Birlikdə De)'}</span>
            </button>
          )}

          {currentStep === 3 && (
            <div className="flex flex-col sm:flex-row items-center gap-3">
              {/* Live Speech Recognition Button */}
              <button
                onClick={handleStartSpeechEvaluation}
                disabled={isListeningSpeech}
                className={`flex items-center gap-2 px-6 py-3.5 rounded-xl text-white font-bold text-sm shadow-lg transition-all active:scale-95 ${
                  isListeningSpeech
                    ? 'bg-emerald-600 animate-pulse'
                    : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-emerald-500/20'
                }`}
              >
                <Sparkles className="w-5 h-5" />
                <span>{isListeningSpeech ? 'Dinləyirəm... Cümləni deyin!' : 'Mikrofona De & Dəqiqliyi Ölç'}</span>
              </button>

              {/* Or manual record voice */}
              {!isRecording ? (
                <button
                  onClick={handleStartRecording}
                  className="flex items-center gap-2 px-4 py-3.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white text-xs font-semibold"
                >
                  <Mic className="w-4 h-4 text-rose-400" />
                  <span>Səsimi Yaz (Audio)</span>
                </button>
              ) : (
                <button
                  onClick={handleStopRecording}
                  className="flex items-center gap-2 px-4 py-3.5 rounded-xl bg-slate-100 hover:bg-white text-slate-950 text-xs font-bold animate-pulse"
                >
                  <Square className="w-4 h-4 text-rose-600 fill-current" />
                  <span>Saxla</span>
                </button>
              )}

              {recordedAudioUrl && (
                <div className="flex items-center gap-2 bg-slate-900 px-3 py-2 rounded-xl border border-slate-700">
                  <button
                    onClick={handlePlayRecorded}
                    className="text-xs font-bold text-emerald-400 hover:text-emerald-300 flex items-center gap-1"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Öz Səsim</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Speech Recognition Result Report */}
        {speechResult && (
          <div className="mt-4 p-5 rounded-2xl bg-slate-900/90 border border-emerald-500/40 text-left space-y-3 animate-fade-in">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Canlı Nitq Tanıma Nəticəsi:
              </span>
              <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-bold text-sm">
                <Award className="w-4 h-4" />
                <span>%{speechResult.accuracy} Dəqiqlik</span>
              </div>
            </div>

            {/* Word Chips */}
            <div className="flex flex-wrap items-center gap-2 py-2">
              {speechResult.matchedTokens.map((token, i) => (
                <span
                  key={i}
                  className={`px-2.5 py-1 rounded-lg text-sm font-semibold flex items-center gap-1 ${
                    token.matched
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                  }`}
                  title={token.matched ? 'Düzgün tələffüz edildi' : 'Bu söz aydın tələffüz edilmədi'}
                >
                  {token.matched ? <Check className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
                  <span>{token.targetWord}</span>
                </span>
              ))}
            </div>

            <p className="text-xs text-slate-300 pt-1">
              💬 <strong>Eşidilən mətn:</strong> "{speechResult.transcript}"
            </p>
            <p className="text-xs text-amber-300">
              💡 {speechResult.feedbackMessage}
            </p>
          </div>
        )}

        {speechError && (
          <p className="text-xs text-rose-400 mt-2">{speechError}</p>
        )}

        {recordedAudioUrl && (
          <audio
            ref={recordedAudioRef}
            src={recordedAudioUrl}
            onEnded={() => setIsPlayingRecorded(false)}
            className="hidden"
          />
        )}
      </div>

      {/* AI Pronunciation Advice Card */}
      {aiGuide && (
        <div className="mt-6 rounded-2xl bg-indigo-950/30 border border-indigo-500/30 p-5 space-y-3">
          <div className="flex items-center gap-2 text-indigo-400 font-bold text-sm">
            <Sparkles className="w-4 h-4" />
            <span>Tələffüz üzrə Fərdi Təlimat (Azərbaycanlılar üçün):</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {aiGuide.phoneticBreakdown && (
              <div className="bg-slate-900/70 p-3 rounded-lg border border-slate-800">
                <span className="text-slate-400 block mb-0.5">Heca və Vurğu:</span>
                <span className="font-mono text-amber-400 font-bold text-sm">{aiGuide.phoneticBreakdown}</span>
              </div>
            )}
            {aiGuide.commonMistake && (
              <div className="bg-slate-900/70 p-3 rounded-lg border border-slate-800">
                <span className="text-slate-400 block mb-0.5">Tez-tez Edilən Səhv:</span>
                <span className="text-rose-300 font-medium">{aiGuide.commonMistake}</span>
              </div>
            )}
          </div>

          {aiGuide.practiceTip && (
            <p className="text-xs text-slate-300 bg-slate-900/50 p-3 rounded-lg border border-slate-800">
              💡 <strong>Dodaq və Dil Mövqeyi:</strong> {aiGuide.practiceTip}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
