import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  Zap, 
  Flame, 
  RotateCcw, 
  Trophy, 
  Volume2, 
  Clock, 
  Award, 
  Check, 
  X, 
  Sparkles,
  Play
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { WordItem } from '../types';
import { makeOptions } from '../utils/leitner';
import { playSound, speakText } from '../utils/audio';
import { addXP } from '../utils/gamification';

interface BlitzGameViewProps {
  words: WordItem[];
  onUpdateWord: (word: WordItem) => void;
  soundEnabled: boolean;
  onXpEarned?: (amount: number) => void;
}

export const BlitzGameView: React.FC<BlitzGameViewProps> = ({
  words,
  onUpdateWord,
  soundEnabled,
  onXpEarned,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [timeLeft, setTimeLeft] = useState(60);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(1);
  const [maxCombo, setMaxCombo] = useState(1);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [highScore, setHighScore] = useState<number>(() => {
    return Number(localStorage.getItem('wordbrick_blitz_highscore') || 0);
  });

  const [currentWord, setCurrentWord] = useState<WordItem | null>(null);
  const [options, setOptions] = useState<string[]>([]);
  const [feedbackEffect, setFeedbackEffect] = useState<'correct' | 'wrong' | null>(null);

  const timerRef = useRef<number | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);

  const scoreRef = useRef(score);
  scoreRef.current = score;

  const wordsRef = useRef(words);
  wordsRef.current = words;

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const nextQuestion = useCallback(() => {
    const pool = wordsRef.current;
    if (pool.length === 0) return;
    const randomWord = pool[Math.floor(Math.random() * pool.length)];
    setCurrentWord(randomWord);
    const opts = makeOptions(pool, randomWord.az, 4);
    setOptions(opts);
  }, []);

  const startBlitz = useCallback(() => {
    if (wordsRef.current.length === 0) return;
    setIsPlaying(true);
    setTimeLeft(60);
    setScore(0);
    setCombo(1);
    setMaxCombo(1);
    setCorrectCount(0);
    setWrongCount(0);
    setFeedbackEffect(null);
    nextQuestion();
    if (soundEnabled) playSound('click');
  }, [nextQuestion, soundEnabled]);

  const endBlitz = useCallback(() => {
    setIsPlaying(false);
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    const finalScore = scoreRef.current;
    // Save high score
    if (finalScore > highScore) {
      setHighScore(finalScore);
      localStorage.setItem('wordbrick_blitz_highscore', String(finalScore));
    }

    if (soundEnabled) playSound('fanfare');
    confetti({
      particleCount: 120,
      spread: 90,
      origin: { y: 0.6 },
    });

    const earnedXP = Math.max(20, Math.floor(finalScore / 5));
    addXP(earnedXP);
    if (onXpEarned) onXpEarned(earnedXP);
  }, [highScore, onXpEarned, soundEnabled]);

  // Clean timer countdown: run single interval while isPlaying is active
  useEffect(() => {
    if (!isPlaying) return;

    timerRef.current = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isPlaying]);

  // Handle timer expiry cleanly outside state setter
  useEffect(() => {
    if (isPlaying && timeLeft === 0) {
      endBlitz();
    }
  }, [isPlaying, timeLeft, endBlitz]);

  const handleOptionClick = useCallback((selectedAz: string) => {
    if (!currentWord || !isPlaying || feedbackEffect !== null) return;

    const isCorrect = selectedAz === currentWord.az;

    if (isCorrect) {
      const addedPoints = 10 * combo;
      setScore((prev) => prev + addedPoints);
      const newCombo = combo + 1;
      setCombo(newCombo);
      setMaxCombo((prevMax) => (newCombo > prevMax ? newCombo : prevMax));
      setCorrectCount((prev) => prev + 1);
      setFeedbackEffect('correct');

      // P1 Düzəliş: Blitz sürət oyunudur, Leitner qutularına və təqvim tarixlərinə toxunmur
      onUpdateWord({
        ...currentWord,
        correct: currentWord.correct + 1,
      });
      if (soundEnabled) playSound('correct');
    } else {
      setCombo(1);
      setWrongCount((prev) => prev + 1);
      setFeedbackEffect('wrong');

      // P1 Düzəliş: Blitz-də səhv cavab öyrənilmiş kartı 1-ci qutuya yıxmır
      onUpdateWord({
        ...currentWord,
        wrong: currentWord.wrong + 1,
      });
      if (soundEnabled) playSound('wrong');
    }

    if (feedbackTimerRef.current) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setFeedbackEffect(null);
      nextQuestion();
      feedbackTimerRef.current = null;
    }, 200);
  }, [currentWord, isPlaying, feedbackEffect, combo, onUpdateWord, soundEnabled, nextQuestion]);

  // Pre-game Welcome Screen
  if (!isPlaying && timeLeft === 60 && score === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center animate-fade-in">
        <div className="w-24 h-24 mx-auto rounded-3xl bg-gradient-to-tr from-amber-500 to-orange-600 flex items-center justify-center text-slate-950 mb-6 shadow-2xl shadow-orange-500/30">
          <Zap className="w-12 h-12 fill-current" />
        </div>

        <h2 className="text-3xl sm:text-4xl font-extrabold text-white mb-2">
          ⚡ Söz Blitz: 60 Saniyəlik Adrenalin
        </h2>
        <p className="text-sm text-slate-300 max-w-md mx-auto mb-6 leading-relaxed">
          Zamanla yarışın! Hər ardıcıl düzgün cavabda <strong>Kombo (x2, x3, x5)</strong> qazanın, xalınızı artırın və rekord vurun.
        </p>

        {highScore > 0 && (
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 font-bold text-sm mb-8">
            <Trophy className="w-4 h-4" />
            <span>Şəxsi Rekordunuz: {highScore} Xal</span>
          </div>
        )}

        <div>
          <button
            onClick={startBlitz}
            disabled={words.length === 0}
            className="flex items-center justify-center gap-2 px-10 py-4 mx-auto rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-lg transition-transform active:scale-95 shadow-xl shadow-amber-500/30 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Play className="w-6 h-6 fill-current" />
            <span>{words.length === 0 ? 'Əvvəlcə Lüğətə Söz Əlavə Edin' : 'Blitz Oyununu Başlat (60s)'}</span>
          </button>
        </div>
      </div>
    );
  }

  // End of Game Screen
  if (!isPlaying && timeLeft === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12 text-center animate-fade-in">
        <div className="w-20 h-20 mx-auto rounded-3xl bg-gradient-to-tr from-amber-500 to-orange-500 flex items-center justify-center text-slate-950 mb-6 shadow-xl shadow-amber-500/20">
          <Trophy className="w-10 h-10" />
        </div>

        <h2 className="text-3xl font-extrabold text-white mb-1">Vaxt Bitdi!</h2>
        <p className="text-slate-400 text-xs mb-6">Möhtəşəm sürət və diqqət sınağı!</p>

        <div className="grid grid-cols-3 gap-3 bg-slate-800/80 p-6 rounded-2xl border border-slate-700 mb-6">
          <div>
            <div className="text-3xl font-black text-amber-400">{score}</div>
            <div className="text-xs text-slate-400 mt-1">Yekun Xal</div>
          </div>
          <div>
            <div className="text-3xl font-black text-orange-400">x{maxCombo}</div>
            <div className="text-xs text-slate-400 mt-1">Maks. Kombo</div>
          </div>
          <div>
            <div className="text-3xl font-black text-emerald-400">{correctCount}</div>
            <div className="text-xs text-slate-400 mt-1">Düzgün Söz</div>
          </div>
        </div>

        <button
          onClick={startBlitz}
          className="flex items-center justify-center gap-2 w-full py-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold transition-all shadow-lg active:scale-95"
        >
          <RotateCcw className="w-5 h-5" />
          <span>Yenidən Oyna (Rekordu Yenilə)</span>
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      {/* Top HUD: Timer, Score, Combo */}
      <div className="bg-slate-800/80 rounded-2xl p-4 border border-slate-700 shadow-xl mb-6 flex items-center justify-between">
        {/* Time Left */}
        <div className="flex items-center gap-2">
          <Clock className={`w-5 h-5 ${timeLeft <= 10 ? 'text-rose-500 animate-spin' : 'text-amber-400'}`} />
          <span className={`text-2xl font-black font-mono ${timeLeft <= 10 ? 'text-rose-400 animate-pulse' : 'text-white'}`}>
            {timeLeft}s
          </span>
        </div>

        {/* Combo Multiplier */}
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-500/15 border border-orange-500/30 text-orange-400 font-black text-sm">
          <Flame className="w-4 h-4 fill-current animate-bounce" />
          <span>x{combo} KOMBO</span>
        </div>

        {/* Score */}
        <div className="text-right">
          <div className="text-xs text-slate-400 font-semibold uppercase">Xal</div>
          <div className="text-2xl font-black text-amber-400 font-mono">{score}</div>
        </div>
      </div>

      {/* Question Card */}
      {currentWord && (
        <div
          className={`bg-slate-800/90 rounded-2xl p-8 border text-center shadow-2xl mb-6 transition-all duration-150 ${
            feedbackEffect === 'correct'
              ? 'border-emerald-500/80 ring-4 ring-emerald-500/20'
              : feedbackEffect === 'wrong'
              ? 'border-rose-500/80 ring-4 ring-rose-500/20'
              : 'border-slate-700'
          }`}
        >
          <span className="text-xs uppercase tracking-wider text-slate-400 font-semibold block mb-2">
            Sürətlə düzgün tərcüməni seçin:
          </span>
          <h2 className="text-4xl sm:text-5xl font-black text-white tracking-tight">
            {currentWord.word}
          </h2>
          {currentWord.phonetic && (
            <p className="text-xs font-mono text-amber-400/80 mt-1">
              {currentWord.phonetic}
            </p>
          )}
        </div>
      )}

      {/* 4 Rapid Options */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {options.map((opt, i) => (
          <button
            key={i}
            onClick={() => handleOptionClick(opt)}
            className="p-4 rounded-xl bg-slate-800/90 hover:bg-slate-700/80 border border-slate-700 text-white font-bold text-base text-left transition-transform active:scale-95 shadow-md flex items-center justify-between"
          >
            <span>{opt}</span>
            <span className="w-6 h-6 rounded-lg bg-slate-900/60 text-slate-400 font-mono text-xs flex items-center justify-center">
              {i + 1}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};
