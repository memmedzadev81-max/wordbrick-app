import React, { useState, useMemo, useCallback, useEffect } from 'react';
import {
  Target,
  BookOpen,
  Layers,
  Clock,
  CheckCircle2,
  TrendingUp,
  RotateCcw,
  Minus,
  Plus,
  Volume2,
  ArrowRight,
  Sparkles,
  AlertTriangle,
} from 'lucide-react';
import { WordItem, LearningMode } from '../types';
import { UserStats, loadUserStats, saveUserStats } from '../utils/gamification';
import { getTodayDateString } from '../utils/leitner';
import { speakText } from '../utils/audio';
import {
  StudyPaceMode,
  PersistedDailyGoalPlan,
  buildHistoricalSnapshot,
  computeSuggestedStudyGoals,
  loadOrInitDailyGoalPlan,
  saveDailyGoalPlan,
} from '../utils/studyGoals';

interface DailyStudyGoalsCardProps {
  words: WordItem[];
  streakDays: number;
  userStats: UserStats;
  isTagFiltered?: boolean;
  activeFilterLabel?: string;
  onGoalTargetUpdated?: (updatedStats: UserStats) => void;
  onSelectModeWithWord: (mode: LearningMode, word: WordItem) => void;
  onSelectMode: (mode: LearningMode) => void;
}

