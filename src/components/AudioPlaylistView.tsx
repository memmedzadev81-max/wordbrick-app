import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  Headphones,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Volume2,
  Repeat,
  Clock,
} from 'lucide-react';
import { WordItem } from '../types';
import { speakText } from '../utils/audio';
import { getTodayDateString } from '../utils/leitner';
import { getWordTags } from '../utils/tags';
import { addXP } from '../utils/gamification';
import { recordStudyActivity } from '../utils/activityTracker';

interface AudioPlaylistViewProps {
  words: WordItem[];
  onXpEarned?: (amount: number) => void;
}

type QueueFilter = 'due' | 'difficult' | 'favorites' | 'all';

export const AudioPlaylistView: React.FC<AudioPlaylistViewProps> = ({ words, onXpEarned }) => {
  const todayStr = useMemo(() => getTodayDateString(), []);
  const [filterMode, setFilterMode] = useState<QueueFilter>('due');
  const [tagFilter, setTagFilter] = useState<string>('Hamısı');
  const [pauseSec, setPauseSec] = useState<number>(2);
  const [includeSentence, setIncludeSentence] = useState<boolean>(true);
  const [repeatWordTwice, setRepeatWordTwice] = useState<boolean>(false);
  const [shuffled, setShuffled] = useState<boolean>(false);

  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [stageLabel, setStageLabel] = useState<string>('Hazırdır');
  const [completedTracks, setCompletedTracks] = useState<number>(0);

  const cancelTokenRef = useRef<number>(0);

  const availableTags = useMemo(() => {
    const set = new Set<string>();
    for (const w of words) {
      for (const t of getWordTags(w)) set.add(t);
    }
    return ['Hamısı', ...Array.from(set)];
  }, [words]);

  const queue = useMemo(() => {
    let list = [...words];
    if (filterMode === 'due') {
      const due = list.filter((w) => w.next_review <= todayStr);
      list = due.length > 0 ? due : list;
    } else if (filterMode === 'difficult') {
      const hard = list.filter((w) => (w.wrong || 0) > 0 || w.box === 1);
      list = hard.length > 0 ? hard : list;
    } else if (filterMode === 'favorites') {
      const favs = list.filter((w) => w.favorite);
      list = favs.length > 0 ? favs : list;
    }

    if (tagFilter !== 'Hamısı') {
      list = list.filter((w) => getWordTags(w).includes(tagFilter));
    }

    if (shuffled) {
      list = [...list].sort((a, b) => ((a.id * 37) % 19) - ((b.id * 37) % 19));
    }

    return list;
  }, [words, filterMode, tagFilter, todayStr, shuffled]);

  const safeIndex = queue.length > 0 ? Math.min(currentIndex, queue.length - 1) : 0;
  const currentWord = queue[safeIndex];

  const stopAudioLoop = useCallback(() => {
    cancelTokenRef.current += 1;
    setIsPlaying(false);
    setStageLabel('Dayandırıldı');
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  useEffect(() => {
    return () => {
      cancelTokenRef.current += 1;
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const waitMs = (ms: number, token: number) =>
    new Promise<boolean>((resolve) => {
      window.setTimeout(() => {
        resolve(cancelTokenRef.current === token);
      }, ms);
    });

  const runLoopFromIndex = useCallback(
    async (startIdx: number) => {
      if (queue.length === 0) return;
      const token = ++cancelTokenRef.current;
      setIsPlaying(true);

      let idx = startIdx;
      while (cancelTokenRef.current === token && idx < queue.length) {
        const item = queue[idx];
        setCurrentIndex(idx);

        setStageLabel('Söz səslənir...');
        await speakText(item.word, false);
        if (cancelTokenRef.current !== token) break;

        if (repeatWordTwice) {
          if (!(await waitMs(550, token))) break;
          setStageLabel('Təkrar tələffüz...');
          await speakText(item.word, true);
          if (cancelTokenRef.current !== token) break;
        }

        setStageLabel(`Mənanı xatırlayın (${pauseSec}s)...`);
        if (!(await waitMs(pauseSec * 1000, token))) break;

        if (includeSentence && item.example) {
          setStageLabel('Nümunə cümlə səslənir...');
          await speakText(item.example, false);
          if (cancelTokenRef.current !== token) break;
          if (!(await waitMs(1200, token))) break;
        }

        setCompletedTracks((c) => {
          const nextCount = c + 1;
          if (nextCount % 5 === 0) {
            addXP(15);
            recordStudyActivity({ wordsStudied: 5, xpEarned: 15 });
            onXpEarned?.(15);
          }
          return nextCount;
        });

        idx = (idx + 1) % queue.length;
      }
    },
    [queue, repeatWordTwice, pauseSec, includeSentence, onXpEarned]
  );

  const handleTogglePlay = useCallback(() => {
    if (isPlaying) {
      stopAudioLoop();
    } else {
      runLoopFromIndex(safeIndex);
    }
  }, [isPlaying, stopAudioLoop, runLoopFromIndex, safeIndex]);

  const handleStep = useCallback(
    (delta: number) => {
      if (queue.length === 0) return;
      const next = (safeIndex + delta + queue.length) % queue.length;
      setCurrentIndex(next);
      if (isPlaying) {
        runLoopFromIndex(next);
      } else {
        speakText(queue[next].word, false);
      }
    },
    [queue, safeIndex, isPlaying, runLoopFromIndex]
  );

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white flex items-center gap-2.5">
            <Headphones className="w-7 h-7 text-amber-400" />
            <span>Əlsiz "Yol / Gəzinti" Audio Pleyeri</span>
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Ekrana toxunmadan sözü dinləyin, qısa fasilədə mənanı xatırlayın və nümunə cümləni eşidin.
          </p>
        </div>

        <div className="text-xs font-mono text-slate-300 tabular-nums bg-slate-900 border border-slate-800 px-3 py-2 rounded-xl">
          Dinlənilən: <span className="text-amber-400 font-bold">{completedTracks}</span> · Növbə: {queue.length}
        </div>
      </div>

      {/* Filters Row */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-950 rounded-xl border border-slate-800">
            {[
              { id: 'due' as QueueFilter, label: 'Vaxtı Çatmışlar' },
              { id: 'difficult' as QueueFilter, label: 'Çətin Sözlər' },
              { id: 'favorites' as QueueFilter, label: 'Sevimlilər' },
              { id: 'all' as QueueFilter, label: 'Bütün Baza' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  stopAudioLoop();
                  setFilterMode(tab.id);
                  setCurrentIndex(0);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                  filterMode === tab.id
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            value={tagFilter}
            onChange={(e) => {
              stopAudioLoop();
              setTagFilter(e.target.value);
              setCurrentIndex(0);
            }}
            className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold text-white"
          >
            {availableTags.map((t) => (
              <option key={t} value={t}>
                Kateqoriya: {t}
              </option>
            ))}
          </select>
        </div>

        {/* Audio Loop Settings */}
        <div className="flex flex-wrap items-center gap-4 pt-3 border-t border-slate-800 text-xs">
          <div className="flex items-center gap-2">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-slate-400">Düşünmə fasiləsi:</span>
            {[1, 2, 3.5].map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => setPauseSec(sec)}
                className={`px-2 py-1 rounded-md font-mono font-bold ${
                  pauseSec === sec
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                {sec}s
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setIncludeSentence((v) => !v)}
            className={`px-3 py-1.5 rounded-lg font-semibold border transition-colors ${
              includeSentence
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-slate-800 border-slate-700 text-slate-400'
            }`}
          >
            Nümunə cümləni oxu: {includeSentence ? 'Açıq' : 'Bağlı'}
          </button>

          <button
            type="button"
            onClick={() => setRepeatWordTwice((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold border transition-colors ${
              repeatWordTwice
                ? 'bg-indigo-500/20 border-indigo-500/40 text-indigo-300'
                : 'bg-slate-800 border-slate-700 text-slate-400'
            }`}
          >
            <Repeat className="w-3.5 h-3.5" />
            <span>2x Təkrar</span>
          </button>
        </div>
      </div>

      {/* Main Player Card */}
      {currentWord ? (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-10 text-center space-y-6 shadow-2xl">
          <div className="flex items-center justify-between text-xs text-slate-400 font-mono">
            <span>
              Trek {safeIndex + 1} / {queue.length}
            </span>
            <span className="text-amber-400 font-sans font-semibold">{stageLabel}</span>
            <span>{currentWord.level || 'B1'}</span>
          </div>

          {/* Progress Bar */}
          <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-amber-500 transition-all duration-300"
              style={{ width: `${((safeIndex + 1) / queue.length) * 100}%` }}
            />
          </div>

          <div className="py-4 space-y-3">
            <h2 className="text-4xl sm:text-5xl font-black text-white tracking-tight">
              {currentWord.word}
            </h2>
            {currentWord.phonetic && (
              <p className="text-sm font-mono text-amber-400">{currentWord.phonetic}</p>
            )}
            <p className="text-lg sm:text-xl font-semibold text-emerald-300">{currentWord.az}</p>

            <div className="max-w-xl mx-auto pt-3 border-t border-slate-800/80 space-y-1">
              <p className="text-sm text-slate-200 italic">“{currentWord.example}”</p>
              <p className="text-xs text-slate-400">{currentWord.example_az}</p>
            </div>
          </div>

          {/* Transport Controls */}
          <div className="flex items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => {
                stopAudioLoop();
                setShuffled((s) => !s);
                setCurrentIndex(0);
              }}
              title="Qarışdır"
              className={`p-3 rounded-2xl border transition-colors ${
                shuffled
                  ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                  : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'
              }`}
            >
              <Shuffle className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => handleStep(-1)}
              className="p-3.5 rounded-2xl bg-slate-800 hover:bg-slate-700 text-white border border-slate-700"
              title="Əvvəlki"
            >
              <SkipBack className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={handleTogglePlay}
              className={`w-16 h-16 rounded-full flex items-center justify-center font-bold shadow-xl transition-transform hover:scale-105 ${
                isPlaying
                  ? 'bg-rose-500 hover:bg-rose-400 text-white'
                  : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
              }`}
              title={isPlaying ? 'Dayandır' : 'Başlat'}
            >
              {isPlaying ? (
                <Pause className="w-7 h-7 fill-current" />
              ) : (
                <Play className="w-7 h-7 fill-current ml-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => handleStep(1)}
              className="p-3.5 rounded-2xl bg-slate-800 hover:bg-slate-700 text-white border border-slate-700"
              title="Növbəti"
            >
              <SkipForward className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => speakText(currentWord.word, false)}
              className="p-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-amber-400 border border-slate-700"
              title="İndi səsləndir"
            >
              <Volume2 className="w-5 h-5" />
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-sm text-slate-400">
          Seçilmiş filtrdə söz tapılmadı. Başqa kateqoriya seçin.
        </div>
      )}
    </div>
  );
};
