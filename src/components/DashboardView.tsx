import React, { useState, useMemo, useCallback } from 'react';
import { 
  BarChart3, 
  Award, 
  AlertTriangle, 
  CheckCircle2, 
  Layers, 
  Flame, 
  BookOpen, 
  Calendar, 
  TrendingUp,
  Volume2,
  Sparkles,
  Download,
  Zap,
  Target,
  Trophy,
  Printer,
  ArrowRight,
  Shuffle,
  Tag,
  X,
  Plus,
  Search,
  Headphones,
  Stethoscope,
  PenTool,
  Puzzle,
} from 'lucide-react';
import { WordItem, LearningMode } from '../types';
import { exportToCSV, getTodayDateString } from '../utils/leitner';
import { speakText } from '../utils/audio';
import { exportToAnkiTxt, openPrintSummary, openPracticeWorksheetPDF } from '../utils/exportAnki';
import { loadUserStats, UserStats, addXP } from '../utils/gamification';
import { WordMetrics, computeWordMetrics } from '../utils/wordsStorage';
import {
  PRESET_WORD_TAGS,
  computeTagSummaries,
  getWordTags,
  normalizeTag,
  normalizeTagList,
  wordMatchesSelectedTags,
} from '../utils/tags';
import { LeaderboardCard } from './LeaderboardCard';
import { ForecastLoadCard } from './ForecastLoadCard';
import { LearnedWordsChart } from './LearnedWordsChart';
import { MasteryRadarCard } from './MasteryRadarCard';
import { DailyStudyGoalsCard } from './DailyStudyGoalsCard';
import { StudyInsightsCard } from './StudyInsightsCard';
import { ActivityHeatmapCard } from './ActivityHeatmapCard';
import confetti from 'canvas-confetti';

interface DashboardViewProps {
  words: WordItem[];
  metrics?: WordMetrics;
  streakDays: number;
  onUpdateWord?: (word: WordItem) => void;
  onSelectModeWithWord: (mode: LearningMode, word: WordItem) => void;
  onSelectMode: (mode: LearningMode) => void;
  onXpEarned?: (amount: number) => void;
}

const BOX_DESCRIPTIONS: Record<number, string> = {
  1: '1 gün sonra (Yeni və ya təkrar olunanlar)',
  2: '2 gün sonra (İlkin yaddaş)',
  3: '4 gün sonra (Möhkəmlənən)',
  4: '7 gün sonra (Dərin yaddaş)',
  5: '14 gün sonra (Tam mənimsənilmiş)',
};