export const DailyStudyGoalsCard: React.FC<DailyStudyGoalsCardProps> = React.memo(({
  words,
  streakDays,
  userStats,
  isTagFiltered = false,
  activeFilterLabel,
  onGoalTargetUpdated,
  onSelectModeWithWord,
  onSelectMode,
}) => {
  const todayStr = useMemo(() => getTodayDateString(), []);

  // Analyze historical velocity, accuracy, retention, and Leitner review queue
  const snapshot = useMemo(
    () => buildHistoricalSnapshot(words, userStats, todayStr),
    [words, userStats, todayStr]
  );

  const [persistedPlan, setPersistedPlan] = useState<PersistedDailyGoalPlan>(() =>
    loadOrInitDailyGoalPlan(
      todayStr,
      snapshot.unseenWords.map((w) => w.id),
      snapshot.dueReviewWords.map((w) => w.id)
    )
  );

  // Re-sync baseline IDs if date rolled over
  useEffect(() => {
    if (persistedPlan.dateStr !== todayStr) {
      const next = loadOrInitDailyGoalPlan(
        todayStr,
        snapshot.unseenWords.map((w) => w.id),
        snapshot.dueReviewWords.map((w) => w.id)
      );
      setPersistedPlan(next);
    }
  }, [persistedPlan.dateStr, snapshot.dueReviewWords, snapshot.unseenWords, todayStr]);

  const suggestedPlan = useMemo(
    () => computeSuggestedStudyGoals(snapshot, streakDays, persistedPlan.pace),
    [snapshot, streakDays, persistedPlan.pace]
  );

  const activeNewTarget = persistedPlan.customNewTarget ?? suggestedPlan.newWordsTarget;
  const activeReviewTarget = persistedPlan.customReviewTarget ?? suggestedPlan.reviewsTarget;
  const activeTotalTarget = activeNewTarget + activeReviewTarget;
  const isCustomized =
    persistedPlan.customNewTarget !== undefined ||
    persistedPlan.customReviewTarget !== undefined;

  const estimatedMinutes = useMemo(
    () => Math.max(3, Math.round((activeNewTarget * 55 + activeReviewTarget * 32) / 60)),
    [activeNewTarget, activeReviewTarget]
  );

  // Measure today's real progress across New Words vs Reviews
  const { newWordsCompletedToday, reviewsCompletedToday } = useMemo(() => {
    const wordsMap = new Map<number, WordItem>();
    for (let i = 0; i < words.length; i++) {
      wordsMap.set(words[i].id, words[i]);
    }

    // Count baseline unseen words that have now been practiced today (box > 1 or attempts > 0)
    let learnedFromBaseline = 0;
    for (const id of persistedPlan.baselineUnseenIds) {
      const w = wordsMap.get(id);
      if (w && (w.box > 1 || (w.correct || 0) > 0 || (w.wrong || 0) > 0)) {
        learnedFromBaseline++;
      }
    }

    // Count baseline due words whose next_review moved past todayStr
    let reviewedFromBaseline = 0;
    for (const id of persistedPlan.baselineDueIds) {
      const w = wordsMap.get(id);
      if (w && w.next_review > todayStr) {
        reviewedFromBaseline++;
      }
    }

    // Reconcile with global dailyCompletedToday counter so any Quiz / Blitz / Sentence activity also counts
    const totalActivityToday = userStats.dailyCompletedToday || 0;
    const accounted = learnedFromBaseline + reviewedFromBaseline;
    const extraCompletions = Math.max(0, totalActivityToday - accounted);

    const estExtraNew =
      extraCompletions > 0 && learnedFromBaseline < activeNewTarget
        ? Math.min(activeNewTarget - learnedFromBaseline, Math.floor(extraCompletions * 0.35))
        : 0;
    const estExtraReviews = Math.max(0, extraCompletions - estExtraNew);

    return {
      newWordsCompletedToday: learnedFromBaseline + estExtraNew,
      reviewsCompletedToday: reviewedFromBaseline + estExtraReviews,
    };
  }, [
    words,
    persistedPlan.baselineUnseenIds,
    persistedPlan.baselineDueIds,
    todayStr,
    userStats.dailyCompletedToday,
    activeNewTarget,
  ]);

  const newProgressPct = Math.min(
    100,
    Math.round((newWordsCompletedToday / Math.max(1, activeNewTarget)) * 100)
  );
  const reviewProgressPct = Math.min(
    100,
    Math.round((reviewsCompletedToday / Math.max(1, activeReviewTarget)) * 100)
  );
  const overallCompleted =
    Math.min(activeNewTarget, newWordsCompletedToday) +
    Math.min(activeReviewTarget, reviewsCompletedToday);
  const overallPct = Math.min(
    100,
    Math.round((overallCompleted / Math.max(1, activeTotalTarget)) * 100)
  );

  // Sync total study goal into global UserStats when user changes pace or custom steppers
  const syncGlobalGoalTarget = useCallback(
    (nextTotal: number) => {
      const latest = loadUserStats();
      if (latest.dailyGoalTarget !== nextTotal) {
        const updated: UserStats = {
          ...latest,
          dailyGoalTarget: nextTotal,
        };
        saveUserStats(updated);
        if (onGoalTargetUpdated) {
          onGoalTargetUpdated(updated);
        }
      }
    },
    [onGoalTargetUpdated]
  );

  const handleSelectPace = useCallback(
    (nextPace: StudyPaceMode) => {
      const nextSuggested = computeSuggestedStudyGoals(snapshot, streakDays, nextPace);
      const updatedPlan: PersistedDailyGoalPlan = {
        ...persistedPlan,
        pace: nextPace,
        customNewTarget: undefined,
        customReviewTarget: undefined,
      };
      setPersistedPlan(updatedPlan);
      saveDailyGoalPlan(updatedPlan);
      syncGlobalGoalTarget(nextSuggested.totalTarget);
    },
    [persistedPlan, snapshot, streakDays, syncGlobalGoalTarget]
  );

  const handleAdjustTarget = useCallback(
    (field: 'new' | 'review', delta: number) => {
      const currentNew = persistedPlan.customNewTarget ?? suggestedPlan.newWordsTarget;
      const currentRev = persistedPlan.customReviewTarget ?? suggestedPlan.reviewsTarget;

      const nextNew =
        field === 'new' ? Math.max(1, Math.min(30, currentNew + delta)) : currentNew;
      const nextRev =
        field === 'review' ? Math.max(3, Math.min(50, currentRev + delta)) : currentRev;

      const updatedPlan: PersistedDailyGoalPlan = {
        ...persistedPlan,
        customNewTarget: nextNew,
        customReviewTarget: nextRev,
      };
      setPersistedPlan(updatedPlan);
      saveDailyGoalPlan(updatedPlan);
      syncGlobalGoalTarget(nextNew + nextRev);
    },
    [persistedPlan, suggestedPlan.newWordsTarget, suggestedPlan.reviewsTarget, syncGlobalGoalTarget]
  );

  const handleResetToSuggested = useCallback(() => {
    const updatedPlan: PersistedDailyGoalPlan = {
      ...persistedPlan,
      customNewTarget: undefined,
      customReviewTarget: undefined,
    };
    setPersistedPlan(updatedPlan);
    saveDailyGoalPlan(updatedPlan);
    syncGlobalGoalTarget(suggestedPlan.totalTarget);
  }, [persistedPlan, suggestedPlan.totalTarget, syncGlobalGoalTarget]);

  // Candidate queues for 1-click study launch
  const recommendedNewQueue = useMemo(() => {
    const combined = [...snapshot.unseenWords, ...snapshot.box1RelearnWords];
    const seen = new Set<number>();
    const unique: WordItem[] = [];
    for (const w of combined) {
      if (!seen.has(w.id)) {
        seen.add(w.id);
        unique.push(w);
      }
      if (unique.length >= Math.max(3, activeNewTarget)) break;
    }
    return unique;
  }, [snapshot.unseenWords, snapshot.box1RelearnWords, activeNewTarget]);

  const recommendedReviewQueue = useMemo(() => {
    if (snapshot.dueReviewWords.length > 0) {
      return snapshot.dueReviewWords.slice(0, Math.max(3, activeReviewTarget));
    }
    return words
      .filter((w) => w.box >= 2)
      .sort((a, b) => a.next_review.localeCompare(b.next_review))
      .slice(0, 3);
  }, [snapshot.dueReviewWords, words, activeReviewTarget]);

  const handleStartNewWords = useCallback(() => {
    if (recommendedNewQueue.length > 0) {
      onSelectModeWithWord('cards', recommendedNewQueue[0]);
    } else {
      onSelectMode('studio');
    }
  }, [recommendedNewQueue, onSelectModeWithWord, onSelectMode]);

  const handleStartReviews = useCallback(() => {
    if (recommendedReviewQueue.length > 0) {
      onSelectModeWithWord('cards', recommendedReviewQueue[0]);
    } else {
      onSelectMode('quiz');
    }
  }, [recommendedReviewQueue, onSelectModeWithWord, onSelectMode]);

  return (
    <section
      aria-labelledby="daily-study-goals-heading"
      className="bg-slate-900/90 rounded-2xl p-6 sm:p-7 border border-slate-800 shadow-xl space-y-6"
    >
      {/* Top Header & Pace Segmented Selector */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-800">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span className="font-semibold text-amber-400 flex items-center gap-1.5">
              {suggestedPlan.focusStrategy === 'retention_first' ? (
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              ) : suggestedPlan.focusStrategy === 'accelerated_expansion' ? (
                <TrendingUp className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              ) : (
                <Target className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              )}
              <span>{suggestedPlan.strategyLabel}</span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">~{estimatedMinutes} dəq plan</span>
            {isTagFiltered && activeFilterLabel && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-slate-300 font-medium">{activeFilterLabel}</span>
              </>
            )}
          </div>

          <h3 id="daily-study-goals-heading" className="text-xl font-bold text-white">
            Gündəlik Öyrənmə Hədəfləri (Daily Study Goals)
          </h3>

          <p className="text-xs text-slate-400 max-w-2xl leading-relaxed">
            {suggestedPlan.rationale}
          </p>
        </div>

        {/* Interactive Pace Mode Segmented Control */}
        <div className="flex flex-wrap items-center gap-2 self-start lg:self-center shrink-0">
          <div
            role="group"
            aria-label="Öyrənmə tempi seçimi"
            className="flex items-center gap-1 p-1 rounded-xl bg-slate-950 border border-slate-800"
          >
            {(
              [
                { id: 'light', label: 'Yüngül' },
                { id: 'recommended', label: 'Optimal Tövsiyə' },
                { id: 'intensive', label: 'İntensiv' },
              ] as const
            ).map((tab) => {
              const active = persistedPlan.pace === tab.id && !isCustomized;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelectPace(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-amber-500 text-slate-950 font-bold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {isCustomized && (
            <button
              type="button"
              onClick={handleResetToSuggested}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              title="Alqoritmik tövsiyəyə sıfırla"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Tövsiyəyə Qayıt</span>
            </button>
          )}
        </div>
      </div>

      {/* Historical Telemetry Summary Strip (Unboxed clean typography with tabular numerals) */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400 font-mono tabular-nums bg-slate-950/70 px-4 py-3 rounded-xl border border-slate-800/80">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>
            7 günlük orta: <strong className="text-white">{snapshot.avgDailyCompleted7d} söz/gün</strong>
          </span>
          <span className="text-slate-700" aria-hidden="true">·</span>
          <span>
            Aktiv günlər: <strong className="text-white">{snapshot.activeDays7d}/7</strong>
          </span>
          <span className="text-slate-700" aria-hidden="true">·</span>
          <span>
            Tarixi dəqiqlik: <strong className="text-sky-400">%{snapshot.historicalAccuracy}</strong>
          </span>
          <span className="text-slate-700" aria-hidden="true">·</span>
          <span>
            Mənimsəmə: <strong className="text-emerald-400">%{snapshot.retentionRate}</strong>
          </span>
          <span className="text-slate-700" aria-hidden="true">·</span>
          <span>
            Sabahkı yük: <strong className="text-amber-400">{snapshot.tomorrowLoadCount} söz</strong>
          </span>
        </div>

        <div className="flex items-center gap-1.5 text-slate-300 font-sans font-semibold">
          <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="font-mono tabular-nums">
            Ümumi hədəf: {overallCompleted} / {activeTotalTarget} ({overallPct}%)
          </span>
        </div>
      </div>

      {/* Two-Column Core Goals Split: 1. New Words to Learn | 2. Reviews to Complete */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
        {/* PILLAR 1: New Words to Learn */}
        <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-5 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
                  <BookOpen className="w-4 h-4 shrink-0" />
                  <span>1. Öyrəniləcək Yeni Sözlər</span>
                </div>
                <p className="text-xs text-slate-400">
                  {snapshot.unseenWords.length > 0
                    ? `Bazada ${snapshot.unseenWords.length} toxunulmamış söz və ${snapshot.box1RelearnWords.length} Qutu-1 sözü var.`
                    : 'Bütün sözlər artıq dövriyyədədir — AI Studiya ilə yeni söz əlavə edə bilərsiniz.'}
                </p>
              </div>

              {/* Fine-tune Stepper */}
              <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 rounded-lg p-1 shrink-0">
                <button
                  type="button"
                  onClick={() => handleAdjustTarget('new', -1)}
                  aria-label="Yeni söz hədəfini azalt"
                  className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="px-2 text-xs font-bold font-mono tabular-nums text-white">
                  {activeNewTarget}
                </span>
                <button
                  type="button"
                  onClick={() => handleAdjustTarget('new', 1)}
                  aria-label="Yeni söz hədəfini artır"
                  className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Numeric Readout & Progress Bar */}
            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold text-white font-mono tabular-nums">
                    {Math.min(newWordsCompletedToday, activeNewTarget)}
                  </span>
                  <span className="text-sm text-slate-400 font-mono tabular-nums">
                    / {activeNewTarget} yeni söz
                  </span>
                </div>
                <span
                  className={`text-xs font-bold font-mono tabular-nums flex items-center gap-1 ${
                    newProgressPct >= 100 ? 'text-emerald-400' : 'text-slate-300'
                  }`}
                >
                  {newProgressPct >= 100 && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                  <span>%{newProgressPct}</span>
                </span>
              </div>

              <div className="w-full h-2 rounded-full bg-slate-900 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-400 transition-all duration-300"
                  style={{ width: `${newProgressPct}%` }}
                />
              </div>
            </div>

            {/* Suggested New Words Preview List */}
            {recommendedNewQueue.length > 0 && (
              <div className="pt-2 border-t border-slate-800/80 space-y-2">
                <span className="text-[11px] font-semibold text-slate-400 block">
                  Bugün üçün tövsiyə olunan yeni sözlər:
                </span>
                <div className="divide-y divide-slate-800/70">
                  {recommendedNewQueue.slice(0, 3).map((w) => (
                    <div
                      key={w.id}
                      className="py-1.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <button
                          type="button"
                          onClick={() => speakText(w.word)}
                          className="text-slate-400 hover:text-amber-400 shrink-0"
                          title="Tələffüzü dinlə"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                        <span className="font-bold text-slate-100 truncate">{w.word}</span>
                        <span className="text-slate-500 truncate">— {w.az}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectModeWithWord('cards', w)}
                        className="text-emerald-400 hover:text-emerald-300 font-semibold whitespace-nowrap shrink-0"
                      >
                        Öyrən ›
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleStartNewWords}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors whitespace-nowrap shrink-0"
          >
            {recommendedNewQueue.length > 0 ? (
              <>
                <span>Yeni Sözləri Öyrənməyə Başla ({activeNewTarget})</span>
                <ArrowRight className="w-4 h-4" />
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>AI Studiya ilə Yeni Sözlər Əlavə Et</span>
              </>
            )}
          </button>
        </div>

        {/* PILLAR 2: Reviews to Complete */}
        <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-5 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-400">
                  <Layers className="w-4 h-4 shrink-0" />
                  <span>2. Tamamlanacaq Təkrarlar (Spaced Repetition)</span>
                </div>
                <p className="text-xs text-slate-400">
                  {snapshot.dueReviewWords.length > 0
                    ? `Hazırda vaxtı çatmış ${snapshot.dueReviewWords.length} təkrar kartı növbədə gözləyir.`
                    : 'Vaxtı çatmış gecikən kart yoxdur — möhkəmləndirici sınaq edə bilərsiniz.'}
                </p>
              </div>

              {/* Fine-tune Stepper */}
              <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 rounded-lg p-1 shrink-0">
                <button
                  type="button"
                  onClick={() => handleAdjustTarget('review', -1)}
                  aria-label="Təkrar hədəfini azalt"
                  className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="px-2 text-xs font-bold font-mono tabular-nums text-white">
                  {activeReviewTarget}
                </span>
                <button
                  type="button"
                  onClick={() => handleAdjustTarget('review', 1)}
                  aria-label="Təkrar hədəfini artır"
                  className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Numeric Readout & Progress Bar */}
            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold text-white font-mono tabular-nums">
                    {Math.min(reviewsCompletedToday, activeReviewTarget)}
                  </span>
                  <span className="text-sm text-slate-400 font-mono tabular-nums">
                    / {activeReviewTarget} təkrar
                  </span>
                </div>
                <span
                  className={`text-xs font-bold font-mono tabular-nums flex items-center gap-1 ${
                    reviewProgressPct >= 100 ? 'text-emerald-400' : 'text-slate-300'
                  }`}
                >
                  {reviewProgressPct >= 100 && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                  <span>%{reviewProgressPct}</span>
                </span>
              </div>

              <div className="w-full h-2 rounded-full bg-slate-900 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    reviewProgressPct >= 100 ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                  style={{ width: `${reviewProgressPct}%` }}
                />
              </div>
            </div>

            {/* Priority Reviews Preview List */}
            {recommendedReviewQueue.length > 0 && (
              <div className="pt-2 border-t border-slate-800/80 space-y-2">
                <span className="text-[11px] font-semibold text-slate-400 block">
                  Prioritet təkrar növbəsi (Qutu və səhv sayına görə):
                </span>
                <div className="divide-y divide-slate-800/70">
                  {recommendedReviewQueue.slice(0, 3).map((w) => (
                    <div
                      key={w.id}
                      className="py-1.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <button
                          type="button"
                          onClick={() => speakText(w.word)}
                          className="text-slate-400 hover:text-amber-400 shrink-0"
                          title="Tələffüzü dinlə"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                        <span className="font-bold text-slate-100 truncate">{w.word}</span>
                        <span className="font-mono tabular-nums text-[11px] text-slate-400 shrink-0">
                          Q{w.box}
                          {(w.wrong || 0) > 0 ? ` · ${w.wrong} səhv` : ''}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectModeWithWord('cards', w)}
                        className="text-amber-400 hover:text-amber-300 font-semibold whitespace-nowrap shrink-0"
                      >
                        Təkrar ›
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleStartReviews}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-colors whitespace-nowrap shrink-0"
          >
            <span>
              {snapshot.dueReviewWords.length > 0
                ? `Növbədəki Təkrarları Tamamla (${activeReviewTarget})`
                : `Möhkəmləndirici Testə Keç (${activeReviewTarget})`}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </section>
  );
});
