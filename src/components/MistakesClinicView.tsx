import React, { useState, useMemo, useCallback } from 'react';
import {
  Stethoscope,
  Volume2,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ArrowRight,
  RotateCcw,
  BookOpen,
} from 'lucide-react';
import { WordItem, LearningMode } from '../types';
import { CONFUSABLE_PAIRS, ConfusablePair } from '../data/confusablesAndRoots';
import { getMicroGrammarRule } from '../utils/wordFamily';
import { speakText, playSound } from '../utils/audio';
import { updateCard } from '../utils/leitner';
import { addXP } from '../utils/gamification';
import { recordStudyActivity } from '../utils/activityTracker';

interface MistakesClinicViewProps {
  words: WordItem[];
  onUpdateWord: (word: WordItem) => void;
  onSelectModeWithWord: (mode: LearningMode, word: WordItem) => void;
  soundEnabled: boolean;
  onXpEarned?: (amount: number) => void;
}

export const MistakesClinicView: React.FC<MistakesClinicViewProps> = ({
  words,
  onUpdateWord,
  onSelectModeWithWord,
  soundEnabled,
  onXpEarned,
}) => {
  const [activeTab, setActiveTab] = useState<'notebook' | 'confusables'>('notebook');

  // Tab 1: Mistake Notebook Recovery Drill
  const [drillActive, setDrillActive] = useState<boolean>(false);
  const [drillIdx, setDrillIdx] = useState<number>(0);
  const [drillInput, setDrillInput] = useState<string>('');
  const [drillResult, setDrillResult] = useState<'correct' | 'wrong' | null>(null);

  // Tab 2: Confusable Pairs Quiz
  const [confusableQuizMode, setConfusableQuizMode] = useState<boolean>(false);
  const [quizIdx, setQuizIdx] = useState<number>(0);
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [quizScore, setQuizScore] = useState<number>(0);

  const mistakeWords = useMemo(() => {
    const list = words.filter((w) => (w.wrong || 0) > 0);
    return [...list].sort((a, b) => {
      const rateA = (a.wrong || 0) / Math.max(1, (a.correct || 0) + (a.wrong || 0));
      const rateB = (b.wrong || 0) / Math.max(1, (b.correct || 0) + (b.wrong || 0));
      if ((b.wrong || 0) !== (a.wrong || 0)) return (b.wrong || 0) - (a.wrong || 0);
      return rateB - rateA;
    });
  }, [words]);

  const safeDrillIdx = mistakeWords.length > 0 ? Math.min(drillIdx, mistakeWords.length - 1) : 0;
  const currentDrillWord = mistakeWords[safeDrillIdx];

  const handleCheckDrill = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (!currentDrillWord || drillResult !== null) return;
      const isOk =
        drillInput.trim().toLowerCase() === currentDrillWord.word.trim().toLowerCase();
      setDrillResult(isOk ? 'correct' : 'wrong');

      const updated = updateCard(currentDrillWord, isOk);
      onUpdateWord(updated);

      if (isOk) {
        if (soundEnabled) playSound('correct');
        addXP(15);
        recordStudyActivity({ wordsStudied: 1, xpEarned: 15 });
        onXpEarned?.(15);
      } else if (soundEnabled) {
        playSound('wrong');
      }
    },
    [currentDrillWord, drillResult, drillInput, onUpdateWord, soundEnabled, onXpEarned]
  );

  const handleNextDrill = useCallback(() => {
    setDrillInput('');
    setDrillResult(null);
    if (safeDrillIdx + 1 < mistakeWords.length) {
      setDrillIdx((i) => i + 1);
    } else {
      setDrillIdx(0);
      setDrillActive(false);
    }
  }, [safeDrillIdx, mistakeWords.length]);

  const currentPair: ConfusablePair = CONFUSABLE_PAIRS[quizIdx] || CONFUSABLE_PAIRS[0];

  const handleAnswerConfusable = useCallback(
    (choice: string) => {
      if (selectedChoice !== null) return;
      setSelectedChoice(choice);
      const isOk = choice === currentPair.quizAnswer;
      if (isOk) {
        setQuizScore((s) => s + 1);
        if (soundEnabled) playSound('correct');
        addXP(12);
        recordStudyActivity({ wordsStudied: 1, xpEarned: 12 });
        onXpEarned?.(12);
      } else if (soundEnabled) {
        playSound('wrong');
      }
    },
    [selectedChoice, currentPair.quizAnswer, soundEnabled, onXpEarned]
  );

  const handleNextConfusable = useCallback(() => {
    setSelectedChoice(null);
    if (quizIdx + 1 < CONFUSABLE_PAIRS.length) {
      setQuizIdx((i) => i + 1);
    } else {
      setConfusableQuizMode(false);
      setQuizIdx(0);
    }
  }, [quizIdx]);

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      {/* Header & Tabs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white flex items-center gap-2.5">
            <Stethoscope className="w-7 h-7 text-rose-400" />
            <span>Səhv Dəftəri & Qarışdırılan Sözlər Klinikası</span>
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Səhv etdiyiniz sözləri mikro-qrammatika qaydaları ilə təmizləyin və oxşar söz cütlüklərini fərqləndirin.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-xl self-start">
          <button
            type="button"
            onClick={() => setActiveTab('notebook')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
              activeTab === 'notebook'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Səhv Dəftəri ({mistakeWords.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('confusables')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
              activeTab === 'confusables'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Qarışdırılan Cütlüklər ({CONFUSABLE_PAIRS.length})
          </button>
        </div>
      </div>

      {/* TAB 1: MISTAKE NOTEBOOK */}
      {activeTab === 'notebook' && (
        <div className="space-y-5">
          {mistakeWords.length === 0 ? (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-10 text-center space-y-3">
              <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
              <h3 className="text-lg font-bold text-white">Səhv Dəftəriniz Təmizdir!</h3>
              <p className="text-sm text-slate-400 max-w-md mx-auto">
                Kartlar, testlər və ya Avtopilot rejimində səhv edilən sözlər avtomatik olaraq burada toplanıb izah olunacaq.
              </p>
            </div>
          ) : drillActive && currentDrillWord ? (
            <div className="max-w-2xl mx-auto bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>
                  Səhv Təmizləmə · {safeDrillIdx + 1} / {mistakeWords.length}
                </span>
                <button
                  type="button"
                  onClick={() => setDrillActive(false)}
                  className="text-slate-400 hover:text-white font-semibold"
                >
                  Siyahıya Qayıt
                </button>
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-amber-400 font-semibold">
                    Azərbaycanca mənası
                  </span>
                  <button
                    type="button"
                    onClick={() => speakText(currentDrillWord.word, false)}
                    className="inline-flex items-center gap-1 text-xs text-amber-400 hover:text-amber-300 font-semibold"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>İpucu səs</span>
                  </button>
                </div>
                <p className="text-xl font-extrabold text-white">{currentDrillWord.az}</p>
                <p className="text-xs text-slate-400">{currentDrillWord.example_az}</p>
              </div>

              <form onSubmit={handleCheckDrill} className="space-y-3">
                <input
                  type="text"
                  value={drillInput}
                  onChange={(e) => setDrillInput(e.target.value)}
                  disabled={drillResult !== null}
                  placeholder="İngilis sözünü yazın..."
                  className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm font-semibold focus:outline-none focus:border-amber-500"
                  autoFocus
                />

                {drillResult === null ? (
                  <button
                    type="submit"
                    disabled={!drillInput.trim()}
                    className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-extrabold text-xs"
                  >
                    Yoxla
                  </button>
                ) : (
                  <div className="space-y-3">
                    <div
                      className={`p-3.5 rounded-xl border text-xs space-y-1 ${
                        drillResult === 'correct'
                          ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-200'
                          : 'bg-rose-500/10 border-rose-500/40 text-rose-200'
                      }`}
                    >
                      <div className="font-bold flex items-center gap-1.5">
                        {drillResult === 'correct' ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <XCircle className="w-4 h-4 text-rose-400" />
                        )}
                        <span>
                          {drillResult === 'correct'
                            ? 'Əla! Söz növbəti qutuya keçdi (+15 XP).'
                            : `Düzgün cavab: ${currentDrillWord.word}`}
                        </span>
                      </div>
                      <p className="text-slate-300">
                        {getMicroGrammarRule(currentDrillWord).ruleAz}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={handleNextDrill}
                      className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs inline-flex items-center justify-center gap-1.5"
                    >
                      <span>Növbəti Söz</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </form>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between bg-slate-900 border border-slate-800 rounded-2xl p-4">
                <div className="text-xs text-slate-300">
                  Cəmi <span className="font-bold text-rose-400 tabular-nums">{mistakeWords.length}</span> çətin söz qeydə alınıb.
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDrillIdx(0);
                    setDrillInput('');
                    setDrillResult(null);
                    setDrillActive(true);
                  }}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs inline-flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Səhvləri Təmizləmə Rejimi</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {mistakeWords.map((w) => {
                  const rule = getMicroGrammarRule(w);
                  const total = (w.correct || 0) + (w.wrong || 0);
                  const errPct = total > 0 ? Math.round(((w.wrong || 0) / total) * 100) : 100;
                  return (
                    <div
                      key={w.id}
                      className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-lg font-extrabold text-white">{w.word}</span>
                            <button
                              type="button"
                              onClick={() => speakText(w.word, false)}
                              className="p-1 rounded-md bg-slate-800 text-amber-400 hover:bg-slate-700"
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <p className="text-xs text-slate-300 mt-0.5">{w.az}</p>
                        </div>
                        <span className="text-xs font-mono text-rose-400 tabular-nums">
                          {w.wrong} səhv · {errPct}%
                        </span>
                      </div>

                      <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs space-y-1">
                        <div className="font-semibold text-amber-400 flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>{rule.title}</span>
                        </div>
                        <p className="text-slate-300">{rule.ruleAz}</p>
                      </div>

                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectModeWithWord('cards', w)}
                          className="text-xs font-bold text-amber-400 hover:text-amber-300 inline-flex items-center gap-1"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          <span>Kartda aç</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 2: CONFUSABLE PAIRS */}
      {activeTab === 'confusables' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <div className="text-xs text-slate-300">
              İngilis dilində tez-tez qarışdırılan <span className="font-bold text-white">{CONFUSABLE_PAIRS.length}</span> əsas cütlük.
            </div>
            <button
              type="button"
              onClick={() => {
                setQuizIdx(0);
                setSelectedChoice(null);
                setQuizScore(0);
                setConfusableQuizMode((v) => !v);
              }}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs"
            >
              {confusableQuizMode ? 'Cütlüklər Siyahısına Qayıt' : 'Fərqləndirmə Testinə Başla'}
            </button>
          </div>

          {confusableQuizMode ? (
            <div className="max-w-2xl mx-auto bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5">
              <div className="flex items-center justify-between text-xs text-slate-400 font-mono">
                <span>
                  Sual {quizIdx + 1} / {CONFUSABLE_PAIRS.length}
                </span>
                <span>Düzgün: {quizScore}</span>
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                <p className="text-base sm:text-lg font-bold text-white">
                  {currentPair.quizSentence}
                </p>
                <p className="text-xs text-slate-400">{currentPair.quizTranslationAz}</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {[currentPair.wordA, currentPair.wordB].map((opt) => {
                  const chosen = selectedChoice === opt;
                  const isCorrect = opt === currentPair.quizAnswer;
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={selectedChoice !== null}
                      onClick={() => handleAnswerConfusable(opt)}
                      className={`py-3.5 px-4 rounded-xl font-extrabold text-sm border transition-colors ${
                        selectedChoice === null
                          ? 'bg-slate-950 hover:bg-slate-800 border-slate-700 text-white'
                          : isCorrect
                          ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                          : chosen
                          ? 'bg-rose-500/20 border-rose-500 text-rose-300'
                          : 'bg-slate-950 border-slate-800 text-slate-500'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>

              {selectedChoice !== null && (
                <div className="space-y-3">
                  <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300">
                    <span className="font-bold text-amber-400">Qayda: </span>
                    {currentPair.tipAz}
                  </div>
                  <button
                    type="button"
                    onClick={handleNextConfusable}
                    className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs inline-flex items-center justify-center gap-1.5"
                  >
                    <span>
                      {quizIdx + 1 < CONFUSABLE_PAIRS.length ? 'Növbəti Sual' : 'Testi Bitir'}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {CONFUSABLE_PAIRS.map((pair) => (
                <div
                  key={pair.id}
                  className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3"
                >
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-amber-400 text-base">
                          {pair.wordA}
                        </span>
                        <button
                          type="button"
                          onClick={() => speakText(pair.exampleA, false)}
                          className="text-slate-400 hover:text-white"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-xs font-semibold text-white">{pair.meaningA}</p>
                      <p className="text-[11px] text-slate-400 italic">{pair.exampleA}</p>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-indigo-400 text-base">
                          {pair.wordB}
                        </span>
                        <button
                          type="button"
                          onClick={() => speakText(pair.exampleB, false)}
                          className="text-slate-400 hover:text-white"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-xs font-semibold text-white">{pair.meaningB}</p>
                      <p className="text-[11px] text-slate-400 italic">{pair.exampleB}</p>
                    </div>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed pt-1">{pair.tipAz}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
