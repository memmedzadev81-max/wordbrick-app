import React, { useState, useMemo, useCallback } from 'react';
import { 
  CalendarDays, 
  TrendingUp, 
  Clock, 
  Sparkles, 
  ChevronRight, 
  Volume2, 
  Layers, 
  CheckCircle2, 
  AlertCircle,
  BarChart2,
  CalendarCheck,
  Zap,
  Info
} from 'lucide-react';
import { WordItem, LearningMode } from '../types';
import { speakText } from '../utils/audio';

interface ForecastLoadCardProps {
  words: WordItem[];
  onSelectModeWithWord: (mode: LearningMode, word: WordItem) => void;
  onSelectMode: (mode: LearningMode) => void;
}

interface DayForecast {
  dateStr: string; // YYYY-MM-DD
  dayLabel: string; // "Bu gün", "Sabah", "22 Okt"
  dayOfWeek: string; // "Bazar ertəsi", etc.
  dayShort: string; // "B.E", "Ç.A", etc.
  isToday: boolean;
  isTomorrow: boolean;
  words: WordItem[];
  count: number;
  boxBreakdown: Record<number, number>;
  intensity: 'rest' | 'light' | 'moderate' | 'heavy';
  estimatedMinutes: number;
}

const AZ_MONTHS = [
  'Yan', 'Fev', 'Mar', 'Apr', 'May', 'İyn',
  'İyl', 'Avq', 'Sen', 'Okt', 'Noy', 'Dek'
];

const AZ_DAYS = [
  { full: 'Bazar', short: 'Baz' },
  { full: 'Bazar ertəsi', short: 'B.E' },
  { full: 'Çərşənbə axşamı', short: 'Ç.A' },
  { full: 'Çərşənbə', short: 'Çər' },
  { full: 'Cümə axşamı', short: 'C.A' },
  { full: 'Cümə', short: 'Cüm' },
  { full: 'Şənbə', short: 'Şən' },
];

