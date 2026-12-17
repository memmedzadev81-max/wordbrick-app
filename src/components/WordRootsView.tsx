import React, { useState, useMemo, useCallback } from 'react';
import {
  Puzzle,
  Volume2,
  Plus,
  Check,
  CheckCircle2,
  XCircle,
  ArrowRight,
} from 'lucide-react';
import { WordItem } from '../types';
import { MORPHEME_LAB_ITEMS, MORPHEME_QUIZ, MorphemeItem } from '../data/confusablesAndRoots';
import { speakText, playSound } from '../utils/audio';
import { getTodayDateString } from '../utils/leitner';
import { addXP } from '../utils/gamification';
import { recordStudyActivity } from '../utils/activityTracker';

interface WordRootsViewProps {
  words: WordItem[];
  maxWordId: number;
  onAddWord: (word: WordItem) => void;
  soundEnabled: boolean;
  onXpEarned?: (amount: number) => void;
}

export const WordRootsView: React.FC<WordRootsViewProps> = ({
  words,
  maxWordId,
  onAddWord,
  soundEnabled,
  onXpEarned,
}) => {
  const [typeFilter, setTypeFilter] = useState<'all' | 'prefix' | 'suffix' | 'root'>('all');
  const [selectedMorphemeId, setSelectedMorphemeId] = useState<string>(MORPHEME_LAB_ITEMS[0].id);
  const [quizActive, setQuizActive] = useState<boolean>(false);
  const [quizIdx, setQuizIdx] = useState<number>(0);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [quizScore, setQuizScore] = useState<number>(0);
  const [nextId, setNextId] = useState<number>(maxWordId);

  const existingSet = useMemo(
    () => new Set(words.map((w) => w.word.trim().toLowerCase())),
    [words]
  );

  const filteredItems = useMemo(() => {
    if (typeFilter === 'all') return MORPHEME_LAB_ITEMS;
    return MORPHEME_LAB_ITEMS.filter((m) => m.type === typeFilter);
  }, [typeFilter]);

  const activeMorpheme: MorphemeItem = useMemo(() => {
    return (
      filteredItems.find((m) => m.id === selectedMorphemeId) ||
      filteredItems[0] ||
      MORPHEME_LAB_ITEMS[0]
    );
  }, [filteredItems, selectedMorphemeId]);

  const handleAddDerivedWord = useCallback(
    (ex: MorphemeItem['examples'][number]) => {
      if (existingSet.has(ex.derived.toLowerCase())) return;
      const newId = Math.max(nextId, maxWordId) + 1;
      setNextId(newId);
      onAddWord({
        id: newId,
        word: ex.derived,
        az: ex.meaningAz,
        partOfSpeech: 'adj',
        example: ex.sentence,
        example_az: `${ex.derived} (${ex.meaningAz}) nümunə cümləsi`,
        level: 'B2',
        category: 'Söz Quruluşu',
        tags: ['Akademik'],
        box: 1,
        next_review: getTodayDateString(),
        correct: 0,
        wrong: 0,
      });
      if (soundEnabled) playSound('correct');
      addXP(10);
      onXpEarned?.(10);
    },
    [existingSet, nextId, maxWordId, onAddWord, soundEnabled, onXpEarned]
  );

  const currentQ = MORPHEME_QUIZ[quizIdx] || MORPHEME_QUIZ[0];

  const handleAnswerQuiz = useCallback(
    (opt: string) => {
      if (selectedAnswer !== null) return;
      setSelectedAnswer(opt);
      const isOk = opt === currentQ.correctAnswer;
      if (isOk) {
        setQuizScore((s) => s + 1);
        if (soundEnabled) playSound('correct');
        addXP(15);
        recordStudyActivity({ wordsStudied: 1, xpEarned: 15 });
        onXpEarned?.(15);
      } else if (soundEnabled) {
        playSound('wrong');
      }
    },
    [selectedAnswer, currentQ.correctAnswer, soundEnabled, onXpEarned]
  );

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white flex items-center gap-2.5">
            <Puzzle className="w-7 h-7 text-amber-400" />
            <span>Önşəkilçi, Şəkilçi & Söz Kökü Laboratoriyası</span>
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Bir önşəkilçi və ya kökü öyrənməklə onlarla yeni ingilis sözünün mənasını təxmin etməyi mənimsəyin.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setQuizActive((v) => !v);
            setQuizIdx(0);
            setSelectedAnswer(null);
            setQuizScore(0);
          }}
          className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs self-start"
        >
          {quizActive ? 'Laboratoriyaya Qayıt' : 'Söz Qurma Testinə Başla'}
        </button>
      </div>

      {quizActive ? (
        <div className="max-w-2xl mx-auto bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between text-xs text-slate-400 font-mono">
            <span>
              Sual {quizIdx + 1} / {MORPHEME_QUIZ.length}
            </span>
            <span>Xal: {quizScore}</span>
          </div>

          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
            <div className="text-xs text-amber-400 font-mono">Kök: {currentQ.baseWord}</div>
            <h3 className="text-lg font-bold text-white">{currentQ.promptAz}</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {currentQ.options.map((opt) => {
              const chosen = selectedAnswer === opt;
              const isOk = opt === currentQ.correctAnswer;
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={selectedAnswer !== null}
                  onClick={() => handleAnswerQuiz(opt)}
                  className={`p-3.5 rounded-xl font-bold text-sm border transition-colors ${
                    selectedAnswer === null
                      ? 'bg-slate-950 hover:bg-slate-800 border-slate-700 text-white'
                      : isOk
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

          {selectedAnswer !== null && (
            <div className="space-y-3">
              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 flex items-start gap-2">
                {selectedAnswer === currentQ.correctAnswer ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                )}
                <span>{currentQ.explanationAz}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedAnswer(null);
                  if (quizIdx + 1 < MORPHEME_QUIZ.length) {
                    setQuizIdx((i) => i + 1);
                  } else {
                    setQuizActive(false);
                    setQuizIdx(0);
                  }
                }}
                className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs inline-flex items-center justify-center gap-1.5"
              >
                <span>
                  {quizIdx + 1 < MORPHEME_QUIZ.length ? 'Növbəti Sual' : 'Testi Tamamla'}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {/* Type Filter */}
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-xl w-fit">
            {[
              { id: 'all' as const, label: 'Hamısı' },
              { id: 'prefix' as const, label: 'Önşəkilçilər (Prefixes)' },
              { id: 'suffix' as const, label: 'Şəkilçilər (Suffixes)' },
              { id: 'root' as const, label: 'Söz Kökləri (Roots)' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTypeFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  typeFilter === tab.id
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Morpheme Chips */}
            <div className="lg:col-span-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2.5">
              {filteredItems.map((m) => {
                const active = m.id === activeMorpheme.id;
                const typeLabel =
                  m.type === 'prefix' ? 'Önşəkilçi' : m.type === 'suffix' ? 'Şəkilçi' : 'Kök';
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMorphemeId(m.id)}
                    className={`p-3.5 rounded-2xl border text-left transition-all ${
                      active
                        ? 'bg-slate-800 border-amber-500/60'
                        : 'bg-slate-900 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="text-[11px] text-slate-400">{typeLabel}</div>
                    <div className="text-xl font-black text-amber-400 font-mono mt-0.5">
                      {m.morpheme}
                    </div>
                    <div className="text-xs text-slate-300 mt-1 line-clamp-1">{m.meaningAz}</div>
                  </button>
                );
              })}
            </div>

            {/* Right Inspector & Word Builder Examples */}
            <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5">
              <div className="pb-4 border-b border-slate-800 space-y-1">
                <div className="text-xs text-amber-400 font-semibold">
                  {activeMorpheme.type === 'prefix'
                    ? 'Önşəkilçi (Prefix)'
                    : activeMorpheme.type === 'suffix'
                    ? 'Şəkilçi (Suffix)'
                    : 'Söz Kökü (Root)'}
                </div>
                <h2 className="text-3xl font-black text-white font-mono">
                  {activeMorpheme.morpheme}
                </h2>
                <p className="text-sm font-semibold text-emerald-300">{activeMorpheme.meaningAz}</p>
                <p className="text-xs text-slate-400">{activeMorpheme.originHint}</p>
              </div>

              <div className="space-y-3">
                <div className="text-xs font-bold text-slate-400">
                  Yaranan Sözlər və Real Cümlələr
                </div>
                {activeMorpheme.examples.map((ex) => {
                  const exists = existingSet.has(ex.derived.toLowerCase());
                  return (
                    <div
                      key={ex.derived}
                      className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-sm">
                          <span className="font-mono text-slate-400">{ex.base}</span>
                          <span className="text-slate-600">→</span>
                          <span className="font-extrabold text-amber-400 text-base">
                            {ex.derived}
                          </span>
                          <span className="text-xs text-emerald-300 font-semibold">
                            ({ex.meaningAz})
                          </span>
                        </div>
                        <p className="text-xs text-slate-300 italic">“{ex.sentence}”</p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => speakText(ex.derived, false)}
                          className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-400"
                          title="Dinlə"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={exists}
                          onClick={() => handleAddDerivedWord(ex)}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold ${
                            exists
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                          }`}
                        >
                          {exists ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>Var</span>
                            </>
                          ) : (
                            <>
                              <Plus className="w-3.5 h-3.5" />
                              <span>Əlavə Et</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
