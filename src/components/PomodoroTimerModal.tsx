import React, { useState, useEffect, useCallback } from 'react';
import { Timer, Play, Pause, RotateCcw, Coffee, CheckCircle2, X } from 'lucide-react';
import {
  loadPomodoroStats,
  recordCompletedPomodoro,
  PomodoroStats,
} from '../utils/activityTracker';
import { addXP } from '../utils/gamification';
import { playSound } from '../utils/audio';

interface PomodoroTimerWidgetProps {
  soundEnabled: boolean;
  onXpEarned?: (amount: number) => void;
}

type TimerPreset = {
  id: 'focus_15' | 'focus_25' | 'break_5';
  label: string;
  minutes: number;
  isBreak: boolean;
};

const PRESETS: TimerPreset[] = [
  { id: 'focus_15', label: '15 dəq Fokus', minutes: 15, isBreak: false },
  { id: 'focus_25', label: '25 dəq Pomodoro', minutes: 25, isBreak: false },
  { id: 'break_5', label: '5 dəq Fasilə', minutes: 5, isBreak: true },
];

export const PomodoroTimerWidget: React.FC<PomodoroTimerWidgetProps> = React.memo(({
  soundEnabled,
  onXpEarned,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [activePreset, setActivePreset] = useState<TimerPreset>(PRESETS[0]);
  const [secondsLeft, setSecondsLeft] = useState<number>(PRESETS[0].minutes * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [stats, setStats] = useState<PomodoroStats>(() => loadPomodoroStats());
  const [justFinishedBanner, setJustFinishedBanner] = useState<string | null>(null);

  useEffect(() => {
    if (!isRunning) return;
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          setIsRunning(false);
          if (soundEnabled) playSound('fanfare');

          if (!activePreset.isBreak) {
            const updated = recordCompletedPomodoro(activePreset.minutes);
            setStats(updated);
            addXP(30);
            if (onXpEarned) onXpEarned(30);
            setJustFinishedBanner(
              `${activePreset.minutes} dəqiqəlik fokus sessiyası tamamlandı! (+30 XP)`
            );
          } else {
            setJustFinishedBanner('Fasilə başa çatdı — yeni fokus blokuna hazırsınız!');
          }
          return activePreset.minutes * 60;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [isRunning, activePreset, soundEnabled, onXpEarned]);

  const handleSelectPreset = useCallback((preset: TimerPreset) => {
    setIsRunning(false);
    setActivePreset(preset);
    setSecondsLeft(preset.minutes * 60);
    setJustFinishedBanner(null);
  }, []);

  const handleReset = useCallback(() => {
    setIsRunning(false);
    setSecondsLeft(activePreset.minutes * 60);
  }, [activePreset.minutes]);

  const minsStr = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secsStr = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((o) => !o)}
        title="Pomodoro Fokus Taymeri"
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-mono tabular-nums border transition-colors whitespace-nowrap shrink-0 ${
          isRunning
            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 font-bold'
            : 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white'
        }`}
      >
        <Timer className="w-3.5 h-3.5 text-amber-400 shrink-0" />
        <span>
          {minsStr}:{secsStr}
        </span>
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-2xl z-50 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
            <div className="flex items-center gap-2">
              <Timer className="w-4 h-4 text-amber-400" />
              <span className="text-xs font-bold text-white">Pomodoro Fokus Sesiyası</span>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Preset Selector */}
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handleSelectPreset(p)}
                className={`py-1.5 px-2 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  activePreset.id === p.id
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Countdown Display */}
          <div className="text-center py-2 space-y-1">
            <div className="text-3xl font-extrabold font-mono tabular-nums text-white tracking-tight">
              {minsStr}:{secsStr}
            </div>
            <div className="text-[11px] text-slate-400 flex items-center justify-center gap-1.5">
              {activePreset.isBreak ? (
                <>
                  <Coffee className="w-3.5 h-3.5 text-sky-400" />
                  <span>Beyin dincəlməsi və yaddaş konsolidasiyası</span>
                </>
              ) : (
                <span>Tamamlandıqda +30 XP əlavə olunur</span>
              )}
            </div>
          </div>

          {justFinishedBanner && (
            <div className="flex items-center gap-2 text-xs text-emerald-400 bg-slate-950 border border-slate-800 rounded-lg p-2.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{justFinishedBanner}</span>
            </div>
          )}

          {/* Controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setJustFinishedBanner(null);
                setIsRunning((r) => !r);
              }}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition-colors ${
                isRunning
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
              }`}
            >
              {isRunning ? (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  <span>Fasilə Ver</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Başlat</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleReset}
              title="Sıfırla"
              className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Stats Footer */}
          <div className="pt-2.5 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-400 font-mono tabular-nums">
            <span>Bu gün: {stats.todayFocusMinutes} dəq ({stats.todaySessions} blok)</span>
            <span>Cəmi: {stats.totalFocusMinutes} dəq</span>
          </div>
        </div>
      )}
    </div>
  );
});

PomodoroTimerWidget.displayName = 'PomodoroTimerWidget';
