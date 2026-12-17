import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { 
  Volume2, 
  RotateCw, 
  Check, 
  X, 
  ChevronRight, 
  ChevronLeft, 
  Sparkles, 
  Mic, 
  Star, 
  Filter, 
  Layers,
  Calendar,
  Zap,
  Turtle,
  Keyboard,
  BookOpen,
  Lightbulb
} from 'lucide-react';
import { WordItem, LearningMode } from '../types';
import { speakText, playSound, getSpeechPrefs, setSpeechPrefs } from '../utils/audio';
import { addXP } from '../utils/gamification';
import { getTodayDateString, addDaysToDate, INTERVALS } from '../utils/leitner';
import { getRichExamplesForWord, getMnemonicHint } from '../utils/sentenceExamples';
import { getWordPronunciationRecord } from '../utils/pronunciationCoach';
import { getWordFamily, getMicroGrammarRule } from '../utils/wordFamily';

interface FlashcardsViewProps {
  words: WordItem[];
  selectedWord?: WordItem;
  onUpdateWord: (updatedWord: WordItem) => void;
  onSelectModeWithWord: (mode: LearningMode, word: WordItem) => void;
  onOpenPronunciationCoach?: (word: WordItem) => void;
  soundEnabled: boolean;
  onXpEarned?: (amount: number) => void;
}

