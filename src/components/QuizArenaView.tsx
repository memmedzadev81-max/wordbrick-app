import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  HelpCircle, 
  Volume2, 
  Check, 
  X, 
  RotateCcw, 
  Award, 
  Sparkles, 
  Flame, 
  Shuffle, 
  Ear, 
  AlignLeft,
  ChevronRight
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { WordItem } from '../types';
import { makeOptions, updateCard } from '../utils/leitner';
import { speakText, playSound } from '../utils/audio';
import { addXP } from '../utils/gamification';
import { getMicroGrammarRule } from '../utils/wordFamily';

interface QuizArenaViewProps {
  words: WordItem[];
  onUpdateWord: (updatedWord: WordItem) => void;
  soundEnabled: boolean;
  onXpEarned?: (amount: number) => void;
}

export const QuizArenaView: React.FC<QuizArenaViewProps> = ({
  words,
  onUpdateWord,
  soundEnabled,
  onXpEarned,
}) => {
  const [quizMode, setQuizMode] = useState<'multiple' | 'listening' | 'scramble'>('multiple');
  const [questions, setQuestions] = useState<WordItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [options, setOptions] = useState<string[]>([]);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [lastAnswerCorrect, setLastAnswerCorrect] = useState<boolean | null>(null);
  const [score, setScore] = useState({ correct: 0, wrong: 0 });
  const [isCompleted, setIsCompleted] = useState(false);

  // For Scramble mode
  const [scrambledLetters, setScrambledLetters] = useState<{ id: number; char: string; used: boolean }[]>([]);
  const [assembledLetters, setAssembledLetters] = useState<{ id: number; char: string }[]>([]);

  const wordsRef = useRef(words);
  wordsRef.current = words;

  const setupQuestion = useCallback((word: WordItem, mode: 'multiple' | 'listening' | 'scramble') => {
    if (!word) return;
    setIsAnswered(false);
    setSelectedOption(null);
    setLastAnswerCorrect(null);

    if (mode === 'multiple' || mode === 'listening') {
      const opts = makeOptions(wordsRef.current, word.az, 4);
      setOptions(opts);
      if (mode === 'listening') {
        speakText(word.word);
      }
    } else if (mode === 'scramble') {
      const chars = word.word.toLowerCase().replace(/[^a-z]/g, '').split('');
      const scrambled = chars
        .map((char, index) => ({ id: index, char, used: false }))
        .map((v) => ({ v, r: Math.random() })).sort((a, b) => a.r - b.r).map(({ v }) => v);
      setScrambledLetters(scrambled);
      setAssembledLetters([]);
    }
  }, []);

  // Initialize quiz with 10 random words
  const startQuiz = useCallback((mode = quizMode) => {
    const sourceWords = wordsRef.current;
    if (sourceWords.length === 0) return;
    const shuffled = [...sourceWords].map((v) => ({ v, r: Math.random() })).sort((a, b) => a.r - b.r).map(({ v }) => v);
    const selected = shuffled.slice(0, Math.min(10, shuffled.length));
    setQuestions(selected);
    setCurrentIndex(0);
    setScore({ correct: 0, wrong: 0 });
    setIsCompleted(false);
    setIsAnswered(false);
    setSelectedOption(null);
    setupQuestion(selected[0], mode);
  }, [quizMode, setupQuestion]);

  // Only start/reset quiz when quizMode changes or on initial mount
  useEffect(() => {
    if (wordsRef.current.length > 0) {
      startQuiz(quizMode);
    }
  }, [quizMode, startQuiz]);

  const currentQuestion = questions[currentIndex];

  const handleSelectOption = useCallback((opt: string) => {
    if (isAnswered || !currentQuestion) return;
    setSelectedOption(opt);
    setIsAnswered(true);

    const isCorrect = opt === currentQuestion.az;
    setLastAnswerCorrect(isCorrect);

    // Update Leitner box
    const updated = updateCard(currentQuestion, isCorrect);
    onUpdateWord(updated);

    if (isCorrect) {
      setScore((prev) => ({ ...prev, correct: prev.correct + 1 }));
      if (soundEnabled) playSound('correct');
    } else {
      setScore((prev) => ({ ...prev, wrong: prev.wrong + 1 }));
      if (soundEnabled) playSound('wrong');
    }
  }, [isAnswered, currentQuestion, onUpdateWord, soundEnabled]);

  // Letter assemble for Scramble
  const handleLetterClick = useCallback((item: { id: number; char: string; used: boolean }) => {
    if (isAnswered || item.used || !currentQuestion) return;

    setScrambledLetters((prev) =>
      prev.map((l) => (l.id === item.id ? { ...l, used: true } : l))
    );
    const newAssembled = [...assembledLetters, { id: item.id, char: item.char }];
    setAssembledLetters(newAssembled);

    if (soundEnabled) playSound('click');

    const cleanWord = currentQuestion.word.toLowerCase().replace(/[^a-z]/g, '');
    if (newAssembled.length === cleanWord.length) {
      const assembledWord = newAssembled.map((l) => l.char).join('');
      const isCorrect = assembledWord === cleanWord;
      setIsAnswered(true);
      setLastAnswerCorrect(isCorrect);

      const updated = updateCard(currentQuestion, isCorrect);
      onUpdateWord(updated);

      if (isCorrect) {
        setScore((prev) => ({ ...prev, correct: prev.correct + 1 }));
        if (soundEnabled) playSound('correct');
      } else {
        setScore((prev) => ({ ...prev, wrong: prev.wrong + 1 }));
        if (soundEnabled) playSound('wrong');
      }
    }
  }, [isAnswered, currentQuestion, assembledLetters, soundEnabled, onUpdateWord]);

  const handleRemoveLetter = useCallback((index: number) => {
    if (isAnswered) return;
    const itemToRemove = assembledLetters[index];
    if (!itemToRemove) return;
    setAssembledLetters((prev) => prev.filter((_, i) => i !== index));
    setScrambledLetters((prev) =>
      prev.map((l) => (l.id === itemToRemove.id ? { ...l, used: false } : l))
    );
    if (soundEnabled) playSound('click');
  }, [isAnswered, assembledLetters, soundEnabled]);

  const handleNextQuestion = useCallback(() => {
    if (currentIndex < questions.length - 1) {
      const nextIdx = currentIndex + 1;
      setCurrentIndex(nextIdx);
      setupQuestion(questions[nextIdx], quizMode);
    } else {
      setIsCompleted(true);
      const earnedXp = Math.max(10, score.correct * 5);
      addXP(earnedXp);
      if (onXpEarned) onXpEarned(earnedXp);
      if (soundEnabled) playSound('fanfare');
      confetti({
        particleCount: 100,
        spread: 80,
        origin: { y: 0.6 },
      });
    }
  }, [currentIndex, questions, setupQuestion, quizMode, score.correct, onXpEarned, soundEnabled]);

  if (isCompleted) {
    const total = score.correct + score.wrong;
    const accuracy = total > 0 ? Math.round((score.correct / total) * 100) : 0;

    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center animate-fade-in">
        <div className="w-20 h-20 mx-auto rounded-3xl bg-amber-500/20 text-amber-400 flex items-center justify-center mb-6 border border-amber-500/30">
          <Award className="w-10 h-10" />
        </div>

        <h2 className="text-3xl font-extrabold text-white mb-2">Test Tamamlandı!</h2>
        <p className="text-slate-400 text-sm mb-6">
          Sözlərinizin Leitner təkrar qutuları və növbəti təkrar tarixləri avtomatik yeniləndi.
        </p>

        <div className="grid grid-cols-3 gap-4 bg-slate-800/80 p-6 rounded-2xl border border-slate-700 mb-8">
          <div>
            <div className="text-2xl font-extrabold text-emerald-400">{score.correct}</div>
            <div className="text-xs text-slate-400 mt-1">Düzgün</div>
          </div>
          <div>
            <div className="text-2xl font-extrabold text-rose-400">{score.wrong}</div>
            <div className="text-xs text-slate-400 mt-1">Səhv</div>
          </div>
          <div>
            <div className="text-2xl font-extrabold text-amber-400">%{accuracy}</div>
            <div className="text-xs text-slate-400 mt-1">Dəqiqlik</div>
          </div>
        </div>

        <button
          onClick={() => startQuiz()}
          className="flex items-center justify-center gap-2 w-full py-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold transition-all shadow-lg shadow-amber-500/20"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Yeni Testə Başla</span>
        </button>
      </div>
    );
  }

  if (!currentQuestion) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <p className="text-slate-400 text-sm">Test üçün lüğətdə ən azı 1 söz olmalıdır.</p>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      {/* Mode Switcher */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center rounded-xl bg-slate-800 p-1 border border-slate-700/80">
          <button
            onClick={() => { if (quizMode !== 'multiple') setQuizMode('multiple'); else startQuiz('multiple'); }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              quizMode === 'multiple' ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'
            }`}
          >
            <AlignLeft className="w-3.5 h-3.5" />
            <span>4 Variant</span>
          </button>
          <button
            onClick={() => { if (quizMode !== 'listening') setQuizMode('listening'); else startQuiz('listening'); }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              quizMode === 'listening' ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Ear className="w-3.5 h-3.5" />
            <span>Dinləmə</span>
          </button>
          <button
            onClick={() => { if (quizMode !== 'scramble') setQuizMode('scramble'); else startQuiz('scramble'); }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              quizMode === 'scramble' ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>Hərf Yığma</span>
          </button>
        </div>

        {/* Question Counter & Score */}
        <div className="flex items-center gap-3 text-xs font-semibold">
          <span className="text-emerald-400">✓ {score.correct}</span>
          <span className="text-rose-400">✗ {score.wrong}</span>
          <span className="text-slate-400 font-mono">
            {currentIndex + 1} / {questions.length}
          </span>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden mb-8">
        <div
          className="bg-amber-500 h-full transition-all duration-300"
          style={{ width: `${((currentIndex + 1) / questions.length) * 100}%` }}
        />
      </div>

      {/* Question Card */}
      <div className="bg-slate-800/80 rounded-2xl p-6 sm:p-8 border border-slate-700 shadow-xl mb-6 text-center space-y-4">
        {quizMode === 'multiple' && (
          <div>
            <span className="text-xs uppercase tracking-wider text-slate-400 font-semibold block mb-2">
              Bu sözün Azərbaycan dilində mənası nədir?
            </span>
            <div className="flex items-center justify-center gap-3">
              <h2 className="text-3xl sm:text-4xl font-extrabold text-white">
                {currentQuestion.word}
              </h2>
              <button
                onClick={() => speakText(currentQuestion.word)}
                className="text-amber-400 hover:text-amber-300 p-1"
                title="Sözü səsləndir"
              >
                <Volume2 className="w-5 h-5" />
              </button>
            </div>
            {currentQuestion.phonetic && (
              <p className="text-xs font-mono text-slate-400 mt-1">
                {currentQuestion.phonetic}
              </p>
            )}
          </div>
        )}

        {quizMode === 'listening' && (
          <div className="py-4">
            <span className="text-xs uppercase tracking-wider text-slate-400 font-semibold block mb-4">
              Səsi dinləyin və düzgün tərcüməni seçin
            </span>
            <button
              onClick={() => speakText(currentQuestion.word)}
              className="w-16 h-16 mx-auto rounded-full bg-amber-500 text-slate-950 flex items-center justify-center hover:scale-105 active:scale-95 transition-transform shadow-lg shadow-amber-500/30"
              title="Yenidən dinlə"
            >
              <Volume2 className="w-8 h-8" />
            </button>
            {isAnswered && (
              <div className="mt-4 text-xl font-bold text-white">
                "{currentQuestion.word}"
              </div>
            )}
          </div>
        )}

        {quizMode === 'scramble' && (
          <div>
            <span className="text-xs uppercase tracking-wider text-slate-400 font-semibold block mb-2">
              Hərfləri ardıcıllıqla seçərək İngilis sözünü qurun:
            </span>
            <h3 className="text-2xl font-extrabold text-amber-400 mb-4">
              "{currentQuestion.az}"
            </h3>

            {/* Assembled Word Slot */}
            <div className="flex items-center justify-center gap-1.5 min-h-[48px] bg-slate-900/80 rounded-xl p-2 border border-slate-700/80 mb-6">
              {assembledLetters.length === 0 ? (
                <span className="text-xs text-slate-500 italic">Hərfləri aşağıdan seçin...</span>
              ) : (
                assembledLetters.map((item, i) => (
                  <button
                    key={i}
                    onClick={() => handleRemoveLetter(i)}
                    className="w-10 h-10 rounded-lg bg-amber-500 text-slate-950 font-mono font-extrabold text-lg flex items-center justify-center hover:bg-amber-400 transition-colors shadow-sm"
                  >
                    {item.char.toUpperCase()}
                  </button>
                ))
              )}
            </div>

            {/* Scrambled letter buttons */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              {scrambledLetters.map((item) => (
                <button
                  key={item.id}
                  onClick={() => handleLetterClick(item)}
                  disabled={item.used || isAnswered}
                  className={`w-11 h-11 rounded-xl font-mono font-bold text-lg transition-all ${
                    item.used
                      ? 'bg-slate-900/50 text-slate-600 border border-slate-800 cursor-not-allowed'
                      : 'bg-slate-700 hover:bg-slate-600 text-white shadow-md active:scale-95'
                  }`}
                >
                  {item.char.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Options for Multiple Choice & Listening Modes */}
      {(quizMode === 'multiple' || quizMode === 'listening') && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
          {options.map((opt, i) => {
            const isSelected = selectedOption === opt;
            const isCorrect = opt === currentQuestion.az;

            let btnStyle = 'bg-slate-800/80 border-slate-700 hover:border-slate-600 text-slate-200';
            if (isAnswered) {
              if (isCorrect) {
                btnStyle = 'bg-emerald-500/20 border-emerald-500 text-emerald-300 font-bold';
              } else if (isSelected && !isCorrect) {
                btnStyle = 'bg-rose-500/20 border-rose-500 text-rose-300 font-bold';
              } else {
                btnStyle = 'bg-slate-800/40 border-slate-800 text-slate-500 opacity-60';
              }
            }

            return (
              <button
                key={i}
                onClick={() => handleSelectOption(opt)}
                disabled={isAnswered}
                className={`p-4 rounded-xl border text-left font-medium text-sm transition-all duration-200 flex items-center justify-between ${btnStyle}`}
              >
                <span>{opt}</span>
                {isAnswered && isCorrect && <Check className="w-5 h-5 text-emerald-400" />}
                {isAnswered && isSelected && !isCorrect && <X className="w-5 h-5 text-rose-400" />}
              </button>
            );
          })}
        </div>
      )}

      {/* Next Question Button & Micro-Grammar Feedback after answer */}
      {isAnswered && (
        <div className="space-y-3 animate-fade-in">
          {lastAnswerCorrect === false && (() => {
            const rule = getMicroGrammarRule(currentQuestion);
            return (
              <div className="bg-rose-500/10 border border-rose-500/30 rounded-xl p-4 text-xs space-y-1.5">
                <div className="font-bold text-rose-300">
                  Mikro-Qrammatika Düzəlişi · {rule.title}
                </div>
                <p className="text-slate-200">{rule.ruleAz}</p>
                <p className="font-mono text-amber-300">{rule.commonMistake}</p>
              </div>
            );
          })()}

          <div className="flex items-center justify-between bg-slate-800/90 p-4 rounded-xl border border-slate-700">
            <div className="text-xs">
              <span className="text-slate-400">Düzgün Cavab: </span>
              <strong className="text-white">{currentQuestion.word} = {currentQuestion.az}</strong>
            </div>

            <button
              onClick={handleNextQuestion}
              className="flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-colors"
            >
              <span>Növbəti Sual</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
