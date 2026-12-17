import React, { useState, useMemo, useCallback } from 'react';
import {
  GraduationCap,
  CheckCircle2,
  ArrowRight,
  RotateCcw,
  Award,
  Sparkles,
  Package,
  Layers,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { WordItem, LearningMode } from '../types';
import { WORD_PACKS, WordPack } from '../data/wordPacks';
import { addDaysToDate, getTodayDateString } from '../utils/leitner';
import { addXP } from '../utils/gamification';
import { playSound } from '../utils/audio';

interface PlacementTestViewProps {
  words: WordItem[];
  maxWordId: number;
  onRestoreWords: (words: WordItem[]) => void;
  onAddMultipleWords: (words: WordItem[]) => void;
  onSelectMode: (mode: LearningMode) => void;
  soundEnabled: boolean;
  onXpEarned?: (amount: number) => void;
}

interface PlacementQuestion {
  id: number;
  tier: 'A2' | 'B1' | 'B2' | 'C1';
  prompt: string;
  options: string[];
  correctIndex: number;
  explanationAz: string;
}

const PLACEMENT_RESULT_KEY = 'wordbrick_placement_result_v1';

const PLACEMENT_QUESTIONS: PlacementQuestion[] = [
  {
    id: 1,
    tier: 'A2',
    prompt: 'We need to ______ feedback from customers every month.',
    options: ['gather', 'divide', 'escape', 'delay'],
    correctIndex: 0,
    explanationAz: '«Gather feedback» — rəy toplamaq deməkdir.',
  },
  {
    id: 2,
    tier: 'A2',
    prompt: 'She speaks English clearly, so everyone can ______ her ideas.',
    options: ['refuse', 'understand', 'hide', 'ignore'],
    correctIndex: 1,
    explanationAz: '«Understand» — anlamaq, başa düşmək.',
  },
  {
    id: 3,
    tier: 'A2',
    prompt: 'Please send me the report ______ Friday afternoon.',
    options: ['since', 'until', 'by', 'among'],
    correctIndex: 2,
    explanationAz: 'Son tarix (deadline) bildirərkən «by Friday» işlənir.',
  },
  {
    id: 4,
    tier: 'B1',
    prompt: 'Effective managers ______ urgent tasks over minor administrative work.',
    options: ['prioritize', 'hesitate', 'complain', 'postpone'],
    correctIndex: 0,
    explanationAz: '«Prioritize A over B» — A-nı B-dən üstün tutmaq.',
  },
  {
    id: 5,
    tier: 'B1',
    prompt: 'Could you ______ the delivery timeline before we sign the contract?',
    options: ['clarify', 'pretend', 'interrupt', 'scatter'],
    correctIndex: 0,
    explanationAz: '«Clarify» — aydınlaşdırmaq, dəqiqləşdirmək.',
  },
  {
    id: 6,
    tier: 'B1',
    prompt: 'Daily reading is a ______ habit that builds strong vocabulary.',
    options: ['consistent', 'careless', 'temporary', 'fragile'],
    correctIndex: 0,
    explanationAz: '«Consistent» — ardıcıl, sabit.',
  },
  {
    id: 7,
    tier: 'B1',
    prompt: 'Let us ______ total costs by department and region.',
    options: ['break down', 'give in', 'put off', 'look up'],
    correctIndex: 0,
    explanationAz: '«Break down» — detallı hissələrə ayırmaq.',
  },
  {
    id: 8,
    tier: 'B2',
    prompt: 'A ______ supply chain recovers quickly from unexpected disruptions.',
    options: ['resilient', 'vulnerable', 'trivial', 'ambiguous'],
    correctIndex: 0,
    explanationAz: '«Resilient» — çətinliklərə qarşı dözümlü və bərpa olunan.',
  },
  {
    id: 9,
    tier: 'B2',
    prompt: 'The new monitoring rules were designed to ______ operational risk.',
    options: ['mitigate', 'mitigate against', 'mitigate to', 'mitigate for'],
    correctIndex: 0,
    explanationAz: '«Mitigate» təsirli feildir, sözönü olmadan birbaşa «risk» ilə işlənir.',
  },
  {
    id: 10,
    tier: 'B2',
    prompt: 'We must stay in strict ______ with data privacy regulations.',
    options: ['compliance', 'complaint', 'compliment', 'comparison'],
    correctIndex: 0,
    explanationAz: '«In compliance with» — qaydalara tam uyğun olaraq.',
  },
  {
    id: 11,
    tier: 'B2',
    prompt: 'After checking the logs, we ______ the bug to a single SQL query.',
    options: ['narrowed down', 'scaled up', 'carried off', 'turned over'],
    correctIndex: 0,
    explanationAz: '«Narrow down» — ehtimalları daraldıb əsas səbəbi tapmaq.',
  },
  {
    id: 12,
    tier: 'C1',
    prompt: 'Policy reforms should rely on ______ evidence rather than speculation.',
    options: ['empirical', 'superficial', 'erratic', 'redundant'],
    correctIndex: 0,
    explanationAz: '«Empirical evidence» — müşahidə və fakta əsaslanan empirik sübut.',
  },
  {
    id: 13,
    tier: 'C1',
    prompt: 'Delayed maintenance can ______ existing infrastructure bottlenecks.',
    options: ['exacerbate', 'ameliorate', 'corroborate', 'reconcile'],
    correctIndex: 0,
    explanationAz: '«Exacerbate» — mənfi vəziyyəti daha da pisləşdirmək.',
  },
  {
    id: 14,
    tier: 'C1',
    prompt: 'Mobile analytics platforms have become ______ across modern retail teams.',
    options: ['ubiquitous', 'obsolete', 'scarce', 'reluctant'],
    correctIndex: 0,
    explanationAz: '«Ubiquitous» — hər yerdə mövcud olan, geniş yayılmış.',
  },
  {
    id: 15,
    tier: 'C1',
    prompt: 'Recent audit findings ______ our hypothesis regarding quarterly variance.',
    options: ['corroborate', 'contradict with', 'deviate', 'speculate'],
    correctIndex: 0,
    explanationAz: '«Corroborate findings» — nəticələri əlavə sübutla təsdiqləmək.',
  },
];

const TIER_ORDER: Record<'A1' | 'A2' | 'B1' | 'B2' | 'C1', number> = {
  A1: 1,
  A2: 2,
  B1: 3,
  B2: 4,
  C1: 5,
};

export const PlacementTestView: React.FC<PlacementTestViewProps> = ({
  words,
  maxWordId,
  onRestoreWords,
  onAddMultipleWords,
  onSelectMode,
  soundEnabled,
  onXpEarned,
}) => {
  const [savedResult, setSavedResult] = useState<{
    cefr: 'A2' | 'B1' | 'B2' | 'C1';
    score: number;
    date: string;
  } | null>(() => {
    try {
      const raw = localStorage.getItem(PLACEMENT_RESULT_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  const [started, setStarted] = useState(false);
  const [qIdx, setQIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [finished, setFinished] = useState(false);
  const [promotedCount, setPromotedCount] = useState<number | null>(null);
  const [installedPackId, setInstalledPackId] = useState<string | null>(null);

  const currentQ = PLACEMENT_QUESTIONS[qIdx];

  const handleSelectOption = useCallback(
    (optionIdx: number) => {
      if (!currentQ || answers[currentQ.id] !== undefined) return;
      const next = { ...answers, [currentQ.id]: optionIdx };
      setAnswers(next);
      const isRight = optionIdx === currentQ.correctIndex;
      if (soundEnabled) playSound(isRight ? 'correct' : 'wrong');
    },
    [currentQ, answers, soundEnabled]
  );

  const evaluation = useMemo(() => {
    let totalCorrect = 0;
    const tierStats: Record<'A2' | 'B1' | 'B2' | 'C1', { correct: number; total: number }> = {
      A2: { correct: 0, total: 0 },
      B1: { correct: 0, total: 0 },
      B2: { correct: 0, total: 0 },
      C1: { correct: 0, total: 0 },
    };

    for (const q of PLACEMENT_QUESTIONS) {
      tierStats[q.tier].total += 1;
      if (answers[q.id] === q.correctIndex) {
        totalCorrect += 1;
        tierStats[q.tier].correct += 1;
      }
    }

    let cefr: 'A2' | 'B1' | 'B2' | 'C1' = 'A2';
    if (totalCorrect >= 13) cefr = 'C1';
    else if (totalCorrect >= 9) cefr = 'B2';
    else if (totalCorrect >= 5) cefr = 'B1';

    return { totalCorrect, tierStats, cefr };
  }, [answers]);

  const handleNext = useCallback(() => {
    if (qIdx < PLACEMENT_QUESTIONS.length - 1) {
      setQIdx((i) => i + 1);
    } else {
      setFinished(true);
      const result = {
        cefr: evaluation.cefr,
        score: evaluation.totalCorrect,
        date: getTodayDateString(),
      };
      setSavedResult(result);
      try {
        localStorage.setItem(PLACEMENT_RESULT_KEY, JSON.stringify(result));
      } catch {
        // ignore
      }
      addXP(45);
      if (onXpEarned) onXpEarned(45);
      if (soundEnabled) playSound('fanfare');
      confetti({ particleCount: 95, spread: 80, origin: { y: 0.55 } });
    }
  }, [qIdx, evaluation, onXpEarned, soundEnabled]);

  const promotableWordsCount = useMemo(() => {
    const userRank = TIER_ORDER[evaluation.cefr];
    return words.filter((w) => {
      const lvl = w.level as keyof typeof TIER_ORDER | undefined;
      const wRank = lvl && TIER_ORDER[lvl] ? TIER_ORDER[lvl] : 3;
      return wRank < userRank && w.box < 5;
    }).length;
  }, [words, evaluation.cefr]);

  const handleAutoPromoteKnown = useCallback(() => {
    const userRank = TIER_ORDER[evaluation.cefr];
    const targetDate = addDaysToDate(getTodayDateString(), 14);
    let count = 0;

    const updated = words.map((w) => {
      const lvl = w.level as keyof typeof TIER_ORDER | undefined;
      const wRank = lvl && TIER_ORDER[lvl] ? TIER_ORDER[lvl] : 3;
      if (wRank < userRank && w.box < 5) {
        count += 1;
        return {
          ...w,
          box: 5,
          next_review: targetDate,
          correct: Math.max(w.correct, 3),
        };
      }
      return w;
    });

    onRestoreWords(updated);
    setPromotedCount(count);
    if (soundEnabled) playSound('fanfare');
  }, [evaluation.cefr, words, onRestoreWords, soundEnabled]);

  const handleInstallRecommendedPack = useCallback(
    (pack: WordPack) => {
      const todayStr = getTodayDateString();
      const formatted: WordItem[] = pack.words.map((w, idx) => ({
        id: maxWordId + idx + 1,
        ...w,
        box: 1,
        next_review: todayStr,
        correct: 0,
        wrong: 0,
      }));
      onAddMultipleWords(formatted);
      setInstalledPackId(pack.id);
      if (soundEnabled) playSound('correct');
    },
    [maxWordId, onAddMultipleWords, soundEnabled]
  );

  const recommendedPacks = useMemo(() => {
    if (evaluation.cefr === 'C1') {
      return WORD_PACKS.filter((p) => p.id === 'ielts-academic' || p.id === 'data-analytics');
    }
    if (evaluation.cefr === 'B2') {
      return WORD_PACKS.filter((p) => p.id === 'phrasal-verbs-pro' || p.id === 'oxford-business');
    }
    return WORD_PACKS.filter((p) => p.id === 'oxford-a1-b1' || p.id === 'phrasal-verbs-pro');
  }, [evaluation.cefr]);

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
            <GraduationCap className="w-6 h-6 text-amber-400" />
            <span>15 Suallıq Səviyyə Təyini Testi</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            CEFR səviyyənizi (A2–C1) ölçün, bildiyiniz sadə sözləri avtomatik Qutu 5-ə keçirin və uyğun paket seçin.
          </p>
        </div>

        {savedResult && !started && (
          <div className="text-xs font-mono bg-slate-900 border border-slate-800 px-3.5 py-2 rounded-xl text-amber-300">
            Son nəticə: <strong>CEFR {savedResult.cefr}</strong> ({savedResult.score}/15)
          </div>
        )}
      </div>

      {!started && !finished && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            {(['A2', 'B1', 'B2', 'C1'] as const).map((tier) => (
              <div key={tier} className="bg-slate-950 border border-slate-800 rounded-xl p-3.5">
                <div className="font-mono font-bold text-amber-400">{tier} Səviyyəsi</div>
                <p className="text-slate-400 mt-1">
                  {tier === 'A2'
                    ? 'Əsas gündəlik lüğət'
                    : tier === 'B1'
                    ? 'İş və ünsiyyət əsasları'
                    : tier === 'B2'
                    ? 'Analitika və korporativ üslub'
                    : 'Akademik və IELTS C1'}
                </p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <span className="text-xs text-slate-400">
              Test cəmi 3-4 dəqiqə çəkir və sonunda +45 XP qazandırır.
            </span>
            <button
              type="button"
              onClick={() => {
                setStarted(true);
                setFinished(false);
                setQIdx(0);
                setAnswers({});
                setPromotedCount(null);
              }}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm"
            >
              <Sparkles className="w-4 h-4" />
              <span>Testi Başlat (15 Sual)</span>
            </button>
          </div>
        </div>
      )}

      {started && !finished && currentQ && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="flex items-center justify-between text-xs font-mono text-slate-400">
            <span>Sual {qIdx + 1} / {PLACEMENT_QUESTIONS.length}</span>
            <span className="text-amber-400 font-bold">Mərhələ: {currentQ.tier}</span>
          </div>

          <div className="w-full bg-slate-950 h-2 rounded-full overflow-hidden">
            <div
              className="bg-amber-500 h-full transition-all duration-300"
              style={{ width: `${((qIdx + 1) / PLACEMENT_QUESTIONS.length) * 100}%` }}
            />
          </div>

          <p className="text-lg sm:text-xl font-bold text-white leading-relaxed pt-2">
            {currentQ.prompt}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {currentQ.options.map((opt, idx) => {
              const userPicked = answers[currentQ.id];
              const answered = userPicked !== undefined;
              const isCorrect = idx === currentQ.correctIndex;
              const isSelected = userPicked === idx;

              let cls = 'bg-slate-800/80 border-slate-700 text-slate-200 hover:border-amber-500/50';
              if (answered) {
                if (isCorrect) {
                  cls = 'bg-emerald-500/20 border-emerald-500 text-emerald-300 font-bold';
                } else if (isSelected) {
                  cls = 'bg-rose-500/20 border-rose-500 text-rose-300';
                } else {
                  cls = 'bg-slate-900 border-slate-800 text-slate-500';
                }
              }

              return (
                <button
                  key={opt}
                  type="button"
                  disabled={answered}
                  onClick={() => handleSelectOption(idx)}
                  className={`p-3.5 rounded-xl border text-sm text-left transition-colors ${cls}`}
                >
                  {opt}
                </button>
              );
            })}
          </div>

          {answers[currentQ.id] !== undefined && (
            <div className="pt-3 border-t border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-slate-300">{currentQ.explanationAz}</p>
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs shrink-0"
              >
                <span>{qIdx < PLACEMENT_QUESTIONS.length - 1 ? 'Növbəti Sual' : 'Nəticəni Gör'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      )}

      {finished && (
        <div className="space-y-6">
          <div className="bg-slate-900/90 border border-emerald-500/40 rounded-2xl p-6 sm:p-8 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-amber-500 text-slate-950 font-black text-2xl flex items-center justify-center font-mono">
                  {evaluation.cefr}
                </div>
                <div>
                  <h3 className="text-xl font-extrabold text-white">
                    Səviyyəniz: CEFR {evaluation.cefr}
                  </h3>
                  <p className="text-xs text-slate-300 font-mono tabular-nums">
                    Doğru cavablar: {evaluation.totalCorrect} / {PLACEMENT_QUESTIONS.length}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setStarted(true);
                  setFinished(false);
                  setQIdx(0);
                  setAnswers({});
                  setPromotedCount(null);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Yenidən Yoxla</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono tabular-nums">
              {(['A2', 'B1', 'B2', 'C1'] as const).map((tier) => {
                const st = evaluation.tierStats[tier];
                return (
                  <div key={tier} className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                    <div className="text-slate-400">{tier} Bölməsi</div>
                    <div className="text-lg font-extrabold text-white mt-0.5">
                      {st.correct} / {st.total}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Auto-Promote Known Words Action */}
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs space-y-0.5">
                <div className="font-bold text-white flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-emerald-400" />
                  <span>Bildiyin Sözləri Avtomatik Qutu 5-ə Keçir</span>
                </div>
                <p className="text-slate-400">
                  {promotedCount !== null
                    ? `${promotedCount} ədəd alt-səviyyə sözü Qutu 5-ə keçirildi!`
                    : `Bazanızda ${evaluation.cefr} səviyyəsindən aşağı ${promotableWordsCount} söz var. Onları bildiyiniz kimi işarələyib yalnız yeni sözlərə fokuslanın.`}
                </p>
              </div>
              <button
                type="button"
                disabled={promotableWordsCount === 0 || promotedCount !== null}
                onClick={handleAutoPromoteKnown}
                className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                {promotedCount !== null ? 'Tamamlandı' : `Qutu 5-ə Keçir (${promotableWordsCount})`}
              </button>
            </div>
          </div>

          {/* Recommended Specialty Packs */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-base font-bold text-white flex items-center gap-2">
                <Package className="w-4 h-4 text-amber-400" />
                <span>Səviyyənizə Uyğun Tövsiyə Paketləri</span>
              </h4>
              <button
                type="button"
                onClick={() => onSelectMode('autopilot')}
                className="text-xs text-amber-400 hover:underline font-bold"
              >
                5 Dəq Avtopilota Keç →
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {recommendedPacks.map((pack) => {
                const isAdded = installedPackId === pack.id;
                return (
                  <div
                    key={pack.id}
                    className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-xl">{pack.icon}</span>
                        <span className="font-mono text-amber-400 font-bold">{pack.level}</span>
                      </div>
                      <h5 className="font-bold text-white text-sm mt-2">{pack.titleAz}</h5>
                      <p className="text-xs text-slate-400 mt-1">{pack.description}</p>
                    </div>
                    <button
                      type="button"
                      disabled={isAdded}
                      onClick={() => handleInstallRecommendedPack(pack)}
                      className={`w-full py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 ${
                        isAdded
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                      }`}
                    >
                      {isAdded ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Bazaya Əlavə Edildi</span>
                        </>
                      ) : (
                        <>
                          <Award className="w-3.5 h-3.5" />
                          <span>Paketi Aktivləşdir ({pack.words.length} söz)</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
