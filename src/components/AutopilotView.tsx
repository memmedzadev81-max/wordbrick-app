import React, { useState, useMemo, useCallback, useEffect } from 'react';
import {
  Play,
  Volume2,
  CheckCircle2,
  ArrowRight,
  RotateCcw,
  Sparkles,
  BookOpen,
  Mic,
  Award,
  Lightbulb,
  Clock,
  Layers,
  Send,
  AlertTriangle,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { WordItem, LearningMode } from '../types';
import { speakText, playSound } from '../utils/audio';
import { updateCard, getTodayDateString } from '../utils/leitner';
import { addXP } from '../utils/gamification';
import { recordStudyActivity } from '../utils/activityTracker';
import { getWordFamily, getMicroGrammarRule } from '../utils/wordFamily';
import { getMnemonicHint } from '../utils/sentenceExamples';

interface AutopilotViewProps {
  words: WordItem[];
  onUpdateWord: (word: WordItem) => void;
  onSelectMode: (mode: LearningMode) => void;
  onOpenPronunciationCoach?: (word: WordItem) => void;
  soundEnabled: boolean;
  onXpEarned?: (amount: number) => void;
}

type LessonPhase = 'intro' | 'review' | 'discover' | 'cloze' | 'compose' | 'complete';

function maskTargetInSentence(sentence: string, target: string): string {
  const escaped = target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`\\b${escaped}\\w*`, 'i');
  if (regex.test(sentence)) {
    return sentence.replace(regex, '______');
  }
  return `${sentence} (______ )`;
}