export const ForecastLoadCard: React.FC<ForecastLoadCardProps> = React.memo(({
  words,
  onSelectModeWithWord,
  onSelectMode,
}) => {
  const [selectedDayIndex, setSelectedDayIndex] = useState<number>(0);

  // Memoize 7-day forecast and summary stats so clicking day tabs does not re-filter words 7x
  const { forecastDays, total7DayWords, maxDayCount, averageDailyLoad, peakDay } = useMemo(() => {
    const today = new Date();

    const days: DayForecast[] = Array.from({ length: 7 }, (_, i) => {
      const targetDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);

      const year = targetDate.getFullYear();
      const month = String(targetDate.getMonth() + 1).padStart(2, '0');
      const day = String(targetDate.getDate()).padStart(2, '0');
      const dateStr = `${year}-${month}-${day}`;

      const isToday = i === 0;
      const isTomorrow = i === 1;

      let dayLabel = `${targetDate.getDate()} ${AZ_MONTHS[targetDate.getMonth()]}`;
      if (isToday) dayLabel = 'Bu gün';
      else if (isTomorrow) dayLabel = 'Sabah';

      const dayIndex = targetDate.getDay();
      const dayOfWeek = AZ_DAYS[dayIndex].full;
      const dayShort = AZ_DAYS[dayIndex].short;

      const dayWords = words.filter((w) => {
        if (isToday) {
          return w.next_review <= dateStr;
        }
        return w.next_review === dateStr;
      });

      const count = dayWords.length;
      const boxBreakdown: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
      for (let j = 0; j < dayWords.length; j++) {
        const b = dayWords[j].box >= 1 && dayWords[j].box <= 5 ? dayWords[j].box : 1;
        boxBreakdown[b] = (boxBreakdown[b] || 0) + 1;
      }

      let intensity: 'rest' | 'light' | 'moderate' | 'heavy' = 'rest';
      if (count === 0) intensity = 'rest';
      else if (count <= 4) intensity = 'light';
      else if (count <= 10) intensity = 'moderate';
      else intensity = 'heavy';

      const estimatedMinutes = Math.max(1, Math.round((count * 40) / 60));

      return {
        dateStr,
        dayLabel,
        dayOfWeek,
        dayShort,
        isToday,
        isTomorrow,
        words: dayWords,
        count,
        boxBreakdown,
        intensity,
        estimatedMinutes,
      };
    });

    const total = days.reduce((acc, d) => acc + d.count, 0);
    const maxCount = Math.max(...days.map((d) => d.count), 1);
    const avgLoad = Math.round(total / 7);
    const peak = [...days].sort((a, b) => b.count - a.count)[0];

    return {
      forecastDays: days,
      total7DayWords: total,
      maxDayCount: maxCount,
      averageDailyLoad: avgLoad,
      peakDay: peak,
    };
  }, [words]);

  const selectedDay = forecastDays[selectedDayIndex] || forecastDays[0];

  const handleStartSelectedDayReview = useCallback(() => {
    if (selectedDay.words.length > 0) {
      onSelectModeWithWord('cards', selectedDay.words[0]);
    } else {
      onSelectMode('cards');
    }
  }, [selectedDay, onSelectModeWithWord, onSelectMode]);

  const getIntensityBadge = (intensity: 'rest' | 'light' | 'moderate' | 'heavy') => {
    switch (intensity) {
      case 'rest':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-slate-400 border border-slate-700">
            Sərbəst
          </span>
        );
      case 'light':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
            Yüngül
          </span>
        );
      case 'moderate':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30">
            Orta
          </span>
        );
      case 'heavy':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-400 border border-rose-500/30">
            Gərgin
          </span>
        );
    }
  };

  const getIntensityColor = (intensity: 'rest' | 'light' | 'moderate' | 'heavy') => {
    switch (intensity) {
      case 'rest':
        return 'bg-slate-700';
      case 'light':
        return 'bg-emerald-500';
      case 'moderate':
        return 'bg-amber-500';
      case 'heavy':
        return 'bg-rose-500';
    }
  };

  return (
    <div className="bg-gradient-to-b from-slate-800/95 to-slate-900 rounded-2xl p-6 sm:p-7 border border-indigo-500/30 shadow-2xl space-y-6 relative overflow-hidden">
      {/* Decorative ambient background accent */}
      <div className="absolute top-0 right-1/3 w-60 h-60 bg-indigo-500/5 rounded-full pointer-events-none blur-3xl" />

      {/* Header with Title and Overall 7-Day Stats */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-700/60 pb-5">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-gradient-to-r from-indigo-500 to-purple-500 text-white shadow-sm shadow-indigo-500/20">
              Leitner Proqnozu • 7 Günlük Təqvim
            </span>
            <span className="text-xs text-slate-400 flex items-center gap-1 font-mono">
              <CalendarCheck className="w-3.5 h-3.5 text-indigo-400" />
              <span>Gözlənilən Təkrar Yükü</span>
            </span>
          </div>
          <h3 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <CalendarDays className="w-6 h-6 text-indigo-400" />
            <span>Proqnozlaşdırılan Yük</span>
          </h3>
          <p className="text-xs text-slate-300 mt-0.5">
            Yaddaş intervallarına (Spaced Repetition) əsasən gələcək 7 gündə təkrar olunacaq sözlərin təqvim bölgüsü.
          </p>
        </div>

        {/* 3 Quick summary pills */}
        <div className="grid grid-cols-3 gap-2 sm:gap-3 bg-slate-900/80 p-2.5 rounded-2xl border border-slate-800">
          <div className="px-3 py-1.5 text-center">
            <span className="text-[10px] text-slate-400 uppercase font-bold block">7 Günlük Cəm</span>
            <span className="text-base font-black text-indigo-400 font-mono">{total7DayWords} söz</span>
          </div>
          <div className="px-3 py-1.5 text-center border-x border-slate-800">
            <span className="text-[10px] text-slate-400 uppercase font-bold block">Orta Yük</span>
            <span className="text-base font-black text-amber-400 font-mono">{averageDailyLoad} / gün</span>
          </div>
          <div className="px-3 py-1.5 text-center">
            <span className="text-[10px] text-slate-400 uppercase font-bold block">Pik Gün</span>
            <span className="text-base font-black text-rose-400 font-mono">{peakDay?.count || 0} söz</span>
          </div>
        </div>
      </div>

      {/* 7-Day Interactive Calendar Strip */}
      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span className="font-semibold flex items-center gap-1.5">
            <BarChart2 className="w-4 h-4 text-indigo-400" />
            <span>Günün üzərinə klikləyərək planlaşdırılmış sözləri araşdırın:</span>
          </span>
          <span className="text-[11px] font-mono text-slate-500 hidden sm:inline">
            Maksimum günlük yük: {maxDayCount} söz
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {forecastDays.map((day, idx) => {
            const isSelected = selectedDayIndex === idx;
            const barHeightPercent = Math.max(12, Math.round((day.count / maxDayCount) * 100));

            return (
              <button
                key={day.dateStr}
                onClick={() => setSelectedDayIndex(idx)}
                className={`relative rounded-2xl p-3.5 border transition-all text-left flex flex-col justify-between group cursor-pointer ${
                  isSelected
                    ? 'bg-indigo-950/40 border-indigo-500 shadow-lg shadow-indigo-950/50 ring-2 ring-indigo-500/30'
                    : 'bg-slate-900/70 border-slate-800 hover:border-slate-700 hover:bg-slate-800/80'
                }`}
              >
                {/* Top: Day Label & Today Badge */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className={`text-xs font-black truncate ${
                      day.isToday ? 'text-amber-400' : isSelected ? 'text-indigo-300' : 'text-slate-200'
                    }`}>
                      {day.dayLabel}
                    </span>
                    {day.isToday && (
                      <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" title="Bu gün aktivdir" />
                    )}
                  </div>

                  <span className="text-[11px] text-slate-400 block font-medium truncate">
                    {day.dayOfWeek}
                  </span>
                </div>

                {/* Middle: Relative Workload Bar */}
                <div className="my-3 py-1">
                  <div className="w-full bg-slate-950 h-2 rounded-full overflow-hidden p-0.5 border border-slate-800">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${getIntensityColor(day.intensity)}`}
                      style={{ width: `${day.count === 0 ? 0 : barHeightPercent}%` }}
                    />
                  </div>
                </div>

                {/* Bottom: Word Count & Status Pill */}
                <div className="flex items-end justify-between gap-1 pt-1 border-t border-slate-800/80">
                  <div>
                    <span className="text-lg font-black text-white font-mono leading-none block">
                      {day.count}
                    </span>
                    <span className="text-[9px] text-slate-500 font-semibold uppercase">
                      söz
                    </span>
                  </div>

                  <div>
                    {getIntensityBadge(day.intensity)}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Day Word Details & Action Inspector */}
      <div className="bg-slate-900/90 rounded-2xl p-5 border border-slate-800 space-y-4">
        {/* Selected Day Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center font-black text-sm border border-indigo-500/30 shrink-0">
              {selectedDay.count}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="font-bold text-white text-base">
                  {selectedDay.dayLabel} ({selectedDay.dayOfWeek}, {selectedDay.dateStr})
                </h4>
                {selectedDay.isToday && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30">
                    Günün Təkrarı
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 flex items-center gap-1.5 mt-0.5">
                <Clock className="w-3.5 h-3.5 text-slate-500" />
                <span>Təxmini vaxt sərfiyyatı: ~<strong>{selectedDay.estimatedMinutes} dəqiqə</strong></span>
                <span>•</span>
                <span>{getIntensityBadge(selectedDay.intensity)}</span>
              </p>
            </div>
          </div>

          {selectedDay.count > 0 && (
            <button
              onClick={handleStartSelectedDayReview}
              className="flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-md shadow-indigo-600/30 transition-all active:scale-95"
            >
              <Layers className="w-4 h-4" />
              <span>{selectedDay.isToday ? 'Təkrara Başla' : 'Erkən Təkrar Et'}</span>
            </button>
          )}
        </div>

        {/* Leitner Box Breakdown pills for selected day */}
        {selectedDay.count > 0 && (
          <div className="flex items-center gap-2 flex-wrap text-xs">
            <span className="text-slate-400 font-semibold text-[11px]">Qutu paylanması:</span>
            {[1, 2, 3, 4, 5].map((boxNum) => {
              const countInBox = selectedDay.boxBreakdown[boxNum] || 0;
              if (countInBox === 0) return null;
              return (
                <span
                  key={boxNum}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 font-mono text-[11px] border border-slate-700 flex items-center gap-1.5"
                >
                  <span className="w-2 h-2 rounded-full bg-indigo-400" />
                  <span>Qutu {boxNum}: <strong>{countInBox}</strong> söz</span>
                </span>
              );
            })}
          </div>
        )}

        {/* Words List for Selected Day */}
        {selectedDay.count === 0 ? (
          <div className="py-8 text-center space-y-2">
            <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto opacity-80" />
            <p className="text-sm font-semibold text-white">Bu gün üçün təkrar yükü yoxdur!</p>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Bütün intervallar uğurla paylanıb. İstəsəniz yeni sözlər öyrənə və ya Blitz oyununda biliyinizi sınaya bilərsiniz.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-64 overflow-y-auto pr-1">
            {selectedDay.words.map((w) => (
              <div
                key={w.id}
                className="bg-slate-800/70 hover:bg-slate-800 rounded-xl p-3 border border-slate-700/80 flex items-center justify-between gap-3 transition-colors"
              >
                <div className="min-w-0 flex items-center gap-2.5">
                  <div className="w-6 h-6 rounded-md bg-indigo-500/10 text-indigo-400 font-mono font-bold text-xs flex items-center justify-center shrink-0 border border-indigo-500/20">
                    Q{w.box}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white text-sm truncate">{w.word}</span>
                      <button
                        onClick={() => speakText(w.word)}
                        className="text-slate-400 hover:text-indigo-400 transition-colors p-0.5 shrink-0"
                        title="Tələffüz"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-xs text-slate-400 truncate">{w.az}</p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => onSelectModeWithWord('cards', w)}
                    className="px-2.5 py-1 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 font-bold text-[11px] border border-indigo-500/20 transition-colors"
                    title="Bu sözlə kartı aç"
                  >
                    Kart
                  </button>
                  <button
                    onClick={() => onSelectModeWithWord('bricks', w)}
                    className="px-2 py-1 rounded-lg bg-slate-700/60 hover:bg-slate-700 text-slate-300 text-[11px] font-medium transition-colors"
                    title="Kərpic cümlə laboratoriyası"
                  >
                    Kərpic
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Smart Pedagogical Advice Note */}
      <div className="bg-indigo-500/10 rounded-2xl p-4 border border-indigo-500/20 flex items-start gap-3 text-xs text-indigo-200">
        <Sparkles className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
        <div>
          <span className="font-bold text-white block mb-0.5">Metodik Məsləhət (Leitner Balansı):</span>
          {peakDay && peakDay.count > 10 ? (
            <p>
              Ən gərgin gününüz <strong>{peakDay.dayLabel}</strong> ({peakDay.count} söz) gününə təsadüf edir.
              Yükü daha rahat bölmək üçün həmin günün bəzi sözlərini öncədən «Erkən Təkrar Et» düyməsi ilə təkrar edə bilərsiniz.
            </p>
          ) : (
            <p>
              Növbəti 7 günlük təkrar yükünüz ideal balanslaşdırılıb (orta hesabla gündə {averageDailyLoad} söz).
              Gündə cəmi {Math.max(5, averageDailyLoad * 1)} dəqiqə ayırmaqla uzunmüddətli yaddaşınızı 95%+ səviyyəsində qoruya bilərsiniz.
            </p>
          )}
        </div>
      </div>
    </div>
  );
});
