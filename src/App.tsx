/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useMemo, useCallback, lazy, Suspense } from 'react';
import { Navbar } from './components/Navbar';
import { OfflineIndicator } from './components/OfflineIndicator';
import { WordItem, LearningMode } from './types';
import { getTodayDateString, getYesterdayDateString } from './utils/leitner';
import { loadUserStats, unlockBadge, UserStats } from './utils/gamification';
import { useWordsStorage } from './utils/wordsStorage';
import { recordStudyActivity } from './utils/activityTracker';
import { checkAndTriggerScheduledReminder } from './utils/notifications';
import { Info, Sparkles, Layers, Mic, X, Zap } from 'lucide-react';
import confetti from 'canvas-confetti';

// Ekranlar ayrı-ayrı yüklənir ki, ilk açılış sürətli olsun (bütün kod bir fayla yığılmasın)
const FlashcardsView = lazy(() => import('./components/FlashcardsView').then((m) => ({ default: m.FlashcardsView })));
const BrickBuilderView = lazy(() => import('./components/BrickBuilderView').then((m) => ({ default: m.BrickBuilderView })));
const ShadowingView = lazy(() => import('./components/ShadowingView').then((m) => ({ default: m.ShadowingView })));
const QuizArenaView = lazy(() => import('./components/QuizArenaView').then((m) => ({ default: m.QuizArenaView })));
const DictionaryView = lazy(() => import('./components/DictionaryView').then((m) => ({ default: m.DictionaryView })));
const DashboardView = lazy(() => import('./components/DashboardView').then((m) => ({ default: m.DashboardView })));
const BlitzGameView = lazy(() => import('./components/BlitzGameView').then((m) => ({ default: m.BlitzGameView })));
const RoleplayView = lazy(() => import('./components/RoleplayView').then((m) => ({ default: m.RoleplayView })));
const RoadmapView = lazy(() => import('./components/RoadmapView').then((m) => ({ default: m.RoadmapView })));
const SentenceMasteryView = lazy(() => import('./components/SentenceMasteryView').then((m) => ({ default: m.SentenceMasteryView })));
const StudioView = lazy(() => import('./components/StudioView').then((m) => ({ default: m.StudioView })));
const PracticeArenaView = lazy(() => import('./components/PracticeArenaView').then((m) => ({ default: m.PracticeArenaView })));
const SmartImportView = lazy(() => import('./components/SmartImportView').then((m) => ({ default: m.SmartImportView })));
const PronunciationCoachOverlay = lazy(() => import('./components/PronunciationCoachOverlay').then((m) => ({ default: m.PronunciationCoachOverlay })));
const AutopilotView = lazy(() => import('./components/AutopilotView').then((m) => ({ default: m.AutopilotView })));
const PlacementTestView = lazy(() => import('./components/PlacementTestView').then((m) => ({ default: m.PlacementTestView })));
const ReaderView = lazy(() => import('./components/ReaderView').then((m) => ({ default: m.ReaderView })));
const AudioPlaylistView = lazy(() => import('./components/AudioPlaylistView').then((m) => ({ default: m.AudioPlaylistView })));
const MistakesClinicView = lazy(() => import('./components/MistakesClinicView').then((m) => ({ default: m.MistakesClinicView })));
const WritingLabView = lazy(() => import('./components/WritingLabView').then((m) => ({ default: m.WritingLabView })));
const WordRootsView = lazy(() => import('./components/WordRootsView').then((m) => ({ default: m.WordRootsView })));

const STREAK_KEY = 'wordbrick_streak_v1';

function readStreak(): { count: number; lastDate: string } {
  try {
    const stored = localStorage.getItem(STREAK_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      return { count: Number(parsed.count) || 0, lastDate: String(parsed.lastDate || '') };
    }
  } catch {
    // ignore storage errors
  }
  return { count: 0, lastDate: '' };
}