export const AutopilotView: React.FC<AutopilotViewProps> = ({
  words,
  onUpdateWord,
  onSelectMode,
  onOpenPronunciationCoach,
  soundEnabled,
  onXpEarned,
}) => {
  const todayStr = useMemo(() => getTodayDateString(), []);
  const [phase, setPhase] = useState<LessonPhase>('intro');
  const [sessionSeed, setSessionSeed] = useState(0);

  // Build balanced 5-minute lesson deck
  const lessonPlan = useMemo(() => {
    const dueSorted = [...words].sort((a, b) => {
      const aDue = a.next_review <= todayStr ? 0 : 1;
      const bDue = b.next_review <= todayStr ? 0 : 1;
      if (aDue !== bDue) return aDue - bDue;
      return (b.wrong || 0) - (a.wrong || 0) || a.box - b.box;
    });

    const offset = (sessionSeed * 3) % Math.max(1, dueSorted.length);
    const rotated = [...dueSorted.slice(offset), ...dueSorted.slice(0, offset)];

    const reviewWords = rotated.slice(0, Math.min(3, rotated.length));
    const reviewIdSet = new Set(reviewWords.map((w) => w.id));

    const newCandidates = words.filter(
      (w) => !reviewIdSet.has(w.id) && (w.box === 1 || (w.correct === 0 && w.wrong === 0))
    );
    const fallbackPool = words.filter((w) => !reviewIdSet.has(w.id));
    const discoverWords = (newCandidates.length >= 2 ? newCandidates : fallbackPool).slice(
      0,
      Math.min(2, fallbackPool.length)
    );

    const clozeWords = [...reviewWords.slice(0, 2), ...discoverWords.slice(0, 1)].slice(0, 3);
    const composeWord = discoverWords[0] || reviewWords[0] || words[0];

    return {
      reviewWords,
      discoverWords,
      clozeWords,
      composeWord,
    };
  }, [words, todayStr, sessionSeed]);

  // Step states
  const [reviewIdx, setReviewIdx] = useState(0);
  const [reviewFlipped, setReviewFlipped] = useState(false);

  const [discoverIdx, setDiscoverIdx] = useState(0);

  const [clozeIdx, setClozeIdx] = useState(0);
  const [clozeChoice, setClozeChoice] = useState<string | null>(null);
  const [clozeIsCorrect, setClozeIsCorrect] = useState<boolean | null>(null);

  const [userSentence, setUserSentence] = useState('');
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [sentenceEvalResult, setSentenceEvalResult] = useState<{
    isCorrect: boolean;
    score: number;
    improved: string;
    feedbackAz: string;
  } | null>(null);

  const [secondsElapsed, setSecondsElapsed] = useState(0);
  const [sessionXp, setSessionXp] = useState(0);

  useEffect(() => {
    if (phase === 'intro' || phase === 'complete') return;
    const timer = window.setInterval(() => {
      setSecondsElapsed((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase]);

  const awardPoints = useCallback(
    (xp: number, wordCount = 1) => {
      addXP(xp);
      recordStudyActivity({ wordsStudied: wordCount, xpEarned: xp });
      setSessionXp((s) => s + xp);
      if (onXpEarned) onXpEarned(xp);
    },
    [onXpEarned]
  );

  const startLesson = useCallback(() => {
    setReviewIdx(0);
    setReviewFlipped(false);
    setDiscoverIdx(0);
    setClozeIdx(0);
    setClozeChoice(null);
    setClozeIsCorrect(null);
    setUserSentence('');
    setSentenceEvalResult(null);
    setSecondsElapsed(0);
    setSessionXp(0);
    setPhase(lessonPlan.reviewWords.length > 0 ? 'review' : 'discover');
    if (soundEnabled) playSound('click');
  }, [lessonPlan.reviewWords.length, soundEnabled]);

  const handleReviewAnswer = useCallback(
    (isCorrect: boolean) => {
      const target = lessonPlan.reviewWords[reviewIdx];
      if (!target) return;

      onUpdateWord(updateCard(target, isCorrect));
      awardPoints(isCorrect ? 12 : 5, 1);
      if (soundEnabled) playSound(isCorrect ? 'correct' : 'wrong');

      setReviewFlipped(false);
      if (reviewIdx < lessonPlan.reviewWords.length - 1) {
        setReviewIdx((i) => i + 1);
      } else if (lessonPlan.discoverWords.length > 0) {
        setPhase('discover');
      } else {
        setPhase('cloze');
      }
    },
    [lessonPlan.reviewWords, lessonPlan.discoverWords.length, reviewIdx, onUpdateWord, awardPoints, soundEnabled]
  );

  const handleDiscoverNext = useCallback(() => {
    const target = lessonPlan.discoverWords[discoverIdx];
    if (target) {
      onUpdateWord(updateCard(target, true));
      awardPoints(10, 1);
      if (soundEnabled) playSound('correct');
    }

    if (discoverIdx < lessonPlan.discoverWords.length - 1) {
      setDiscoverIdx((i) => i + 1);
    } else if (lessonPlan.clozeWords.length > 0) {
      setPhase('cloze');
    } else {
      setPhase('compose');
    }
  }, [lessonPlan.discoverWords, lessonPlan.clozeWords.length, discoverIdx, onUpdateWord, awardPoints, soundEnabled]);

  const activeClozeWord = lessonPlan.clozeWords[clozeIdx];
  const clozeOptions = useMemo(() => {
    if (!activeClozeWord) return [];
    const distractors = words
      .filter((w) => w.id !== activeClozeWord.id)
      .map((v) => ({ v, r: Math.random() })).sort((a, b) => a.r - b.r).map(({ v }) => v)
      .slice(0, 3)
      .map((w) => w.word);
    return [activeClozeWord.word, ...distractors].sort((a, b) => a.localeCompare(b));
  }, [activeClozeWord, words]);

  const handleClozeSelect = useCallback(
    (choice: string) => {
      if (!activeClozeWord || clozeChoice !== null) return;
      const correct = choice.toLowerCase() === activeClozeWord.word.toLowerCase();
      setClozeChoice(choice);
      setClozeIsCorrect(correct);
      onUpdateWord(updateCard(activeClozeWord, correct));
      awardPoints(correct ? 15 : 5, 1);
      if (soundEnabled) playSound(correct ? 'correct' : 'wrong');
    },
    [activeClozeWord, clozeChoice, onUpdateWord, awardPoints, soundEnabled]
  );

  const handleClozeNext = useCallback(() => {
    setClozeChoice(null);
    setClozeIsCorrect(null);
    if (clozeIdx < lessonPlan.clozeWords.length - 1) {
      setClozeIdx((i) => i + 1);
    } else {
      setPhase('compose');
    }
  }, [clozeIdx, lessonPlan.clozeWords.length]);

  const handleEvaluateCompose = useCallback(async () => {
    const target = lessonPlan.composeWord;
    if (!target || !userSentence.trim() || isEvaluating) return;
    setIsEvaluating(true);

    try {
      const res = await fetch('/api/gemini/evaluate-sentence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          word: target.word,
          wordAz: target.az,
          userSentence: userSentence.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSentenceEvalResult({
          isCorrect: !!data.isCorrect,
          score: Number(data.score) || 85,
          improved: data.improved || userSentence.trim(),
          feedbackAz: data.feedbackAz || 'Cümlə qeydə alındı.',
        });
      } else {
        throw new Error('fallback');
      }
    } catch {
      const includesWord = userSentence
        .toLowerCase()
        .includes(target.word.toLowerCase().slice(0, Math.min(4, target.word.length)));
      setSentenceEvalResult({
        isCorrect: includesWord,
        score: includesWord ? 86 : 55,
        improved: userSentence.trim(),
        feedbackAz: includesWord
          ? `Əla! «${target.word}» sözünü öz cümlənizdə uğurla işlətdiniz.`
          : `Növbəti cəhddə «${target.word}» sözünü cümləyə daxil etməyə çalışın.`,
      });
    } finally {
      setIsEvaluating(false);
    }
  }, [lessonPlan.composeWord, userSentence, isEvaluating]);

  const handleFinishLesson = useCallback(() => {
    awardPoints(50, 1);
    recordStudyActivity({ focusMinutes: Math.max(1, Math.round(secondsElapsed / 60)), sessionsCompleted: 1 });
    setPhase('complete');
    if (soundEnabled) playSound('fanfare');
    confetti({ particleCount: 110, spread: 85, origin: { y: 0.55 } });
  }, [awardPoints, secondsElapsed, soundEnabled]);

  const progressSteps = [
    { id: 'review', label: '1. Təkrar (3 söz)' },
    { id: 'discover', label: '2. Yeni Kəşf (2 söz)' },
    { id: 'cloze', label: '3. Kontekst (3 cümlə)' },
    { id: 'compose', label: '4. Aktiv Cümlə' },
  ];

  const activeStepIdx = progressSteps.findIndex((s) => s.id === phase);
  const minsFormatted = `${String(Math.floor(secondsElapsed / 60)).padStart(2, '0')}:${String(
    secondsElapsed % 60
  ).padStart(2, '0')}`;

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-amber-400" />
            <span>5 Dəqiqəlik Avtopilot Dərs</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Menyular arasında vaxt itirmədən ardıcıl gündəlik təkrar, yeni söz kəşfi və aktiv cümlə məşqi.
          </p>
        </div>

        {phase !== 'intro' && phase !== 'complete' && (
          <div className="flex items-center gap-3 font-mono tabular-nums text-xs">
            <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300">
              <Clock className="w-3.5 h-3.5 text-amber-400" />
              {minsFormatted}
            </span>
            <span className="px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 font-bold">
              +{sessionXp} XP
            </span>
          </div>
        )}
      </div>

      {/* Stepper Strip */}
      {phase !== 'intro' && phase !== 'complete' && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {progressSteps.map((step, i) => {
            const isCurrent = step.id === phase;
            const isDone = activeStepIdx > i;
            return (
              <div
                key={step.id}
                className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-colors ${
                  isCurrent
                    ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold'
                    : isDone
                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                    : 'bg-slate-900 border-slate-800 text-slate-500'
                }`}
              >
                {isDone && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                <span className="truncate">{step.label}</span>
              </div>
            );
          })}
        </div>
      )}

      {/* PHASE 0: INTRO */}
      {phase === 'intro' && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
            <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-1">
              <div className="font-bold text-amber-400">01. Sürətli Təkrar</div>
              <p className="text-slate-400">
                Vaxtı çatmış {lessonPlan.reviewWords.length} prioritet sözü yenidən xatırla.
              </p>
            </div>
            <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-1">
              <div className="font-bold text-sky-400">02. Yeni Kəşf</div>
              <p className="text-slate-400">
                {lessonPlan.discoverWords.length} yeni sözün Söz Ailəsi və qrammatikasını öyrən.
              </p>
            </div>
            <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-1">
              <div className="font-bold text-emerald-400">03. Kontekst Testi</div>
              <p className="text-slate-400">
                Cümlə içində boşluqları dolduraraq mənimsəməni yoxla.
              </p>
            </div>
            <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-1">
              <div className="font-bold text-orange-400">04. Aktiv Cümlə</div>
              <p className="text-slate-400">
                1 cümlə qur və bitirdikdə +50 Bonus XP qazan.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-800">
            <div className="text-xs text-slate-400">
              Bugünkü paket: <strong className="text-white">{lessonPlan.reviewWords.map((w) => w.word).join(', ')}</strong>
              {lessonPlan.discoverWords.length > 0 && (
                <> · Yeni: <strong className="text-amber-300">{lessonPlan.discoverWords.map((w) => w.word).join(', ')}</strong></>
              )}
            </div>

            <button
              type="button"
              onClick={startLesson}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm shadow-lg shadow-amber-500/20 transition-transform active:scale-95 whitespace-nowrap shrink-0"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Avtopilot Dərsi Başlat</span>
            </button>
          </div>
        </div>
      )}

      {/* PHASE 1: REVIEW */}
      {phase === 'review' && lessonPlan.reviewWords[reviewIdx] && (() => {
        const w = lessonPlan.reviewWords[reviewIdx];
        const grammar = getMicroGrammarRule(w);
        return (
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-5">
            <div className="flex items-center justify-between text-xs text-slate-400 font-mono">
              <span>Mərhələ 1 · Təkrar {reviewIdx + 1} / {lessonPlan.reviewWords.length}</span>
              <span>Qutu {w.box} · {w.level || 'Ümumi'}</span>
            </div>

            <div className="text-center py-6 space-y-3">
              <h3 className="text-4xl font-extrabold text-white tracking-tight">{w.word}</h3>
              {w.phonetic && <p className="text-sm font-mono text-amber-400">{w.phonetic}</p>}
              <div className="flex items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => speakText(w.word)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-xs font-bold border border-amber-500/30"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>Səsləndir</span>
                </button>
                {onOpenPronunciationCoach && (
                  <button
                    type="button"
                    onClick={() => onOpenPronunciationCoach(w)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-300 text-xs font-bold border border-slate-700"
                  >
                    <Mic className="w-4 h-4" />
                    <span>Tələffüzü Yoxla</span>
                  </button>
                )}
              </div>
            </div>

            {!reviewFlipped ? (
              <button
                type="button"
                onClick={() => {
                  setReviewFlipped(true);
                  if (soundEnabled) playSound('flip');
                }}
                className="w-full py-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm border border-slate-700"
              >
                Mənanı və Nümunəni Göstər
              </button>
            ) : (
              <div className="space-y-4 pt-3 border-t border-slate-800">
                <div>
                  <div className="text-xs text-amber-400 font-bold mb-0.5">Azərbaycanca:</div>
                  <p className="text-xl font-bold text-white">{w.az}</p>
                </div>
                <div className="bg-slate-950 rounded-xl p-3.5 border border-slate-800 space-y-1">
                  <p className="text-sm text-slate-200">{w.example}</p>
                  <p className="text-xs text-slate-400 italic">{w.example_az}</p>
                </div>
                <div className="bg-slate-950 rounded-xl p-3 border border-slate-800 text-xs space-y-1">
                  <div className="font-bold text-sky-400">{grammar.title}</div>
                  <p className="text-slate-300">{grammar.ruleAz}</p>
                </div>
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => handleReviewAnswer(false)}
                    className="py-3 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 font-bold text-xs"
                  >
                    Çətin idi · Yenidən Təkrarla
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReviewAnswer(true)}
                    className="py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs"
                  >
                    Bilirəm · Növbəti
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* PHASE 2: DISCOVER */}
      {phase === 'discover' && lessonPlan.discoverWords[discoverIdx] && (() => {
        const w = lessonPlan.discoverWords[discoverIdx];
        const family = getWordFamily(w);
        const grammar = getMicroGrammarRule(w);
        const mnemonic = getMnemonicHint(w);
        return (
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-5">
            <div className="flex items-center justify-between text-xs text-slate-400 font-mono">
              <span>Mərhələ 2 · Yeni Söz Kəşfi {discoverIdx + 1} / {lessonPlan.discoverWords.length}</span>
              <span>{w.partOfSpeech || 'noun'} · {w.level || 'B1'}</span>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
              <div>
                <h3 className="text-3xl font-extrabold text-white">{w.word}</h3>
                <p className="text-sm font-mono text-amber-400">{w.phonetic}</p>
                <p className="text-lg font-bold text-emerald-300 mt-1">{w.az}</p>
              </div>
              <button
                type="button"
                onClick={() => speakText(w.word)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shrink-0"
              >
                <Volume2 className="w-4 h-4" />
                <span>Dinlə</span>
              </button>
            </div>

            {/* Word Family Grid */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-amber-400" />
                <span>Söz Ailəsi (Word Family)</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
                  <span className="text-slate-500 block text-[11px]">İsim (Noun)</span>
                  <strong className="text-slate-100">{family.noun || '—'}</strong>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
                  <span className="text-slate-500 block text-[11px]">Feil (Verb)</span>
                  <strong className="text-slate-100">{family.verb || '—'}</strong>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
                  <span className="text-slate-500 block text-[11px]">Sifət (Adj)</span>
                  <strong className="text-slate-100">{family.adj || '—'}</strong>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
                  <span className="text-slate-500 block text-[11px]">Zərf (Adv)</span>
                  <strong className="text-slate-100">{family.adv || '—'}</strong>
                </div>
              </div>
            </div>

            {/* Mnemonic & Grammar */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-3.5 space-y-1">
                <div className="font-bold text-amber-300 flex items-center gap-1.5">
                  <Lightbulb className="w-3.5 h-3.5" />
                  <span>Yaddaş İpucu</span>
                </div>
                <p className="text-slate-200 leading-relaxed">{mnemonic}</p>
              </div>
              <div className="bg-sky-500/10 border border-sky-500/20 rounded-xl p-3.5 space-y-1">
                <div className="font-bold text-sky-300 flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>{grammar.title}</span>
                </div>
                <p className="text-slate-200 leading-relaxed">{grammar.ruleAz}</p>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={handleDiscoverNext}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs"
              >
                <span>Yadda Saxladım, Davam Et</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        );
      })()}

      {/* PHASE 3: CONTEXTUAL CLOZE */}
      {phase === 'cloze' && activeClozeWord && (() => {
        const masked = maskTargetInSentence(
          activeClozeWord.example || `We rely on ${activeClozeWord.word} in daily work.`,
          activeClozeWord.word
        );
        const grammar = getMicroGrammarRule(activeClozeWord);

        return (
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-5">
            <div className="flex items-center justify-between text-xs text-slate-400 font-mono">
              <span>Mərhələ 3 · Kontekstual Boşluq {clozeIdx + 1} / {lessonPlan.clozeWords.length}</span>
              <span>İpucu: {activeClozeWord.az}</span>
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-xl p-5 space-y-2">
              <p className="text-lg sm:text-xl font-bold text-white leading-relaxed">{masked}</p>
              <p className="text-xs text-slate-400 italic">{activeClozeWord.example_az}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {clozeOptions.map((opt) => {
                const isPicked = clozeChoice === opt;
                const isAnswer = opt.toLowerCase() === activeClozeWord.word.toLowerCase();
                let btnClass = 'bg-slate-800/80 border-slate-700 text-slate-200 hover:border-amber-500/50';
                if (clozeChoice !== null) {
                  if (isAnswer) {
                    btnClass = 'bg-emerald-500/20 border-emerald-500 text-emerald-300 font-bold';
                  } else if (isPicked) {
                    btnClass = 'bg-rose-500/20 border-rose-500 text-rose-300';
                  } else {
                    btnClass = 'bg-slate-900 border-slate-800 text-slate-500';
                  }
                }
                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={clozeChoice !== null}
                    onClick={() => handleClozeSelect(opt)}
                    className={`p-3.5 rounded-xl border text-sm text-left transition-colors ${btnClass}`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>

            {clozeChoice !== null && (
              <div className="space-y-3 pt-2 border-t border-slate-800">
                {!clozeIsCorrect && (
                  <div className="bg-rose-500/10 border border-rose-500/25 rounded-xl p-3.5 text-xs space-y-1">
                    <div className="font-bold text-rose-300 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Mikro-Qrammatika Düzəlişi: {grammar.title}</span>
                    </div>
                    <p className="text-slate-200">{grammar.ruleAz}</p>
                    <p className="font-mono text-amber-300">{grammar.commonMistake}</p>
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleClozeNext}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs"
                  >
                    <span>Növbəti Addım</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* PHASE 4: ACTIVE SENTENCE COMPOSE */}
      {phase === 'compose' && lessonPlan.composeWord && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="text-xs text-slate-400 font-mono">
            Mərhələ 4 · Son Tapşırıq: Öz Cümləni Qur
          </div>

          <div className="space-y-1">
            <h3 className="text-xl font-bold text-white">
              «<span className="text-amber-400">{lessonPlan.composeWord.word}</span>» ({lessonPlan.composeWord.az}) sözünü işlədərək 1 qısa İngilis cümləsi yazın:
            </h3>
            <p className="text-xs text-slate-400">
              Nümunə: {lessonPlan.composeWord.example}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={userSentence}
              onChange={(e) => setUserSentence(e.target.value)}
              placeholder={`Məs: We should ${lessonPlan.composeWord.word}...`}
              className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
            />
            <button
              type="button"
              onClick={handleEvaluateCompose}
              disabled={!userSentence.trim() || isEvaluating}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold text-xs border border-slate-700 disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <Send className="w-4 h-4" />
              <span>{isEvaluating ? 'Yoxlanılır...' : 'Cümləni Yoxla'}</span>
            </button>
          </div>

          {sentenceEvalResult && (
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className={sentenceEvalResult.isCorrect ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}>
                  {sentenceEvalResult.feedbackAz}
                </span>
                <span className="font-mono font-bold text-white">Bal: {sentenceEvalResult.score}/100</span>
              </div>
              {sentenceEvalResult.improved && (
                <p className="text-slate-300">
                  <strong className="text-sky-400">Təkmil forma:</strong> {sentenceEvalResult.improved}
                </p>
              )}
            </div>
          )}

          <div className="flex items-center justify-between pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={handleFinishLesson}
              className="text-xs text-slate-400 hover:text-white underline"
            >
              Yazmadan dərsi tamamla
            </button>
            <button
              type="button"
              onClick={handleFinishLesson}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs"
            >
              <Award className="w-4 h-4" />
              <span>Dərsi Bitir (+50 XP)</span>
            </button>
          </div>
        </div>
      )}

      {/* COMPLETE */}
      {phase === 'complete' && (
        <div className="bg-slate-900/90 border border-emerald-500/40 rounded-2xl p-8 text-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center mx-auto">
            <Award className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h3 className="text-2xl font-extrabold text-white">Bugünkü 5 Dəqiqəlik Avtopilot Tamamlandı!</h3>
            <p className="text-xs text-slate-300 font-mono tabular-nums">
              Müddət: {minsFormatted} · Qazanılan XP: +{sessionXp} XP
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setSessionSeed((s) => s + 1);
                setPhase('intro');
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Yeni 5 Dəqiqəlik Tur</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectMode('dashboard')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs border border-slate-700"
            >
              <span>Analitikaya Bax</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