export const FlashcardsView: React.FC<FlashcardsViewProps> = ({
  words,
  selectedWord,
  onUpdateWord,
  onSelectModeWithWord,
  onOpenPronunciationCoach,
  soundEnabled,
  onXpEarned,
}) => {
  const [filterType, setFilterType] = useState<'all' | 'due' | 'box1' | 'favorites'>('all');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [accent, setAccent] = useState<'US' | 'UK'>(() => getSpeechPrefs().accent);
  const [exampleIdx, setExampleIdx] = useState(0);
  const [isEnrichingCard, setIsEnrichingCard] = useState(false);

  useEffect(() => {
    const syncPrefs = () => setAccent(getSpeechPrefs().accent);
    window.addEventListener('wordbrick:speech-prefs-updated', syncPrefs);
    return () => window.removeEventListener('wordbrick:speech-prefs-updated', syncPrefs);
  }, []);

  // Jump to selectedWord when opened from Dictionary, Dashboard, Forecast, or Roadmap
  useEffect(() => {
    if (!selectedWord) return;
    const idx = words.findIndex((w) => w.id === selectedWord.id);
    if (idx >= 0) {
      setFilterType('all');
      setCurrentIndex(idx);
      setIsFlipped(false);
    }
  }, [selectedWord?.id]);

  // Filter words with useMemo so flipping cards or changing accent does not re-filter the entire word list
  const todayStr = useMemo(() => getTodayDateString(), []);

  const dueCount = useMemo(() => {
    let count = 0;
    for (let i = 0; i < words.length; i++) {
      if (words[i].next_review <= todayStr) count++;
    }
    return count;
  }, [words, todayStr]);

  const filteredWords = useMemo(() => {
    if (filterType === 'all') return words;
    return words.filter((w) => {
      if (filterType === 'due') return w.next_review <= todayStr;
      if (filterType === 'box1') return w.box === 1;
      if (filterType === 'favorites') return !!w.favorite;
      return true;
    });
  }, [words, filterType, todayStr]);

  const isFilterEmptyFallback = filterType !== 'all' && filteredWords.length === 0 && words.length > 0;
  const activeWords = filteredWords.length > 0 ? filteredWords : words;
  const safeIndex = activeWords.length > 0 ? Math.min(currentIndex, activeWords.length - 1) : 0;
  const currentWord = activeWords[safeIndex] || words[0];

  const cardExamples = useMemo(
    () => (currentWord ? getRichExamplesForWord(currentWord) : []),
    [currentWord]
  );
  const cardMnemonic = useMemo(
    () => (currentWord ? getMnemonicHint(currentWord) : ''),
    [currentWord]
  );
  const cardWordFamily = useMemo(
    () => (currentWord ? getWordFamily(currentWord) : null),
    [currentWord]
  );
  const cardGrammarRule = useMemo(
    () => (currentWord ? getMicroGrammarRule(currentWord) : null),
    [currentWord]
  );

  const handleEnrichCardWithAi = useCallback(
    async (e: React.MouseEvent) => {
      e.stopPropagation();
      if (!currentWord || isEnrichingCard) return;
      setIsEnrichingCard(true);
      try {
        const res = await fetch('/api/gemini/word-deep-card', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            word: currentWord.word,
            az: currentWord.az,
            partOfSpeech: currentWord.partOfSpeech,
          }),
        });
        const data = await res.json();
        if (res.ok && data.success) {
          onUpdateWord({
            ...currentWord,
            wordFamily: data.wordFamily || currentWord.wordFamily,
            grammarNote: data.grammarNote || currentWord.grammarNote,
            mnemonic: data.mnemonic || currentWord.mnemonic,
            collocations:
              Array.isArray(data.collocations) && data.collocations.length > 0
                ? data.collocations
                : currentWord.collocations,
          });
          if (soundEnabled) playSound('correct');
        }
      } catch {
        // ignore network issues offline
      } finally {
        setIsEnrichingCard(false);
      }
    },
    [currentWord, isEnrichingCard, onUpdateWord, soundEnabled]
  );

  const bestPronunciationRecord = currentWord
    ? getWordPronunciationRecord(currentWord.id)
    : null;

  useEffect(() => {
    setExampleIdx(0);
  }, [currentWord?.id]);

  const handleNext = useCallback(() => {
    if (activeWords.length === 0) return;
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev < activeWords.length - 1 ? prev + 1 : 0));
    if (soundEnabled) playSound('click');
  }, [activeWords.length, soundEnabled]);

  const handlePrev = useCallback(() => {
    if (activeWords.length === 0) return;
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev > 0 ? prev - 1 : Math.max(0, activeWords.length - 1)));
    if (soundEnabled) playSound('click');
  }, [activeWords.length, soundEnabled]);

  const handleFlip = useCallback(() => {
    setIsFlipped((prev) => !prev);
    if (soundEnabled) playSound('flip');
  }, [soundEnabled]);

  /**
   * 4-pilləli Anki / Leitner qərar sistemi
   * grade: 'again' (1 gün), 'hard' (2 gün), 'good' (növbəti qutu intervalı), 'easy' (14 gün)
   */
  const handleGradeDecision = useCallback((grade: 'again' | 'hard' | 'good' | 'easy') => {
    // P0 Qayda: Kart çevrilmədən qiymət verilə bilməz!
    if (!currentWord || !isFlipped) return;

    let nextBox = currentWord.box;
    let daysToAdd = 1;
    let isCorrect = true;

    if (grade === 'again') {
      nextBox = 1;
      daysToAdd = 1;
      isCorrect = false;
    } else if (grade === 'hard') {
      nextBox = Math.max(1, currentWord.box);
      daysToAdd = 2;
    } else if (grade === 'good') {
      nextBox = Math.min(currentWord.box + 1, 5);
      daysToAdd = INTERVALS[nextBox] || 4;
    } else if (grade === 'easy') {
      nextBox = Math.min(currentWord.box + 2, 5);
      daysToAdd = 14;
    }

    const nextDate = addDaysToDate(todayStr, daysToAdd);

    const updated: WordItem = {
      ...currentWord,
      box: nextBox,
      correct: isCorrect ? currentWord.correct + 1 : currentWord.correct,
      wrong: !isCorrect ? currentWord.wrong + 1 : currentWord.wrong,
      next_review: nextDate,
    };

    onUpdateWord(updated);

    // Award XP
    const earnedXP = grade === 'easy' ? 15 : grade === 'good' ? 10 : 5;
    addXP(earnedXP);
    if (onXpEarned) onXpEarned(earnedXP);

    if (soundEnabled) {
      playSound(isCorrect ? 'correct' : 'wrong');
    }

    setIsFlipped(false);

    // P0 Düzəliş: "due" və ya "box1" rejimində qiymətləndirilən söz siyahıdan çıxdığı üçün
    // növbəti söz cari indeksə keçir — handleNext() çağıraraq növbəti sözü atlamırıq!
    if (filterType === 'due' || filterType === 'box1') {
      setCurrentIndex((prev) => {
        const remainingCount = filteredWords.length - 1;
        if (remainingCount <= 0) return 0;
        return prev >= remainingCount ? 0 : prev;
      });
    } else {
      setTimeout(() => {
        handleNext();
      }, 150);
    }
  }, [currentWord, isFlipped, todayStr, onUpdateWord, onXpEarned, soundEnabled, filterType, filteredWords.length, handleNext]);

  const handleToggleFavorite = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    if (!currentWord) return;
    const updated = { ...currentWord, favorite: !currentWord.favorite };
    onUpdateWord(updated);
  }, [currentWord, onUpdateWord]);

  const handleSpeak = useCallback((text: string, slow: boolean = false, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    speakText(text, slow, accent);
  }, [accent]);

  // Keyboard Shortcuts Listener (via ref to prevent stale closures)
  const keyActionRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyActionRef.current = (e: KeyboardEvent) => {
    // Do not intercept shortcuts when an overlay/modal dialog is active
    if (document.querySelector('[role="dialog"]')) {
      return;
    }
    const target = e.target as HTMLElement;
    if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
      return;
    }

    if (e.code === 'Space' || e.key === 'Enter') {
      e.preventDefault();
      handleFlip();
    } else if (e.key === '1') {
      e.preventDefault();
      if (isFlipped) handleGradeDecision('again');
    } else if (e.key === '2') {
      e.preventDefault();
      if (isFlipped) handleGradeDecision('hard');
    } else if (e.key === '3') {
      e.preventDefault();
      if (isFlipped) handleGradeDecision('good');
    } else if (e.key === '4') {
      e.preventDefault();
      if (isFlipped) handleGradeDecision('easy');
    } else if (e.key.toLowerCase() === 'r') {
      e.preventDefault();
      if (currentWord) handleSpeak(currentWord.word);
    } else if (e.key.toLowerCase() === 'p') {
      e.preventDefault();
      if (currentWord && onOpenPronunciationCoach) {
        onOpenPronunciationCoach(currentWord);
      }
    } else if (e.key.toLowerCase() === 'b') {
      e.preventDefault();
      if (currentWord) onSelectModeWithWord('bricks', currentWord);
    } else if (e.key.toLowerCase() === 's') {
      e.preventDefault();
      if (currentWord) onSelectModeWithWord('shadowing', currentWord);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      handleNext();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      handlePrev();
    }
  };

  useEffect(() => {
    const listener = (e: KeyboardEvent) => keyActionRef.current(e);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  if (!currentWord) {
    return (
      <div className="max-w-2xl mx-auto py-16 text-center">
        <p className="text-slate-400">Heç bir söz tapılmadı.</p>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      {/* Top Controls: Filter & Progress */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto pb-1">
          <button
            onClick={() => { setFilterType('all'); setCurrentIndex(0); }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              filterType === 'all'
                ? 'bg-amber-500 text-slate-950 font-bold'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            Bütün Sözlər ({words.length})
          </button>
          <button
            onClick={() => { setFilterType('due'); setCurrentIndex(0); }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 ${
              filterType === 'due'
                ? 'bg-emerald-500 text-slate-950 font-bold'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            Bugünlük Təkrar ({dueCount})
          </button>
          <button
            onClick={() => { setFilterType('box1'); setCurrentIndex(0); }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              filterType === 'box1'
                ? 'bg-rose-500 text-white font-bold'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            Qutu 1 (Təzə / Çətin)
          </button>
          <button
            onClick={() => { setFilterType('favorites'); setCurrentIndex(0); }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1 ${
              filterType === 'favorites'
                ? 'bg-yellow-500 text-slate-950 font-bold'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <Star className="w-3.5 h-3.5 fill-current" />
            Seçilmişlər
          </button>
        </div>

        {/* Accent switcher & Counter */}
        <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
          <div className="flex items-center rounded-lg bg-slate-800 p-0.5 text-xs font-semibold">
            <button
              onClick={() => {
                setAccent('US');
                setSpeechPrefs({ accent: 'US' });
              }}
              className={`px-2 py-1 rounded-md transition-colors ${
                accent === 'US' ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'
              }`}
            >
              🇺🇸 US
            </button>
            <button
              onClick={() => {
                setAccent('UK');
                setSpeechPrefs({ accent: 'UK' });
              }}
              className={`px-2 py-1 rounded-md transition-colors ${
                accent === 'UK' ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'
              }`}
            >
              🇬🇧 UK
            </button>
          </div>
          <div className="text-xs font-mono text-slate-400">
            {safeIndex + 1} / {activeWords.length}
          </div>
        </div>
      </div>

      {isFilterEmptyFallback && (
        <div className="mb-4 px-4 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 text-xs flex items-center justify-between">
          <span>
            {filterType === 'due'
              ? '🎉 Bugünlük bütün təkrar kartları tamamlanıb! Hazırda bütün lüğət göstərilir.'
              : filterType === 'favorites'
              ? '⭐ Hələ seçilmiş sözünüz yoxdur. Hazırda bütün lüğət göstərilir.'
              : 'Bu filtrdə söz qalmayıb. Hazırda bütün lüğət göstərilir.'}
          </span>
          <button
            onClick={() => setFilterType('all')}
            className="text-amber-400 hover:underline font-bold ml-3 shrink-0"
          >
            Hamısına keç
          </button>
        </div>
      )}

      {/* Progress Bar */}
      <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden mb-6">
        <div
          className="bg-amber-500 h-full transition-all duration-300"
          style={{ width: `${((safeIndex + 1) / Math.max(1, activeWords.length)) * 100}%` }}
        />
      </div>

      {/* Interactive Flashcard */}
      <div 
        className="relative min-h-[380px] w-full cursor-pointer select-none group"
        onClick={handleFlip}
      >
        <div 
          className={`w-full min-h-[380px] rounded-2xl bg-gradient-to-b from-slate-800/90 to-slate-900 border shadow-2xl p-6 sm:p-8 flex flex-col justify-between transition-all duration-300 ${
            isFlipped 
              ? 'bg-slate-800/95 border-amber-500/50 ring-1 ring-amber-500/20 shadow-amber-500/5' 
              : 'border-slate-700/80 hover:border-slate-600'
          }`}
        >
          {/* Card Top Details */}
          <div className="flex items-start justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <div 
                title={`Leitner Qutusu ${currentWord.box} / 5`}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-bold"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Qutu {currentWord.box}</span>
              </div>

              {currentWord.level && (
                <span className="px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-400 border border-blue-500/20 text-xs font-semibold">
                  {currentWord.level}
                </span>
              )}

              {currentWord.partOfSpeech && (
                <span className="italic text-xs text-slate-400 bg-slate-800/80 px-2 py-0.5 rounded">
                  {currentWord.partOfSpeech}
                </span>
              )}

              {currentWord.category && (
                <span className="text-xs text-slate-400 hidden sm:inline-block">
                  • {currentWord.category}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleToggleFavorite}
                className={`p-1.5 rounded-lg hover:bg-slate-700/60 transition-colors ${
                  currentWord.favorite ? 'text-amber-400' : 'text-slate-500 hover:text-slate-300'
                }`}
                title={currentWord.favorite ? 'Seçilmişlərdən sil' : 'Seçilmişlərə əlavə et'}
              >
                <Star className={`w-5 h-5 ${currentWord.favorite ? 'fill-current' : ''}`} />
              </button>
            </div>
          </div>

          {/* Card Center */}
          <div className="my-auto py-6 text-center">
            {!isFlipped ? (
              // FRONT SIDE
              <div className="space-y-4">
                <h1 className="text-4xl sm:text-5xl font-extrabold text-white tracking-tight drop-shadow-sm">
                  {currentWord.word}
                </h1>

                {currentWord.phonetic && (
                  <p className="text-sm font-mono text-amber-400/90 tracking-wide">
                    {currentWord.phonetic}
                  </p>
                )}

                {/* Audio & Pronunciation Coach buttons */}
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                  <button
                    onClick={(e) => handleSpeak(currentWord.word, false, e)}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-xs font-bold transition-transform active:scale-95 border border-amber-500/30 whitespace-nowrap shrink-0"
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>Tələffüz et [R]</span>
                  </button>

                  <button
                    onClick={(e) => handleSpeak(currentWord.word, true, e)}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-700/60 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition-transform active:scale-95 whitespace-nowrap shrink-0"
                    title="Yavaş tələffüz"
                  >
                    <Turtle className="w-3.5 h-3.5 text-amber-400" />
                    <span>Yavaş</span>
                  </button>

                  {onOpenPronunciationCoach && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenPronunciationCoach(currentWord);
                      }}
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-xs font-bold transition-transform active:scale-95 whitespace-nowrap shrink-0"
                      title="Səsini native tələffüzlə müqayisə et və Similarity Score qazan [P]"
                    >
                      <Mic className="w-3.5 h-3.5" />
                      <span>Pronunciation Coach [P]</span>
                    </button>
                  )}
                </div>

                {bestPronunciationRecord && (
                  <p className="text-xs font-mono tabular-nums text-emerald-400/90">
                    Ən yüksək oxşarlıq xalı: %{bestPronunciationRecord.bestScore} · {bestPronunciationRecord.attempts} cəhd
                  </p>
                )}

                <p className="text-xs text-slate-500 pt-3 flex items-center justify-center gap-1.5 font-mono">
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>Çevirmək üçün [Space] basın və ya toxunun</span>
                </p>
              </div>
            ) : (
              // BACK SIDE
              <div className="space-y-4 text-left">
                {currentWord.image && (
                  <div className="relative h-28 sm:h-32 w-full rounded-xl overflow-hidden mb-3 border border-slate-700/60">
                    <img 
                      src={currentWord.image} 
                      alt={currentWord.word}
                      className="w-full h-full object-cover" 
                      loading="lazy"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent" />
                    <div className="absolute bottom-2 left-3">
                      <span className="text-lg font-bold text-white drop-shadow">{currentWord.word}</span>
                    </div>
                  </div>
                )}

                <div>
                  <span className="text-xs uppercase tracking-wider text-amber-400 font-bold block mb-1">
                    Azərbaycanca Tərcüməsi
                  </span>
                  <p className="text-2xl sm:text-3xl font-extrabold text-white">
                    {currentWord.az}
                  </p>
                </div>

                {cardExamples.length > 0 && (() => {
                  const activeEx = cardExamples[exampleIdx % cardExamples.length];
                  return (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="bg-slate-900/80 rounded-xl p-3.5 border border-slate-700/60 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] uppercase tracking-wider text-amber-400 font-bold">
                            {activeEx.context} ({(exampleIdx % cardExamples.length) + 1}/{cardExamples.length})
                          </span>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setExampleIdx((i) => (i - 1 + cardExamples.length) % cardExamples.length);
                            }}
                            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold"
                            title="Əvvəlki nümunə cümlə"
                          >
                            ‹
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setExampleIdx((i) => (i + 1) % cardExamples.length);
                            }}
                            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-bold"
                            title="Növbəti kontekst cümləsi"
                          >
                            Növbəti cümlə ›
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleSpeak(activeEx.en, false, e)}
                            className="text-amber-400 hover:text-amber-300 p-1"
                            title="Cümləni səsləndir"
                          >
                            <Volume2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      <p className="text-sm font-medium text-slate-100">
                        {activeEx.en}
                      </p>
                      {activeEx.az && (
                        <p className="text-xs text-slate-400 italic">
                          {activeEx.az}
                        </p>
                      )}
                    </div>
                  );
                })()}

                {cardMnemonic && (
                  <div className="flex items-start gap-2 bg-amber-500/10 border border-amber-500/20 rounded-xl px-3 py-2 text-xs text-amber-200/90">
                    <Lightbulb className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                    <span>{cardMnemonic}</span>
                  </div>
                )}

                {/* Word Family & Micro-Grammar Enrichment */}
                {cardWordFamily && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="bg-slate-950/75 border border-slate-800 rounded-xl p-3 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-300">Söz Ailəsi (Word Family)</span>
                      <button
                        type="button"
                        onClick={handleEnrichCardWithAi}
                        disabled={isEnrichingCard}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 text-[11px] font-semibold border border-slate-700 disabled:opacity-50"
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>{isEnrichingCard ? 'Yenilənir...' : 'AI ilə Dərinləşdir'}</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      <div className="bg-slate-900/80 rounded-lg px-2 py-1.5">
                        <span className="text-[10px] text-slate-500 block">İsim</span>
                        <span className="text-slate-200 font-medium">{cardWordFamily.noun || '—'}</span>
                      </div>
                      <div className="bg-slate-900/80 rounded-lg px-2 py-1.5">
                        <span className="text-[10px] text-slate-500 block">Feil</span>
                        <span className="text-slate-200 font-medium">{cardWordFamily.verb || '—'}</span>
                      </div>
                      <div className="bg-slate-900/80 rounded-lg px-2 py-1.5">
                        <span className="text-[10px] text-slate-500 block">Sifət</span>
                        <span className="text-slate-200 font-medium">{cardWordFamily.adj || '—'}</span>
                      </div>
                      <div className="bg-slate-900/80 rounded-lg px-2 py-1.5">
                        <span className="text-[10px] text-slate-500 block">Zərf</span>
                        <span className="text-slate-200 font-medium">{cardWordFamily.adv || '—'}</span>
                      </div>
                    </div>
                    {cardGrammarRule && (
                      <div className="pt-1.5 border-t border-slate-800/80 text-[11px] text-sky-200/90">
                        <strong className="text-sky-400">{cardGrammarRule.title}:</strong> {cardGrammarRule.ruleAz}
                      </div>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between text-xs text-slate-400 pt-1">
                  <span>Düzgün: <strong className="text-emerald-400">{currentWord.correct}</strong></span>
                  <span>Səhv: <strong className="text-rose-400">{currentWord.wrong}</strong></span>
                  <span>Növbəti: <strong className="text-slate-300">{currentWord.next_review}</strong></span>
                </div>
              </div>
            )}
          </div>

          {/* Card Bottom */}
          <div 
            className="pt-4 border-t border-slate-700/60 flex items-center justify-between gap-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => onSelectModeWithWord('sentences', currentWord)}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-xs font-bold transition-colors border border-emerald-500/30"
                title="Bu sözün bütün cümlələri və oyunları"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Cümlələr & Oyun ({cardExamples.length})</span>
              </button>

              <button
                onClick={() => onSelectModeWithWord('bricks', currentWord)}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 text-xs font-semibold transition-colors border border-amber-500/20"
                title="Bu sözlə 3 kərpic cümlə qur [B]"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Kərpic</span>
              </button>

              <button
                onClick={() => onSelectModeWithWord('shadowing', currentWord)}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 text-xs font-semibold transition-colors border border-indigo-500/20 whitespace-nowrap shrink-0"
                title="Kölgələmə üsulu ilə cümləni məşq et [S]"
              >
                <Mic className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Kölgə</span>
              </button>

              {onOpenPronunciationCoach && (
                <button
                  onClick={() => onOpenPronunciationCoach(currentWord)}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-semibold transition-colors border border-slate-700 whitespace-nowrap shrink-0"
                  title="Sözün tələffüz oxşarlığını ölç (Similarity Score) [P]"
                >
                  <Mic className="w-3.5 h-3.5 text-amber-400" />
                  <span>Coach</span>
                </button>
              )}
            </div>

            <button
              onClick={handleFlip}
              className="text-xs font-semibold text-slate-400 hover:text-white flex items-center gap-1 px-2 py-1 rounded"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>{isFlipped ? 'Ön Tərəf' : 'Tərcümə'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Enhanced 4-Grade Anki / Leitner Feedback Buttons */}
      <div className="mt-6 space-y-3">
        {!isFlipped && (
          <div className="text-center text-xs text-amber-400 font-semibold bg-amber-500/10 py-2 px-3 rounded-xl border border-amber-500/20">
            💡 Qiymətləndirmək üçün əvvəlcə kartı çevirib mənanı görün (Boşluq / Space və ya klikləyin)
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {/* 1: Again */}
          <button
            onClick={() => handleGradeDecision('again')}
            disabled={!isFlipped}
            className={`flex flex-col items-center justify-center p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 font-bold transition-all ${
              !isFlipped ? 'opacity-40 cursor-not-allowed' : 'hover:bg-rose-500/20 active:scale-95'
            }`}
          >
            <div className="flex items-center gap-1 text-sm font-extrabold text-rose-400">
              <span className="font-mono text-xs px-1.5 py-0.5 bg-rose-950/60 rounded">1</span>
              <span>Yenidən</span>
            </div>
            <span className="text-[11px] text-rose-400/80 mt-0.5">1 gün sonra (Qutu 1)</span>
          </button>

          {/* 2: Hard */}
          <button
            onClick={() => handleGradeDecision('hard')}
            disabled={!isFlipped}
            className={`flex flex-col items-center justify-center p-3 rounded-xl bg-orange-500/10 border border-orange-500/30 text-orange-300 font-bold transition-all ${
              !isFlipped ? 'opacity-40 cursor-not-allowed' : 'hover:bg-orange-500/20 active:scale-95'
            }`}
          >
            <div className="flex items-center gap-1 text-sm font-extrabold text-orange-400">
              <span className="font-mono text-xs px-1.5 py-0.5 bg-orange-950/60 rounded">2</span>
              <span>Çətin</span>
            </div>
            <span className="text-[11px] text-orange-400/80 mt-0.5">2 gün sonra (Qutu {currentWord.box})</span>
          </button>

          {/* 3: Good */}
          <button
            onClick={() => handleGradeDecision('good')}
            disabled={!isFlipped}
            className={`flex flex-col items-center justify-center p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-bold transition-all ${
              !isFlipped ? 'opacity-40 cursor-not-allowed' : 'hover:bg-emerald-500/25 active:scale-95'
            }`}
          >
            <div className="flex items-center gap-1 text-sm font-extrabold text-emerald-400">
              <span className="font-mono text-xs px-1.5 py-0.5 bg-emerald-950/60 rounded">3</span>
              <span>Yaxşı</span>
            </div>
            <span className="text-[11px] text-emerald-400/80 mt-0.5">
              {INTERVALS[Math.min(currentWord.box + 1, 5)] || 4} gün sonra (Qutu {Math.min(currentWord.box + 1, 5)})
            </span>
          </button>

          {/* 4: Easy */}
          <button
            onClick={() => handleGradeDecision('easy')}
            disabled={!isFlipped}
            className={`flex flex-col items-center justify-center p-3 rounded-xl bg-sky-500/15 border border-sky-500/40 text-sky-300 font-bold transition-all ${
              !isFlipped ? 'opacity-40 cursor-not-allowed' : 'hover:bg-sky-500/25 active:scale-95'
            }`}
          >
            <div className="flex items-center gap-1 text-sm font-extrabold text-sky-400">
              <span className="font-mono text-xs px-1.5 py-0.5 bg-sky-950/60 rounded">4</span>
              <span>Asan</span>
            </div>
            <span className="text-[11px] text-sky-400/80 mt-0.5">14 gün sonra (Qutu {Math.min(currentWord.box + 2, 5)})</span>
          </button>
        </div>

        {/* Keyboard shortcut bar */}
        <div className="flex items-center justify-between text-[11px] text-slate-500 px-2 py-1">
          <div className="flex items-center gap-2">
            <Keyboard className="w-3.5 h-3.5 text-amber-500" />
            <span>Qısayollar: <code>[Space]</code> Çevir • <code>[1-4]</code> Dərəcə • <code>[R]</code> Səs • <code>[P]</code> Coach • <code>[← →]</code> Keçid</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrev}
              className="text-slate-400 hover:text-white flex items-center gap-0.5"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Əvvəlki
            </button>
            <span>•</span>
            <button
              onClick={handleNext}
              className="text-slate-400 hover:text-white flex items-center gap-0.5"
            >
              Növbəti <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