export default function App() {
  const {
    words,
    metrics,
    updateWord,
    addWord,
    addMultipleWords,
    deleteWord,
    restoreWords,
  } = useWordsStorage();

  const [currentMode, setCurrentMode] = useState<LearningMode>('cards');
  const [selectedWordId, setSelectedWordId] = useState<number | undefined>(() => words[0]?.id);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [streakDays, setStreakDays] = useState(1);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [coachWordId, setCoachWordId] = useState<number | null>(null);
  const [userStats, setUserStats] = useState<UserStats>(loadUserStats);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Memoize selectedWord lookup via O(1) Map so updating or deleting words automatically stays in sync
  const selectedWord = useMemo(() => {
    if (selectedWordId !== undefined) {
      const found = metrics.wordsById.get(selectedWordId);
      if (found) return found;
    }
    return words[0];
  }, [selectedWordId, metrics.wordsById, words]);

  const activeCoachWord = useMemo(() => {
    if (coachWordId === null) return null;
    return metrics.wordsById.get(coachWordId) || null;
  }, [coachWordId, metrics.wordsById]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Streak: tətbiqi açmaq yox, real dərs (XP qazanmaq) zənciri uzadır.
  // Açılışda yalnız oxuyuruq: dünən və ya bu gün dərs olubsa zəncir davam edir, yoxsa 0 göstərilir.
  const reloadStreak = useCallback(() => {
    const streak = readStreak();
    const today = getTodayDateString();
    const alive = streak.lastDate === today || streak.lastDate === getYesterdayDateString();
    setStreakDays(alive ? streak.count : 0);
  }, []);

  useEffect(() => {
    reloadStreak();
  }, [reloadStreak]);

  // Scheduled smart notification check
  useEffect(() => {
    checkAndTriggerScheduledReminder(metrics.dueCount, streakDays);
  }, [metrics.dueCount, streakDays]);

  // "Data Eksperti" nişanı: Analitika etiketli 10+ söz Box 4-5-dədirsə açılır
  useEffect(() => {
    const masteredAnalytics = words.filter(
      (w) => w.box >= 4 && (w.tags || []).includes('Analitika')
    ).length;
    if (masteredAnalytics >= 10 && unlockBadge('data_expert')) {
      setUserStats(loadUserStats());
    }
  }, [words]);

  // Gündəlik "öyrənilən söz" sayğacı: yalnız sözün cavab statistikası dəyişəndə (real təkrar) artır
  const wordsByIdRef = useRef(metrics.wordsById);
  wordsByIdRef.current = metrics.wordsById;
  const handleUpdateWord = useCallback(
    (updated: WordItem) => {
      const prev = wordsByIdRef.current.get(updated.id);
      if (prev && (prev.correct !== updated.correct || prev.wrong !== updated.wrong)) {
        recordStudyActivity({ wordsStudied: 1 });
      }
      updateWord(updated);
    },
    [updateWord]
  );

  const levelRef = useRef(userStats.level);

  const handleXpEarned = useCallback((amount: number) => {
    recordStudyActivity({ xpEarned: amount });

    // Streak-i bu gün üçün qeyd edirik
    const today = getTodayDateString();
    const streak = readStreak();
    if (streak.lastDate !== today) {
      const nextCount = streak.lastDate === getYesterdayDateString() ? streak.count + 1 : 1;
      try {
        localStorage.setItem(STREAK_KEY, JSON.stringify({ count: nextCount, lastDate: today }));
      } catch {
        // ignore storage errors
      }
      setStreakDays(nextCount);
      if (nextCount >= 7) unlockBadge('streak_legend');
    }
    unlockBadge('first_step');

    const updated = loadUserStats();
    const didLevelUp = updated.level > levelRef.current;
    levelRef.current = updated.level;
    setUserStats(updated);

    if (didLevelUp) {
      confetti({
        particleCount: 120,
        spread: 90,
        origin: { y: 0.5 },
      });
      setToastMessage(`🎉 SƏVİYYƏ ARTDI! İndi Səviyyə ${updated.level} Tələbəsiniz!`);
    } else {
      setToastMessage(`+${amount} XP Qazanıldı!`);
    }

    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 2800);
  }, []);

  const handleSelectWord = useCallback((word: WordItem) => {
    setSelectedWordId(word.id);
  }, []);

  const handleDeleteWord = useCallback(
    (id: number) => {
      deleteWord(id);
      setSelectedWordId((prevId) => (prevId === id ? undefined : prevId));
    },
    [deleteWord]
  );

  const handleRestoreWords = useCallback(
    (restored: WordItem[]) => {
      if (Array.isArray(restored) && restored.length > 0) {
        restoreWords(restored);
        setSelectedWordId(restored[0].id);
        // Ehtiyat nüsxədən bərpa olunmuş XP, səviyyə və streak-i ekrana dərhal yansıdırıq
        const stats = loadUserStats();
        levelRef.current = stats.level;
        setUserStats(stats);
        reloadStreak();
      }
    },
    [restoreWords, reloadStreak]
  );

  const handleSelectMode = useCallback((mode: LearningMode) => {
    setCurrentMode(mode);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleSelectModeWithWord = useCallback((mode: LearningMode, word: WordItem) => {
    setSelectedWordId(word.id);
    setCurrentMode(mode);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleToggleSound = useCallback(() => {
    setSoundEnabled((prev) => !prev);
  }, []);

  const handleOpenPronunciationCoach = useCallback((word: WordItem) => {
    setSelectedWordId(word.id);
    setCoachWordId(word.id);
  }, []);

  const handleClosePronunciationCoach = useCallback(() => {
    setCoachWordId(null);
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed top-20 right-4 z-50 bg-amber-500 text-slate-950 font-bold px-4 py-2.5 rounded-xl shadow-2xl shadow-amber-500/30 flex items-center gap-2 text-xs animate-bounce">
          <Zap className="w-4 h-4 fill-current" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Navigation Bar */}
      <Navbar
        currentMode={currentMode}
        onSelectMode={handleSelectMode}
        dueCount={metrics.dueCount}
        masteredCount={metrics.masteredCount}
        streakDays={streakDays}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        userLevel={userStats.level}
        userXP={userStats.xp}
        onXpEarned={handleXpEarned}
      />

      {/* Main Content Area */}
      <main className="flex-1 pb-20 lg:pb-0">
        <Suspense fallback={<div className="flex items-center justify-center py-24 text-xs text-slate-500">Yüklənir…</div>}>
        {currentMode === 'autopilot' && (
          <AutopilotView
            words={words}
            onUpdateWord={handleUpdateWord}
            onSelectMode={handleSelectMode}
            onOpenPronunciationCoach={handleOpenPronunciationCoach}
            soundEnabled={soundEnabled}
            onXpEarned={handleXpEarned}
          />
        )}

        {currentMode === 'cards' && (
          <FlashcardsView
            words={words}
            selectedWord={selectedWord}
            onUpdateWord={handleUpdateWord}
            onSelectModeWithWord={handleSelectModeWithWord}
            onOpenPronunciationCoach={handleOpenPronunciationCoach}
            soundEnabled={soundEnabled}
            onXpEarned={handleXpEarned}
          />
        )}

        {currentMode === 'sentences' && (
          <SentenceMasteryView
            words={words}
            selectedWord={selectedWord}
            onSelectWord={handleSelectWord}
            onUpdateWord={handleUpdateWord}
            soundEnabled={soundEnabled}
            onXpEarned={handleXpEarned}
          />
        )}

        {currentMode === 'arena' && (
          <PracticeArenaView
            words={words}
            selectedWord={selectedWord}
            onUpdateWord={handleUpdateWord}
            soundEnabled={soundEnabled}
            onXpEarned={handleXpEarned}
          />
        )}

        {currentMode === 'importer' && (
          <SmartImportView
            words={words}
            maxWordId={metrics.maxWordId}
            onAddMultipleWords={addMultipleWords}
            onRestoreWords={handleRestoreWords}
            soundEnabled={soundEnabled}
            onXpEarned={handleXpEarned}
          />
        )}

        {currentMode === 'studio' && (
          <StudioView
            words={words}
            maxWordId={metrics.maxWordId}
            onAddWord={addWord}
            onAddMultipleWords={addMultipleWords}
            onUpdateWord={handleUpdateWord}
            onSelectModeWithWord={handleSelectModeWithWord}
            soundEnabled={soundEnabled}
            onXpEarned={handleXpEarned}
          />
        )}

        {currentMode === 'blitz' && (
          <BlitzGameView
            words={words}
            onUpdateWord={handleUpdateWord}
            soundEnabled={soundEnabled}
            onXpEarned={handleXpEarned}
          />
        )}

        {currentMode === 'roleplay' && (
          <RoleplayView
            words={words}
            soundEnabled={soundEnabled}
            onXpEarned={handleXpEarned}
          />
        )}

        {currentMode === 'bricks' && (
          <BrickBuilderView
            words={words}
            selectedWord={selectedWord}
            onSelectWord={handleSelectWord}
            soundEnabled={soundEnabled}
            onXpEarned={handleXpEarned}
          />
        )}

        {currentMode === 'shadowing' && (
          <ShadowingView
            words={words}
            selectedWord={selectedWord}
            onSelectWord={handleSelectWord}
            onOpenPronunciationCoach={handleOpenPronunciationCoach}
            soundEnabled={soundEnabled}
            onXpEarned={handleXpEarned}
          />
        )}

        {currentMode === 'placement' && (
          <PlacementTestView
            words={words}
            maxWordId={metrics.maxWordId}
            onRestoreWords={handleRestoreWords}
            onAddMultipleWords={addMultipleWords}
            onSelectMode={handleSelectMode}
            soundEnabled={soundEnabled}
            onXpEarned={handleXpEarned}
          />
        )}

        {currentMode === 'roadmap' && (
          <RoadmapView
            words={words}
            onSelectMode={handleSelectMode}
            onSelectModeWithWord={handleSelectModeWithWord}
            soundEnabled={soundEnabled}
            onXpEarned={handleXpEarned}
          />
        )}

        {currentMode === 'quiz' && (
          <QuizArenaView
            words={words}
            onUpdateWord={handleUpdateWord}
            soundEnabled={soundEnabled}
            onXpEarned={handleXpEarned}
          />
        )}

        {currentMode === 'dictionary' && (
          <DictionaryView
            words={words}
            onAddWord={addWord}
            onAddMultipleWords={addMultipleWords}
            onUpdateWord={handleUpdateWord}
            onDeleteWord={handleDeleteWord}
            onRestoreWords={handleRestoreWords}
            onSelectModeWithWord={handleSelectModeWithWord}
            onSelectMode={handleSelectMode}
            onOpenPronunciationCoach={handleOpenPronunciationCoach}
            soundEnabled={soundEnabled}
          />
        )}

        {currentMode === 'dashboard' && (
          <DashboardView
            words={words}
            metrics={metrics}
            streakDays={streakDays}
            onUpdateWord={handleUpdateWord}
            onSelectModeWithWord={handleSelectModeWithWord}
            onSelectMode={handleSelectMode}
            onXpEarned={handleXpEarned}
          />
        )}

        {currentMode === 'reader' && (
          <ReaderView
            words={words}
            maxWordId={metrics.maxWordId}
            onAddWord={addWord}
            soundEnabled={soundEnabled}
            onXpEarned={handleXpEarned}
          />
        )}

        {currentMode === 'audio' && (
          <AudioPlaylistView
            words={words}
            onXpEarned={handleXpEarned}
          />
        )}

        {currentMode === 'clinic' && (
          <MistakesClinicView
            words={words}
            onUpdateWord={handleUpdateWord}
            onSelectModeWithWord={handleSelectModeWithWord}
            soundEnabled={soundEnabled}
            onXpEarned={handleXpEarned}
          />
        )}

        {currentMode === 'writing' && (
          <WritingLabView
            words={words}
            soundEnabled={soundEnabled}
            onXpEarned={handleXpEarned}
          />
        )}

        {currentMode === 'roots' && (
          <WordRootsView
            words={words}
            maxWordId={metrics.maxWordId}
            onAddWord={addWord}
            soundEnabled={soundEnabled}
            onXpEarned={handleXpEarned}
          />
        )}
        </Suspense>
      </main>

      {/* Offline Connectivity Indicator (PWA) */}
      <OfflineIndicator />

      {/* Floating Method Guide Trigger Button */}
      <button
        onClick={() => setShowGuideModal(true)}
        className="fixed bottom-16 lg:bottom-4 right-4 z-40 flex items-center gap-2 px-3.5 py-2 rounded-full bg-slate-800/90 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 shadow-xl backdrop-blur-md text-xs font-semibold transition-all hover:scale-105"
      >
        <Info className="w-4 h-4 text-amber-400" />
        <span className="hidden sm:inline">Qısayollar & Metodlar</span>
      </button>

      {/* Method Guide Modal */}
      {showGuideModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 max-w-2xl w-full shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-400" />
                <span>WordBrick: Metodlar, Qısayollar və Sistem</span>
              </h3>
              <button
                onClick={() => setShowGuideModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs text-slate-300">
              <div className="bg-slate-800/80 p-4 rounded-xl border border-slate-700/80 space-y-2">
                <div className="font-bold text-sm text-white">⌨️ Klaviatura Qısayolları (Sürətli Təkrar)</div>
                <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                  <div><code>[Space]</code> / <code>[Enter]</code> : Kartı çevir</div>
                  <div><code>[1]</code> : Yenidən (1 gün)</div>
                  <div><code>[2]</code> : Çətin (2 gün)</div>
                  <div><code>[3]</code> : Yaxşı (növbəti qutu: 2–14 gün)</div>
                  <div><code>[4]</code> : Asan (2 qutu irəli, 14 gün)</div>
                  <div><code>[R]</code> : Tələffüzü dinlə</div>
                  <div><code>[P]</code> : Pronunciation Coach</div>
                  <div><code>[← / →]</code> : Əvvəlki / Növbəti kart</div>
                </div>
              </div>

              <div className="bg-slate-800/60 p-4 rounded-xl border border-slate-700/60 space-y-1.5">
                <div className="flex items-center gap-2 font-bold text-sm text-amber-400">
                  <Zap className="w-4 h-4" />
                  <span>Söz Blitz (60 Saniyəlik Adrenalin)</span>
                </div>
                <p className="text-slate-300 leading-relaxed">
                  Zamanla yarışaraq ardıcıl düzgün cavablarla x5-ə qədər kombo qazanın. Hər gün yeni rekord vurun!
                </p>
              </div>

              <div className="bg-slate-800/60 p-4 rounded-xl border border-slate-700/60 space-y-1.5">
                <div className="flex items-center gap-2 font-bold text-sm text-amber-400">
                  <Layers className="w-4 h-4" />
                  <span>Anki & Leitner Sistemi</span>
                </div>
                <p className="text-slate-300 leading-relaxed">
                  Kartları 'Yenidən', 'Çətin', 'Yaxşı' və 'Asan' olaraq qiymətləndirirsiniz. Sistem unutma əyrisinə uyğun olaraq intervalı fərdi hesablayır.
                </p>
              </div>

              <div className="bg-slate-800/60 p-4 rounded-xl border border-slate-700/60 space-y-1.5">
                <div className="flex items-center gap-2 font-bold text-sm text-indigo-400">
                  <Mic className="w-4 h-4" />
                  <span>Kölgə Üsulu & Canlı Nitq Qiymətləndirməsi (Web Speech)</span>
                </div>
                <p className="text-slate-300 leading-relaxed">
                  Mikrofona danışdığınız zaman brauzer nitqinizi transkripsiya edir, hər bir sözün düzgünlüyünü rənglərlə göstərir və dəqiqlik faizi hesablayır.
                </p>
              </div>
            </div>

            <div className="pt-2 text-right">
              <button
                onClick={() => setShowGuideModal(false)}
                className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
              >
                Bağla
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pronunciation Coach & Similarity Score UI Overlay */}
      {activeCoachWord && (
        <Suspense fallback={null}>
        <PronunciationCoachOverlay
          word={activeCoachWord}
          words={words}
          soundEnabled={soundEnabled}
          onClose={handleClosePronunciationCoach}
          onSelectWord={handleOpenPronunciationCoach}
          onXpEarned={handleXpEarned}
        />
        </Suspense>
      )}

      {/* Footer */}
      <footer className="border-t border-slate-900 bg-slate-950/80 py-6 text-center text-xs text-slate-500">
        <p>WordBrick © 2026 — Analitiklər və Mütəxəssislər üçün İnteraktiv İngilis Dili Platforması</p>
        <p className="text-[11px] text-slate-600 mt-1">Söz Blitz • Pronunciation Coach • AI Dialoq • Macəra Xəritəsi • Anki İxracı</p>
      </footer>
    </div>
  );
}