export const DashboardView: React.FC<DashboardViewProps> = ({
  words,
  metrics,
  streakDays,
  onUpdateWord,
  onSelectModeWithWord,
  onSelectMode,
  onXpEarned,
}) => {
  const todayStr = useMemo(() => metrics?.todayStr || getTodayDateString(), [metrics?.todayStr]);
  const [currentUserStats, setCurrentUserStats] = useState<UserStats>(loadUserStats);
  const userStats = currentUserStats;

  // Interactive Category Tag Filter State
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [showTagBreakdown, setShowTagBreakdown] = useState<boolean>(false);
  const [showQuickTagAssignModal, setShowQuickTagAssignModal] = useState<boolean>(false);
  const [assignSearchQuery, setAssignSearchQuery] = useState<string>('');
  const [assignTargetTag, setAssignTargetTag] = useState<string>('Biznes');
  const [customNewTagInput, setCustomNewTagInput] = useState<string>('');

  const tagSummaries = useMemo(
    () => computeTagSummaries(words, todayStr),
    [words, todayStr]
  );

  const isTagFiltered = selectedTags.length > 0;

  const filteredWords = useMemo(() => {
    if (!isTagFiltered) return words;
    return words.filter((w) => wordMatchesSelectedTags(w, selectedTags));
  }, [words, selectedTags, isTagFiltered]);

  const handleToggleTagFilter = useCallback((tag: string) => {
    setSelectedTags((prev) => {
      const exists = prev.some((t) => t.toLocaleLowerCase('az-AZ') === tag.toLocaleLowerCase('az-AZ'));
      if (exists) {
        return prev.filter((t) => t.toLocaleLowerCase('az-AZ') !== tag.toLocaleLowerCase('az-AZ'));
      }
      return [...prev, tag];
    });
  }, []);

  const handleSelectSingleTag = useCallback((tag: string) => {
    setSelectedTags((prev) =>
      prev.length === 1 && prev[0].toLocaleLowerCase('az-AZ') === tag.toLocaleLowerCase('az-AZ')
        ? []
        : [tag]
    );
  }, []);

  const handleClearTagFilter = useCallback(() => {
    setSelectedTags([]);
  }, []);

  // Compute or reuse memoized word statistics (global when unfiltered, dynamic O(N) when tag-filtered)
  const activeMetrics = useMemo(() => {
    if (!isTagFiltered && metrics) {
      return metrics;
    }
    return computeWordMetrics(filteredWords, todayStr);
  }, [isTagFiltered, metrics, filteredWords, todayStr]);

  const {
    masteredCount,
    totalWords,
    boxCounts,
    maxBoxVal,
    totalCorrect,
    totalAttempts,
    accuracy,
    difficultWords,
    dueCount,
    dueWordsList,
  } = activeMetrics;

  const priorityPracticeWord = useMemo(() => {
    if (dueWordsList.length > 0) return dueWordsList[0];
    if (filteredWords.length > 0) return filteredWords[0];
    return null;
  }, [dueWordsList, filteredWords]);

  const assignableWordsList = useMemo(() => {
    const q = assignSearchQuery.trim().toLowerCase();
    const base = q
      ? words.filter(
          (w) =>
            w.word.toLowerCase().includes(q) ||
            w.az.toLowerCase().includes(q) ||
            getWordTags(w).some((t) => t.toLowerCase().includes(q))
        )
      : words;
    return base.slice(0, 20);
  }, [words, assignSearchQuery]);

  const handleToggleTagOnWord = useCallback(
    (word: WordItem, tagToToggle: string) => {
      if (!onUpdateWord) return;
      const norm = normalizeTag(tagToToggle);
      if (!norm) return;
      const current = getWordTags(word);
      const exists = current.some(
        (t) => t.toLocaleLowerCase('az-AZ') === norm.toLocaleLowerCase('az-AZ')
      );
      const next = exists
        ? current.filter((t) => t.toLocaleLowerCase('az-AZ') !== norm.toLocaleLowerCase('az-AZ'))
        : normalizeTagList([...current, norm]);

      if (next.length === 0) return;

      onUpdateWord({
        ...word,
        tags: next,
        category: next[0] || word.category,
      });
    },
    [onUpdateWord]
  );

  const handleCreateCustomTagAndSelect = useCallback(() => {
    const norm = normalizeTag(customNewTagInput);
    if (!norm) return;
    setAssignTargetTag(norm);
    setCustomNewTagInput('');
  }, [customNewTagInput]);

  const xpProgress = userStats.xp % 100;
  const dailyGoalPercent = Math.min(
    100,
    Math.round(((userStats.dailyCompletedToday || 0) / (userStats.dailyGoalTarget || 20)) * 100)
  );

  // Daily Challenge Logic: 3-5 specific words suggested for today
  const challengeStorageKey = `wordbrick_daily_challenge_${todayStr}`;
  const [challengeData, setChallengeData] = useState<{ wordIds: number[]; completedIds: number[] }>(() => {
    try {
      const stored = localStorage.getItem(challengeStorageKey);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (e) {}

    // Pick top 4 priority words for today's mission
    const candidates = [...words].sort((a, b) => {
      const aDue = a.next_review <= todayStr ? 1 : 0;
      const bDue = b.next_review <= todayStr ? 1 : 0;
      if (aDue !== bDue) return bDue - aDue;
      return (b.wrong || 0) - (a.wrong || 0);
    });

    const chosen = candidates.slice(0, 4);
    const chosenIds = chosen.length > 0 ? chosen.map((w) => w.id) : words.slice(0, 4).map((w) => w.id);
    const initialObj = { wordIds: chosenIds, completedIds: [] };
    try {
      localStorage.setItem(challengeStorageKey, JSON.stringify(initialObj));
    } catch (e) {}
    return initialObj;
  });

  const challengeWords = useMemo(() => {
    if (metrics?.wordsById) {
      const resolved: WordItem[] = [];
      for (const id of challengeData.wordIds) {
        const w = metrics.wordsById.get(id);
        if (w) resolved.push(w);
      }
      return resolved;
    }
    const idSet = new Set(challengeData.wordIds);
    return words.filter((w) => idSet.has(w.id));
  }, [challengeData.wordIds, metrics?.wordsById, words]);

  const challengeCompletedSet = useMemo(
    () => new Set(challengeData.completedIds),
    [challengeData.completedIds]
  );

  const challengeCompletedCount = useMemo(
    () =>
      challengeWords.filter(
        (w) => challengeCompletedSet.has(w.id) || (w.next_review > todayStr && w.box >= 2)
      ).length,
    [challengeWords, challengeCompletedSet, todayStr]
  );

  const challengePercent = challengeWords.length > 0
    ? Math.round((challengeCompletedCount / challengeWords.length) * 100)
    : 0;

  const handleToggleChallengeWord = useCallback((wordId: number) => {
    setChallengeData((prev) => {
      const isAlreadyCompleted = prev.completedIds.includes(wordId);
      let newCompleted: number[];

      if (isAlreadyCompleted) {
        newCompleted = prev.completedIds.filter((id) => id !== wordId);
      } else {
        newCompleted = [...prev.completedIds, wordId];
        addXP(10);
        setCurrentUserStats(loadUserStats());
        if (onXpEarned) onXpEarned(10);
        confetti({ particleCount: 35, spread: 50, origin: { y: 0.7 } });

        if (challengeWords.length > 0 && newCompleted.length >= challengeWords.length) {
          setTimeout(() => {
            addXP(40);
            setCurrentUserStats(loadUserStats());
            if (onXpEarned) onXpEarned(40);
            confetti({ particleCount: 120, spread: 90, origin: { y: 0.5 } });
          }, 300);
        }
      }

      const updated = { ...prev, completedIds: newCompleted };
      try {
        localStorage.setItem(challengeStorageKey, JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });
  }, [challengeWords.length, challengeStorageKey, onXpEarned]);

  const handleShuffleChallenge = useCallback(() => {
    const pool = filteredWords.length >= 4 ? filteredWords : words;
    const shuffled = [...pool].map((v) => ({ v, r: Math.random() })).sort((a, b) => a.r - b.r).map(({ v }) => v);
    const newWordIds = shuffled.slice(0, 4).map((w) => w.id);
    const updated = { wordIds: newWordIds, completedIds: [] };
    setChallengeData(updated);
    try {
      localStorage.setItem(challengeStorageKey, JSON.stringify(updated));
    } catch (e) {}
  }, [filteredWords, words, challengeStorageKey]);

  const handleRefreshUserStats = useCallback(() => {
    setCurrentUserStats(loadUserStats());
  }, []);

  const handleGoalTargetUpdated = useCallback((updatedStats: UserStats) => {
    setCurrentUserStats(updatedStats);
  }, []);

  const handleExportAnalyticsCSV = useCallback(() => {
    const csvContent = exportToCSV(filteredWords);
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    const suffix = isTagFiltered ? `_${selectedTags.join('_').toLowerCase()}` : '';
    link.setAttribute('download', `wordbrick_analytics${suffix}_${todayStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [filteredWords, isTagFiltered, selectedTags, todayStr]);

  const handleStartFilteredReview = useCallback(() => {
    if (isTagFiltered && priorityPracticeWord) {
      onSelectModeWithWord('cards', priorityPracticeWord);
    } else {
      onSelectMode('cards');
    }
  }, [isTagFiltered, priorityPracticeWord, onSelectModeWithWord, onSelectMode]);

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-8 animate-fade-in">
      {/* Title & Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-amber-500" />
            <span>Statistika, Səviyyə və Portfel Paneli</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Leitner interval təkrarı, kateqoriya analitikası, XP səviyyəsi və nailiyyət hesabatı
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => exportToAnkiTxt(filteredWords)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold border border-slate-700 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 text-blue-400" />
            <span>Anki İxrac</span>
          </button>

          <button
            onClick={() => openPrintSummary(filteredWords)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold border border-slate-700 whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5 text-emerald-400" />
            <span>PDF Xülasə</span>
          </button>

          <button
            onClick={() =>
              openPracticeWorksheetPDF(
                filteredWords,
                isTagFiltered ? `(${selectedTags.join(', ')})` : ''
              )
            }
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-semibold border border-amber-500/30 whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5 text-amber-400" />
            <span>A4 Çalışma Vərəqi</span>
          </button>

          <button
            onClick={() => onSelectMode('placement')}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-sky-300 text-xs font-semibold border border-sky-500/30 whitespace-nowrap shrink-0"
          >
            <Target className="w-3.5 h-3.5 text-sky-400" />
            <span>Səviyyə Testi</span>
          </button>

          <button
            onClick={handleStartFilteredReview}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-md transition-all active:scale-95 whitespace-nowrap shrink-0 font-mono tabular-nums"
          >
            <Layers className="w-4 h-4" />
            <span>Təkrara Başla ({dueCount})</span>
          </button>
        </div>
      </div>

      {/* Quick Launch Strip for New Interactive Modules */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
        {[
          { id: 'reader' as LearningMode, label: 'Oxu Klubu', sub: 'İkidilli məqalələr', icon: BookOpen, color: 'text-sky-400' },
          { id: 'audio' as LearningMode, label: 'Yol Audio', sub: 'Əlsiz fasiləsiz dinləmə', icon: Headphones, color: 'text-indigo-400' },
          { id: 'clinic' as LearningMode, label: 'Səhv Klinikası', sub: 'Səhv dəftəri & cütlüklər', icon: Stethoscope, color: 'text-rose-400' },
          { id: 'writing' as LearningMode, label: 'Yazı Emalatxanası', sub: 'E-poçt & IELTS rəyi', icon: PenTool, color: 'text-emerald-400' },
          { id: 'roots' as LearningMode, label: 'Kök & Şəkilçi', sub: 'Söz qurma laboratoriyası', icon: Puzzle, color: 'text-amber-400' },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectMode(item.id)}
              className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 text-left transition-colors"
            >
              <Icon className={`w-4 h-4 shrink-0 ${item.color}`} />
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate">{item.label}</div>
                <div className="text-[10px] text-slate-400 truncate">{item.sub}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Category (Tag) Filter & Grouping Control Bar */}
      <section className="bg-slate-900/90 rounded-2xl p-5 sm:p-6 border border-slate-800 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <Tag className="w-4 h-4 text-amber-400 shrink-0" />
              <h3 className="text-base font-bold text-white">
                Kateqoriyalar (Tag) üzrə Dashboard Filtri
              </h3>
            </div>
            <p className="text-xs text-slate-400">
              «Biznes», «Akademik», «Gündəlik» və digər kateqoriyaları seçərək bütün qrafikləri, Leitner qutularını və göstəriciləri filtrləyin.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onUpdateWord && (
              <button
                type="button"
                onClick={() => setShowQuickTagAssignModal(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5 text-amber-400" />
                <span>Tag İdarəetməsi</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowTagBreakdown((prev) => !prev)}
              className="px-3 py-1.5 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              {showTagBreakdown ? 'Kateqoriya Cədvəlini Gizlət' : 'Kateqoriya İcmalı'}
            </button>

            {isTagFiltered && (
              <button
                type="button"
                onClick={handleClearTagFilter}
                className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-xs font-bold transition-colors whitespace-nowrap shrink-0"
              >
                <X className="w-3.5 h-3.5" />
                <span>Filtri Sıfırla</span>
              </button>
            )}
          </div>
        </div>

        {/* Interactive Tag Filter Buttons */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <button
            type="button"
            onClick={handleClearTagFilter}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 font-mono tabular-nums ${
              !isTagFiltered
                ? 'bg-amber-500 text-slate-950 font-bold'
                : 'bg-slate-950 text-slate-300 hover:bg-slate-800 border border-slate-800'
            }`}
          >
            Hamısı ({words.length})
          </button>

          {tagSummaries.map((item) => {
            const isSelected = selectedTags.some(
              (t) => t.toLocaleLowerCase('az-AZ') === item.tag.toLocaleLowerCase('az-AZ')
            );
            return (
              <button
                key={item.tag}
                type="button"
                onClick={() => handleToggleTagFilter(item.tag)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 font-mono tabular-nums ${
                  isSelected
                    ? 'bg-amber-500 text-slate-950 font-bold'
                    : 'bg-slate-950 text-slate-300 hover:bg-slate-800 border border-slate-800'
                }`}
              >
                #{item.tag} ({item.count})
              </button>
            );
          })}
        </div>

        {/* Active Filter Unboxed Summary & Quick Practice Action */}
        {isTagFiltered && (
          <div className="pt-3 border-t border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300 font-mono tabular-nums">
              <span className="text-amber-400 font-bold">
                Aktiv filtr: {selectedTags.map((t) => `#${t}`).join(', ')}
              </span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span>{totalWords} söz</span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span>{masteredCount} öyrənilib</span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span>{dueCount} təkrar gözləyir</span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span>%{accuracy} dəqiqlik</span>
            </div>

            {priorityPracticeWord ? (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onSelectModeWithWord('cards', priorityPracticeWord)}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-colors whitespace-nowrap shrink-0"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Bu Kateqoriyanı Məşq Et</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSelectModeWithWord('sentences', priorityPracticeWord)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold text-xs transition-colors whitespace-nowrap shrink-0"
                >
                  <BookOpen className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Cümlələr</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 shrink-0">
                {onUpdateWord && (
                  <button
                    type="button"
                    onClick={() => {
                      setAssignTargetTag(selectedTags[0] || 'Biznes');
                      setShowQuickTagAssignModal(true);
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs whitespace-nowrap shrink-0"
                  >
                    Sözlərə Bu Tag-ı Təyin Et
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onSelectMode('studio')}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold text-xs whitespace-nowrap shrink-0"
                >
                  AI Studiya ilə Əlavə Et
                </button>
              </div>
            )}
          </div>
        )}

        {/* Collapsible Category Comparison Table */}
        {showTagBreakdown && (
          <div className="pt-3 border-t border-slate-800 overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2 pr-4 font-semibold">Kateqoriya (Tag)</th>
                  <th className="py-2 px-3 text-right font-semibold">Söz Sayı</th>
                  <th className="py-2 px-3 text-right font-semibold">Öyrənilib (Qutu 4-5)</th>
                  <th className="py-2 px-3 text-right font-semibold">Gözləyən Təkrar</th>
                  <th className="py-2 px-3 text-right font-semibold">Dəqiqlik</th>
                  <th className="py-2 pl-3 text-right font-semibold">Əməliyyat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 font-mono tabular-nums">
                {tagSummaries.map((row) => {
                  const masteredPct = row.count > 0 ? Math.round((row.masteredCount / row.count) * 100) : 0;
                  const active = selectedTags.some(
                    (t) => t.toLocaleLowerCase('az-AZ') === row.tag.toLocaleLowerCase('az-AZ')
                  );
                  return (
                    <tr key={row.tag} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-2.5 pr-4 font-sans font-bold text-white">
                        #{row.tag}
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-200">{row.count}</td>
                      <td className="py-2.5 px-3 text-right text-emerald-400">
                        {row.masteredCount} (%{masteredPct})
                      </td>
                      <td className="py-2.5 px-3 text-right text-amber-400">{row.dueCount}</td>
                      <td className="py-2.5 px-3 text-right text-sky-400">%{row.accuracy}</td>
                      <td className="py-2.5 pl-3 text-right font-sans">
                        <button
                          type="button"
                          onClick={() => handleSelectSingleTag(row.tag)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                            active
                              ? 'bg-amber-500 text-slate-950 font-bold'
                              : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                          }`}
                        >
                          {active ? 'Aktivdir' : 'Filtrlə'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Empty State when a Tag Filter matches 0 words */}
      {isTagFiltered && filteredWords.length === 0 && (
        <div className="bg-slate-900/90 rounded-2xl p-8 border border-slate-800 text-center space-y-3">
          <p className="text-base font-bold text-white">
            Seçilmiş kateqoriyada ({selectedTags.map((t) => `#${t}`).join(', ')}) hələ söz yoxdur
          </p>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Mövcud sözlərinizə bu kateqoriya tag-ını təyin edə və ya AI Studiya vasitəsilə yeni sözlər yarada bilərsiniz.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            {onUpdateWord && (
              <button
                type="button"
                onClick={() => {
                  setAssignTargetTag(selectedTags[0] || 'Biznes');
                  setShowQuickTagAssignModal(true);
                }}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
              >
                Mövcud Sözlərə Tag Təyin Et
              </button>
            )}
            <button
              type="button"
              onClick={handleClearTagFilter}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold text-xs"
            >
              Bütün Sözlərə Qayıt
            </button>
          </div>
        </div>
      )}

      {/* 4 Key Metrics (Dynamically updated by active Category Tag Filter) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-800/80 rounded-2xl p-5 border border-slate-700/80 shadow-lg">
          <div className="flex items-center justify-between text-slate-400 text-xs font-semibold mb-2">
            <span>Öyrənilən Sözlər</span>
            <Award className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-3xl font-extrabold text-emerald-400 font-mono tabular-nums">{masteredCount}</div>
          <p className="text-[11px] text-slate-400 mt-1 font-mono tabular-nums">
            Qutu 4 və 5 ({totalWords > 0 ? Math.round((masteredCount / totalWords) * 100) : 0}%)
          </p>
        </div>

        <div className="bg-slate-800/80 rounded-2xl p-5 border border-slate-700/80 shadow-lg">
          <div className="flex items-center justify-between text-slate-400 text-xs font-semibold mb-2">
            <span>Bugünlük Təkrar</span>
            <Calendar className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-3xl font-extrabold text-amber-400 font-mono tabular-nums">{dueCount}</div>
          <p className="text-[11px] text-slate-400 mt-1 font-mono tabular-nums">
            {isTagFiltered ? `${totalWords} seçilmiş sözdən` : 'Tarixi çatmış kartlar'}
          </p>
        </div>

        <div className="bg-slate-800/80 rounded-2xl p-5 border border-slate-700/80 shadow-lg">
          <div className="flex items-center justify-between text-slate-400 text-xs font-semibold mb-2">
            <span>Dəqiqlik Dərəcəsi</span>
            <TrendingUp className="w-4 h-4 text-blue-400" />
          </div>
          <div className="text-3xl font-extrabold text-blue-400 font-mono tabular-nums">%{accuracy}</div>
          <p className="text-[11px] text-slate-400 mt-1 font-mono tabular-nums">
            {totalCorrect} düzgün / {totalAttempts} cəhd
          </p>
        </div>

        <div className="bg-slate-800/80 rounded-2xl p-5 border border-slate-700/80 shadow-lg">
          <div className="flex items-center justify-between text-slate-400 text-xs font-semibold mb-2">
            <span>Öyrənmə Zənciri</span>
            <Flame className="w-4 h-4 text-orange-500 fill-orange-500" />
          </div>
          <div className="text-3xl font-extrabold text-orange-400 font-mono tabular-nums">{streakDays} gün</div>
          <p className="text-[11px] text-slate-400 mt-1 font-mono">
            Fasiləsiz ardıcıllıq
          </p>
        </div>
      </div>

      {/* Gamification Bar: Level, XP & Daily Goal */}
      <div className="bg-gradient-to-r from-amber-500/10 via-slate-800/80 to-indigo-500/10 rounded-2xl p-6 border border-amber-500/30 shadow-xl grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Level & XP */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500 to-orange-500 flex items-center justify-center font-extrabold text-slate-950 text-lg shadow-md shadow-amber-500/30 font-mono tabular-nums">
                {userStats.level}
              </div>
              <div>
                <h4 className="font-bold text-white text-base">Səviyyə {userStats.level} Tələbə</h4>
                <p className="text-xs text-amber-400 font-semibold font-mono tabular-nums">{userStats.xp} Ümumi XP</p>
              </div>
            </div>
            <span className="text-xs font-mono text-slate-400 tabular-nums">{xpProgress} / 100 XP</span>
          </div>

          <div className="w-full bg-slate-900 h-2.5 rounded-full overflow-hidden p-0.5 border border-slate-800">
            <div
              className="bg-gradient-to-r from-amber-500 to-orange-500 h-full rounded-full transition-all duration-500"
              style={{ width: `${xpProgress}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-400">Növbəti səviyyə üçün {100 - xpProgress} XP lazımdır.</p>
        </div>

        {/* Daily Goal */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Target className="w-5 h-5 text-emerald-400" />
              <h4 className="font-bold text-white text-sm">Gündəlik Hədəf (Söz təkrarı)</h4>
            </div>
            <span className="text-xs font-bold text-emerald-400 font-mono tabular-nums">
              {userStats.dailyCompletedToday} / {userStats.dailyGoalTarget} ({dailyGoalPercent}%)
            </span>
          </div>

          <div className="w-full bg-slate-900 h-2.5 rounded-full overflow-hidden p-0.5 border border-slate-800">
            <div
              className="bg-emerald-500 h-full rounded-full transition-all duration-500"
              style={{ width: `${dailyGoalPercent}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-400">
            {dailyGoalPercent >= 100 ? 'Təbriklər! Bugünlük hədəfinizi tamamladınız!' : `Hədəfə çatmaq üçün daha ${Math.max(0, userStats.dailyGoalTarget - userStats.dailyCompletedToday)} təkrar qaldı.`}
          </p>
        </div>
      </div>

      {/* Adaptive Daily Study Goals (Historical Progress Driven: New Words + Reviews) */}
      <DailyStudyGoalsCard
        words={filteredWords}
        streakDays={streakDays}
        userStats={userStats}
        isTagFiltered={isTagFiltered}
        activeFilterLabel={
          isTagFiltered ? selectedTags.map((t) => `#${t}`).join(', ') : undefined
        }
        onGoalTargetUpdated={handleGoalTargetUpdated}
        onSelectModeWithWord={onSelectModeWithWord}
        onSelectMode={onSelectMode}
      />

      {/* Study Insights: Dynamic Pace Advice, Motivation & Weakest Topic Remediation */}
      <StudyInsightsCard
        words={filteredWords}
        allWords={words}
        streakDays={streakDays}
        userStats={userStats}
        isTagFiltered={isTagFiltered}
        selectedTags={selectedTags}
        onFilterByTag={handleSelectSingleTag}
        onSelectModeWithWord={onSelectModeWithWord}
        onSelectMode={onSelectMode}
      />

      {/* 18-Week Activity Heatmap & Pomodoro Focus Tracker */}
      <ActivityHeatmapCard words={filteredWords} userStats={userStats} />

      {/* Mastery Radar Visualization: Grammatical Categories & Vocabulary Themes (Recharts RadarChart) */}
      <MasteryRadarCard
        words={filteredWords}
        onSelectModeWithWord={onSelectModeWithWord}
        onSelectMode={onSelectMode}
      />

      {/* 7-Day Learned Words Interactive Bar Chart (Recharts) */}
      <LearnedWordsChart
        words={filteredWords}
        dailyGoalTarget={userStats.dailyGoalTarget || 20}
        dailyCompletedToday={userStats.dailyCompletedToday || 0}
      />

      {/* 7-Day Forecasted Review Workload Calendar */}
      <ForecastLoadCard
        words={filteredWords}
        onSelectModeWithWord={onSelectModeWithWord}
        onSelectMode={onSelectMode}
      />

      {/* Leitner Box Distribution Chart */}
      <div className="bg-slate-800/80 rounded-2xl p-6 border border-slate-700/80 shadow-xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Layers className="w-5 h-5 text-amber-500" />
            <span>Leitner Qutuları üzrə Söz Paylanması</span>
          </h3>
          {isTagFiltered && (
            <span className="text-xs text-amber-400 font-mono tabular-nums">
              Filtr: {selectedTags.map((t) => `#${t}`).join(', ')} ({totalWords} söz)
            </span>
          )}
        </div>

        <div className="space-y-3 pt-2">
          {[1, 2, 3, 4, 5].map((boxNum) => {
            const count = boxCounts[boxNum] || 0;
            const percentage = Math.round((count / maxBoxVal) * 100);
            const totalPercent = totalWords > 0 ? Math.round((count / totalWords) * 100) : 0;

            const barColors: Record<number, string> = {
              1: 'bg-rose-500',
              2: 'bg-orange-500',
              3: 'bg-amber-500',
              4: 'bg-teal-500',
              5: 'bg-emerald-500',
            };

            return (
              <div key={boxNum} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 font-bold text-slate-200">
                    <span className="w-5 h-5 rounded-md bg-slate-900 flex items-center justify-center text-amber-400 font-mono text-[11px] tabular-nums">
                      {boxNum}
                    </span>
                    <span>Qutu {boxNum}</span>
                    <span className="text-[11px] font-normal text-slate-400 hidden sm:inline">
                      ({BOX_DESCRIPTIONS[boxNum]})
                    </span>
                  </div>
                  <div className="font-mono text-xs text-slate-300 tabular-nums">
                    <strong className="text-white">{count}</strong> söz ({totalPercent}%)
                  </div>
                </div>

                <div className="w-full bg-slate-900 h-3 rounded-full overflow-hidden p-0.5 border border-slate-800">
                  <div
                    className={`${barColors[boxNum]} h-full rounded-full transition-all duration-500`}
                    style={{ width: `${Math.max(percentage, count > 0 ? 4 : 0)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Top 5 Most Difficult Words */}
      <div className="bg-slate-800/80 rounded-2xl p-6 border border-slate-700/80 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-rose-400" />
            <h3 className="text-base font-bold text-white">
              Ən Çox Səhv Edilən 5 Söz (Diqqət Tələb Edənlər)
            </h3>
          </div>
          <span className="text-xs text-slate-400">
            {isTagFiltered ? `${selectedTags.map((t) => `#${t}`).join(', ')} üzrə` : 'Səhv sayına görə ilk 5 söz'}
          </span>
        </div>

        {difficultWords.length === 0 ? (
          <div className="py-8 text-center text-slate-500 text-xs">
            {isTagFiltered
              ? 'Seçilmiş kateqoriyada səhv qeydə alınmış söz yoxdur.'
              : 'Hələ heç bir sözdə səhv qeydə alınmayıb. Əla nəticə!'}
          </div>
        ) : (
          <div className="divide-y divide-slate-700/60">
            {difficultWords.map((w) => {
              const wTags = getWordTags(w);
              return (
                <div key={w.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-rose-500/10 text-rose-400 flex items-center justify-center font-bold text-xs border border-rose-500/20 font-mono tabular-nums">
                      {w.wrong}x
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-white text-sm">{w.word}</span>
                        <button
                          onClick={() => speakText(w.word)}
                          className="text-slate-400 hover:text-amber-400"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                        <span className="text-[11px] text-slate-500">
                          {wTags.map((t) => `#${t}`).join(' · ')}
                        </span>
                      </div>
                      <span className="text-xs text-slate-400">{w.az}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => onSelectModeWithWord('cards', w)}
                      className="px-2.5 py-1 rounded-lg bg-slate-700/60 hover:bg-slate-700 text-slate-300 text-xs font-semibold whitespace-nowrap shrink-0"
                    >
                      Təkrar Et
                    </button>
                    <button
                      onClick={() => onSelectModeWithWord('bricks', w)}
                      className="px-2.5 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 text-xs font-semibold whitespace-nowrap shrink-0"
                    >
                      Kərpic Qur
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Daily Challenge Feature (Günün Xüsusi Sınağı - 4 Söz) */}
      <div className="bg-gradient-to-b from-slate-800/95 to-slate-900 rounded-2xl p-6 sm:p-7 border border-amber-500/40 shadow-2xl space-y-6 relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-700/60 pb-5">
          <div>
            <div className="flex items-center gap-2 text-xs text-amber-400 font-semibold mb-1">
              <span>Günün Çağırışı</span>
              <span aria-hidden="true">·</span>
              <span className="text-slate-400">Günün 4 xüsusi sözü</span>
            </div>
            <h3 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
              <span>Bugünlük Söz Missiyası</span>
              <Sparkles className="w-5 h-5 text-amber-400 fill-current" />
            </h3>
            <p className="text-xs text-slate-300 mt-0.5">
              Alqoritm tərəfindən lüğətinizdən seçilmiş bu 4 sözü tamamlayaraq gündəlik hədəfinizə çatın və bonus XP qazanın.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <button
              onClick={handleShuffleChallenge}
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold border border-slate-700 transition-colors whitespace-nowrap shrink-0"
              title="Başqa 4 söz təklif et"
            >
              <Shuffle className="w-3.5 h-3.5 text-amber-400" />
              <span>Yenilə</span>
            </button>

            <div className="bg-slate-900/90 rounded-2xl p-4 border border-slate-700/80 min-w-[240px] space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-300 flex items-center gap-1.5">
                  <Target className="w-4 h-4 text-amber-400" />
                  <span>Sınaq Tərəqqisi:</span>
                </span>
                <span className="font-extrabold text-amber-400 font-mono text-sm tabular-nums">
                  {challengeCompletedCount} / {challengeWords.length} (%{challengePercent})
                </span>
              </div>

              <div className="w-full bg-slate-950 h-3 rounded-full overflow-hidden p-0.5 border border-slate-800">
                <div
                  className={`h-full rounded-full transition-all duration-700 ${
                    challengePercent >= 100
                      ? 'bg-gradient-to-r from-emerald-400 to-emerald-500 shadow-md shadow-emerald-500/30'
                      : 'bg-gradient-to-r from-amber-500 to-orange-500'
                  }`}
                  style={{ width: `${challengePercent}%` }}
                />
              </div>

              {challengePercent >= 100 ? (
                <p className="text-[11px] font-bold text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Günün sınağı tamamlandı! +40 XP qazanıldı</span>
                </p>
              ) : (
                <p className="text-[11px] text-slate-400">
                  Tamamlamaq üçün daha {challengeWords.length - challengeCompletedCount} söz qalıb
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {challengeWords.map((w, idx) => {
            const isCompleted = challengeCompletedSet.has(w.id) || (w.next_review > todayStr && w.box >= 2);
            const wTags = getWordTags(w);

            return (
              <div
                key={w.id}
                className={`rounded-2xl p-4 border transition-all duration-300 flex flex-col justify-between ${
                  isCompleted
                    ? 'bg-slate-800/50 border-emerald-500/40 ring-1 ring-emerald-500/20 shadow-md shadow-emerald-950/20'
                    : 'bg-slate-800/80 border-slate-700/80 hover:border-amber-500/50 hover:bg-slate-800 shadow-lg'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                      #{idx + 1} · {wTags[0]}
                    </span>

                    <button
                      onClick={() => handleToggleChallengeWord(w.id)}
                      className={`flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-lg border transition-all ${
                        isCompleted
                          ? 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30 hover:bg-emerald-500/25'
                          : 'text-slate-400 bg-slate-900 border-slate-700 hover:text-amber-400 hover:border-amber-500/40'
                      }`}
                      title={isCompleted ? 'Tamamlanıb (XP qazanıldı)' : 'Tamamlandı kimi qeyd et (+10 XP)'}
                    >
                      <CheckCircle2 className={`w-3 h-3 ${isCompleted ? 'text-emerald-400' : 'text-slate-500'}`} />
                      <span>{isCompleted ? 'Tamam' : '+10 XP'}</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between">
                    <h4 className="font-extrabold text-white text-lg tracking-tight">
                      {w.word}
                    </h4>
                    <button
                      onClick={() => speakText(w.word)}
                      className="text-slate-400 hover:text-amber-400 p-1 transition-colors"
                      title="Sözü səsləndir"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>

                  {w.phonetic && (
                    <p className="text-[11px] font-mono text-amber-400/90 mb-1.5">
                      {w.phonetic}
                    </p>
                  )}

                  <p className="text-xs font-semibold text-slate-200 line-clamp-2 mt-1 leading-snug">
                    {w.az}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-700/60 flex items-center justify-between gap-1.5">
                  <button
                    onClick={() => onSelectModeWithWord('cards', w)}
                    className="flex-1 py-1.5 px-2 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 text-xs font-bold transition-colors text-center border border-amber-500/20"
                    title="Bu sözlə kartı aç"
                  >
                    Kart
                  </button>
                  <button
                    onClick={() => onSelectModeWithWord('bricks', w)}
                    className="py-1.5 px-2 rounded-lg bg-slate-700/60 hover:bg-slate-700 text-slate-300 text-xs font-medium transition-colors"
                    title="Kərpic cümlə yaz"
                  >
                    Kərpic
                  </button>
                  <button
                    onClick={() => onSelectModeWithWord('shadowing', w)}
                    className="py-1.5 px-2 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 text-xs font-medium transition-colors"
                    title="Kölgə tələffüz məşqi"
                  >
                    Kölgə
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="text-slate-400 flex items-center gap-1.5">
            <Zap className="w-4 h-4 text-amber-400" />
            <span>Hər 4 sözü tamamladıqda avtomatik <strong>+40 Bonus XP</strong> qazanırsınız!</span>
          </div>

          <button
            onClick={() => {
              if (challengeWords.length > 0) {
                onSelectModeWithWord('cards', challengeWords[0]);
              }
            }}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-xs shadow-lg shadow-orange-500/20 active:scale-95 transition-all whitespace-nowrap shrink-0"
          >
            <span>Missiyanı Başlat (Kartlar)</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* LocalStorage-based Leaderboard with AI Virtual Rivals */}
      <LeaderboardCard
        userDailyXp={userStats.dailyXpEarnedToday || 0}
        userTotalXp={userStats.xp}
        userStreak={streakDays}
        onSelectMode={onSelectMode}
        onXpChange={handleRefreshUserStats}
      />

      {/* Badges / Achievements Grid */}
      <div className="bg-slate-800/80 rounded-2xl p-6 border border-slate-700/80 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-400" />
            <span>Nailiyyət Nişanları (Badges)</span>
          </h3>
          <span className="text-xs text-slate-400 font-mono tabular-nums">
            {userStats.badges.filter((b) => b.unlocked).length} / {userStats.badges.length} Qazanılıb
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-2">
          {userStats.badges.map((b) => (
            <div
              key={b.id}
              className={`p-3 rounded-xl border text-center transition-all ${
                b.unlocked
                  ? 'bg-amber-500/10 border-amber-500/40 text-slate-200 shadow-md'
                  : 'bg-slate-900/50 border-slate-800 text-slate-500 opacity-60'
              }`}
            >
              <div className="text-3xl mb-1">{b.icon}</div>
              <div className="font-bold text-xs text-white">{b.name}</div>
              <p className="text-[10px] text-slate-400 mt-1 line-clamp-2 leading-tight">
                {b.description}
              </p>
              {b.unlocked && (
                <span className="inline-block mt-2 text-[9px] uppercase font-bold text-amber-400">
                  Qazanılıb ✓
                </span>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* CSV Export & Share */}
      <div className="bg-gradient-to-r from-slate-900 to-slate-800 rounded-2xl p-6 border border-slate-700 flex flex-col md:flex-row items-center justify-between gap-4">
        <div>
          <h4 className="text-sm font-bold text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span>Analitik Portfeli və CSV Uyğunluğu</span>
          </h4>
          <p className="text-xs text-slate-400 mt-1">
            {isTagFiltered
              ? `Seçilmiş kateqoriya (${selectedTags.map((t) => `#${t}`).join(', ')}) üzrə ${filteredWords.length} sözü tag məlumatları ilə birlikdə CSV kimi endirə bilərsiniz.`
              : 'Bütün irəliləyişinizi və kateqoriya tag-larını birbaşa CSV formatında ixrac edib paylaşa bilərsiniz.'}
          </p>
        </div>

        <button
          onClick={handleExportAnalyticsCSV}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Analitika CSV Endir</span>
        </button>
      </div>

      {/* Quick Tag Assignment & Category Manager Modal */}
      {showQuickTagAssignModal && onUpdateWord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 max-w-2xl w-full shadow-2xl space-y-4 max-h-[88vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Tag className="w-5 h-5 text-amber-400" />
                <div>
                  <h3 className="text-base font-bold text-white">
                    Sürətli Kateqoriya (Tag) Qruplaşdırma Paneli
                  </h3>
                  <p className="text-xs text-slate-400">
                    Hədəf kateqoriyanı seçin və siyahıdakı sözlərə 1 kliklə əlavə edin və ya çıxarın.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowQuickTagAssignModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Step 1: Select or Create Target Tag */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-300">
                  1. Təyin Ediləcək Kateqoriya Tag-ı:
                </span>

                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={customNewTagInput}
                    onChange={(e) => setCustomNewTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleCreateCustomTagAndSelect();
                      }
                    }}
                    placeholder="Özəl tag yarat (məs: IELTS)..."
                    className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-white focus:outline-none focus:border-amber-500"
                  />
                  <button
                    type="button"
                    onClick={handleCreateCustomTagAndSelect}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-amber-300 whitespace-nowrap shrink-0"
                  >
                    + Yarat
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {Array.from(
                  new Set([
                    ...PRESET_WORD_TAGS,
                    ...tagSummaries.map((s) => s.tag),
                    assignTargetTag,
                  ])
                )
                  .filter(Boolean)
                  .map((tag) => {
                    const active =
                      assignTargetTag.toLocaleLowerCase('az-AZ') ===
                      tag.toLocaleLowerCase('az-AZ');
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => setAssignTargetTag(tag)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-amber-500 text-slate-950 font-bold'
                            : 'bg-slate-950 text-slate-300 hover:bg-slate-800 border border-slate-800'
                        }`}
                      >
                        #{tag}
                      </button>
                    );
                  })}
              </div>
            </div>

            {/* Step 2: Search & Toggle Words */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={assignSearchQuery}
                onChange={(e) => setAssignSearchQuery(e.target.value)}
                placeholder="Söz və ya tərcümə axtar..."
                className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-800 pr-1 min-h-[220px]">
              {assignableWordsList.map((w) => {
                const currentTags = getWordTags(w);
                const hasTarget = currentTags.some(
                  (t) =>
                    t.toLocaleLowerCase('az-AZ') ===
                    assignTargetTag.toLocaleLowerCase('az-AZ')
                );
                return (
                  <div
                    key={w.id}
                    className="py-2.5 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-white">{w.word}</span>
                        <span className="text-xs text-slate-400">— {w.az}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Aktiv tag-lar: {currentTags.map((t) => `#${t}`).join(' · ')}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleToggleTagOnWord(w, assignTargetTag)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        hasTarget
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 hover:bg-rose-500/20 hover:text-rose-300'
                          : 'bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-slate-200 border border-slate-700'
                      }`}
                    >
                      {hasTarget ? `✓ #${assignTargetTag}` : `+ #${assignTargetTag}`}
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="pt-3 border-t border-slate-800 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setSelectedTags([assignTargetTag]);
                  setShowQuickTagAssignModal(false);
                }}
                className="text-xs font-semibold text-amber-400 hover:underline"
              >
                Dashboard-da «#{assignTargetTag}» üzrə filtrlə
              </button>

              <button
                type="button"
                onClick={() => setShowQuickTagAssignModal(false)}
                className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
              >
                Hazırdır
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
