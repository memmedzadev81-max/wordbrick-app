import React, { useState, useMemo, useCallback } from 'react';
import { 
  Sparkles, 
  CheckCircle2, 
  AlertCircle, 
  Volume2, 
  RotateCcw, 
  ArrowRight, 
  Bot, 
  Send,
  HelpCircle,
  Award,
  Layers,
  PlusCircle,
  Lightbulb
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { WordItem } from '../types';
import { wordStem, checkBricks } from '../utils/leitner';
import { speakText, playSound } from '../utils/audio';
import { getCollocationsForWord, SENTENCE_STARTERS } from '../data/collocations';
import { addXP, unlockBadge } from '../utils/gamification';

interface BrickBuilderViewProps {
  words: WordItem[];
  selectedWord?: WordItem;
  onSelectWord: (word: WordItem) => void;
  soundEnabled: boolean;
  onXpEarned?: (amount: number) => void;
}

export const BrickBuilderView: React.FC<BrickBuilderViewProps> = ({
  words,
  selectedWord,
  onSelectWord,
  soundEnabled,
  onXpEarned,
}) => {
  const currentWord = selectedWord || words[0];

  const wordsById = useMemo(() => {
    const map = new Map<number, WordItem>();
    for (let i = 0; i < words.length; i++) {
      map.set(words[i].id, words[i]);
    }
    return map;
  }, [words]);

  const wordSelectOptions = useMemo(
    () =>
      words.map((w) => ({
        id: w.id,
        label: `${w.word} (${w.az.slice(0, 20)}...)`,
      })),
    [words]
  );

  const stem = useMemo(() => (currentWord ? wordStem(currentWord.word) : ''), [currentWord?.word]);
  const collocations = useMemo(
    () => (currentWord ? getCollocationsForWord(currentWord.word) : []),
    [currentWord?.word]
  );

  const [activeBrickIdx, setActiveBrickIdx] = useState<number>(0);
  const [sentences, setSentences] = useState<string[]>(['', '', '']);

  // Pure memoized validation avoids extra useEffect re-render on every keystroke
  const validation = useMemo(() => {
    if (!currentWord) return { valid: false, messages: [] };
    return checkBricks(currentWord.word, sentences);
  }, [currentWord?.word, sentences]);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiFeedback, setAiFeedback] = useState<any | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const handleWordSelect = useCallback((word: WordItem) => {
    onSelectWord(word);
    setSentences(['', '', '']);
    setAiFeedback(null);
    setAiError(null);
  }, [onSelectWord]);

  const handleSelectChange = useCallback((e: React.ChangeEvent<HTMLSelectElement>) => {
    const found = wordsById.get(Number(e.target.value));
    if (found) handleWordSelect(found);
  }, [wordsById, handleWordSelect]);

  const handleSentenceChange = useCallback((index: number, val: string) => {
    setSentences((prev) => {
      const updated = [...prev];
      updated[index] = val;
      return updated;
    });
  }, []);

  const insertPhrase = useCallback((phrase: string) => {
    setSentences((prev) => {
      const currentText = prev[activeBrickIdx] || '';
      const newText = currentText ? `${currentText.trim()} ${phrase}` : phrase;
      const updated = [...prev];
      updated[activeBrickIdx] = newText;
      return updated;
    });
    if (soundEnabled) playSound('click');
  }, [activeBrickIdx, soundEnabled]);

  const getWordCount = (str: string) => str.trim().split(/\s+/).filter(Boolean).length;

  const handleCheckAndSubmit = useCallback(async () => {
    if (!currentWord) return;
    const res = checkBricks(currentWord.word, sentences);

    if (!res.valid) {
      if (soundEnabled) playSound('wrong');
      return;
    }

    if (soundEnabled) {
      playSound('fanfare');
    }
    confetti({
      particleCount: 80,
      spread: 70,
      origin: { y: 0.6 },
    });

    // Award XP & Badge
    addXP(35);
    unlockBadge('brick_architect');
    if (onXpEarned) onXpEarned(35);

    setIsAnalyzing(true);
    setAiFeedback(null);
    setAiError(null);

    try {
      const response = await fetch('/api/gemini/analyze-bricks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          word: currentWord.word,
          wordAz: currentWord.az,
          sentences: sentences,
        }),
      });

      const data = await response.json();
      if (response.ok && data.success) {
        setAiFeedback(data);
      } else {
        setAiError(data.error || 'AI təhlili zamanı xəta baş verdi.');
      }
    } catch (err) {
      console.error('AI check error:', err);
      setAiError('Serverlə əlaqə zamanı xəta baş verdi.');
    } finally {
      setIsAnalyzing(false);
    }
  }, [currentWord, sentences, soundEnabled, onXpEarned]);

  const handleLoadExample = useCallback(() => {
    if (!currentWord) return;
    setSentences([
      `We focus on ${currentWord.word} daily.`,
      `Our engineering and analytics team relies on ${currentWord.word} during critical quarterly sprints.`,
      `Even during unexpected global market shifts, our organization successfully applied ${currentWord.word} to achieve sustainable long-term performance.`,
    ]);
  }, [currentWord]);

  if (!currentWord) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <p className="text-slate-400 text-sm">Kərpic cümlələr qurmaq üçün əvvəlcə lüğətə söz əlavə edin.</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      {/* Header & Word Selector */}
      <div className="bg-slate-800/80 rounded-2xl p-6 border border-slate-700/80 shadow-xl mb-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30">
                Kərpic Cümlə Laboratoriyası
              </span>
              <span className="text-xs text-slate-400">Pilləli kərpic və söz birləşmələri</span>
            </div>
            <h2 className="text-2xl font-bold text-white flex items-center gap-2">
              <span>Hədəf Söz:</span>
              <span className="text-amber-400 font-mono text-3xl font-extrabold">{currentWord?.word}</span>
              <button
                onClick={() => speakText(currentWord?.word || '')}
                className="text-slate-400 hover:text-amber-400 p-1 transition-colors"
                title="Sözü səsləndir"
              >
                <Volume2 className="w-5 h-5" />
              </button>
            </h2>
            <p className="text-sm text-slate-300 mt-1">
              Azərbaycanca: <strong className="text-white">{currentWord?.az}</strong>
              <span className="ml-3 text-xs font-mono text-slate-400">
                (Kök: <code className="text-amber-400 px-1 py-0.5 bg-slate-900 rounded">{stem}</code>)
              </span>
            </p>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={currentWord?.id}
              onChange={handleSelectChange}
              className="bg-slate-900 border border-slate-700 text-slate-200 text-sm rounded-xl px-3 py-2 focus:outline-none focus:border-amber-500 font-medium"
            >
              {wordSelectOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>

            <button
              onClick={handleLoadExample}
              className="px-3 py-2 rounded-xl bg-slate-700/60 hover:bg-slate-700 text-slate-300 text-xs font-semibold whitespace-nowrap transition-colors"
              title="Nümunə kərpicləri doldur"
            >
              Nümunə
            </button>
          </div>
        </div>

        {/* Collocations & Word Bank Chips */}
        <div className="mt-4 pt-4 border-t border-slate-700/60 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-amber-400">
            <Lightbulb className="w-4 h-4" />
            <span>Tez-tez İşlənən Söz Birləşmələri (Collocations — klikləyib kərpicə daxil edin):</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {collocations.map((col, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => insertPhrase(col)}
                className="px-2.5 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-xs font-medium transition-all active:scale-95 flex items-center gap-1"
                title={`Kərpic ${activeBrickIdx + 1}-ə əlavə et`}
              >
                <PlusCircle className="w-3 h-3 text-amber-400" />
                <span>{col}</span>
              </button>
            ))}
          </div>

          {/* Sentence Starters */}
          <div className="pt-2 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-slate-400 font-semibold mr-1">Cümlə başlanğıcları:</span>
            {SENTENCE_STARTERS.slice(0, 4).map((start, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => insertPhrase(start)}
                className="px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-700 text-slate-300 text-[11px] border border-slate-800 transition-colors"
              >
                {start}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 3 Interactive Sentence Bricks */}
      <div className="space-y-4">
        {[0, 1, 2].map((idx) => {
          const count = getWordCount(sentences[idx]);
          const prevCount = idx > 0 ? getWordCount(sentences[idx - 1]) : 0;
          const containsStem = sentences[idx].toLowerCase().includes(stem);
          const isLonger = idx === 0 ? count > 0 : count > prevCount;
          const isActive = activeBrickIdx === idx;

          return (
            <div 
              key={idx}
              onClick={() => setActiveBrickIdx(idx)}
              className={`rounded-2xl p-5 border transition-all duration-200 cursor-pointer ${
                isActive ? 'ring-2 ring-amber-500/50' : ''
              } ${
                sentences[idx].trim().length > 0 && containsStem && isLonger
                  ? 'bg-slate-800/90 border-emerald-500/40 shadow-lg shadow-emerald-950/20'
                  : 'bg-slate-800/60 border-slate-700/70 hover:border-slate-600'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-amber-500 text-slate-950 font-extrabold text-xs flex items-center justify-center">
                    {idx + 1}
                  </span>
                  <span className="font-semibold text-sm text-white">
                    {idx === 0 ? 'Kərpic 1: Qısa Təməl Cümlə' : idx === 1 ? 'Kərpic 2: Genişləndirilmiş Cümlə' : 'Kərpic 3: Mürəkkəb / Real Vəziyyət'}
                  </span>
                  {isActive && (
                    <span className="text-[10px] px-1.5 py-0.5 bg-amber-500/20 text-amber-400 rounded font-mono">
                      Aktiv Kərpic
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-3 text-xs">
                  <span className={`flex items-center gap-1 font-mono ${containsStem ? 'text-emerald-400 font-bold' : 'text-slate-500'}`}>
                    {containsStem ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
                    "{stem}" {containsStem ? '✓' : 'yoxdur'}
                  </span>

                  <span className={`px-2 py-0.5 rounded font-mono font-bold ${
                    isLonger ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-900 text-slate-400'
                  }`}>
                    {count} söz {idx > 0 && `(Əvvəlki: ${prevCount})`}
                  </span>
                </div>
              </div>

              <textarea
                value={sentences[idx]}
                onFocus={() => setActiveBrickIdx(idx)}
                onChange={(e) => handleSentenceChange(idx, e.target.value)}
                placeholder={
                  idx === 0
                    ? `Nümunə: A ${currentWord?.word} company survives hard times.`
                    : idx === 1
                    ? `Nümunə: Our executive team is remarkably ${currentWord?.word} when dealing with intense budget pressure.`
                    : `Nümunə: Throughout the unpredictable annual economic downturn, the organization proved resilient by adopting modern automated processes.`
                }
                rows={2}
                className="w-full bg-slate-900/90 border border-slate-700/80 rounded-xl px-4 py-3 text-slate-100 placeholder-slate-600 text-sm focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition-colors"
              />
            </div>
          );
        })}
      </div>

      {/* Validation Messages */}
      {validation.messages.length > 0 && (
        <div className="mt-4 p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs space-y-1">
          <div className="font-bold flex items-center gap-1.5 mb-1 text-rose-400">
            <AlertCircle className="w-4 h-4" />
            <span>Kərpic Qaydası Tələbləri:</span>
          </div>
          {validation.messages.map((msg, i) => (
            <p key={i}>• {msg}</p>
          ))}
        </div>
      )}

      {/* Action Buttons */}
      <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
        <button
          onClick={() => {
            setSentences(['', '', '']);
            setAiFeedback(null);
          }}
          className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-white px-3 py-2 rounded-lg hover:bg-slate-800 transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Təmizlə</span>
        </button>

        <button
          onClick={handleCheckAndSubmit}
          disabled={!validation.valid || isAnalyzing}
          className={`w-full sm:w-auto flex items-center justify-center gap-2 px-8 py-3.5 rounded-xl font-bold text-sm transition-all duration-200 shadow-xl ${
            validation.valid && !isAnalyzing
              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 active:scale-95 shadow-amber-500/20'
              : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
          }`}
        >
          {isAnalyzing ? (
            <>
              <Sparkles className="w-4 h-4 animate-spin text-slate-950" />
              <span>AI Təhlil Edir...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4 text-slate-950 fill-current" />
              <span>Kərpicləri Yoxla & AI Təhlili Al (+35 XP)</span>
            </>
          )}
        </button>
      </div>

      {aiError && (
        <div className="mt-4 p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
          {aiError}
        </div>
      )}

      {/* AI Teacher Feedback Report */}
      {aiFeedback && (
        <div className="mt-8 rounded-2xl bg-gradient-to-b from-slate-800/90 to-slate-900 border border-amber-500/40 p-6 shadow-2xl space-y-6 animate-fade-in">
          <div className="flex items-center justify-between border-b border-slate-700/60 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center border border-amber-500/30">
                <Bot className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-bold text-white text-base">AI İngilis Dili Təlimçisinin Rəyi</h3>
                <p className="text-xs text-slate-400">Qrammatika, kontekst və zənginləşdirmə analizi</p>
              </div>
            </div>

            {aiFeedback.overallScore && (
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-bold text-sm">
                <Award className="w-4 h-4" />
                <span>Xal: {aiFeedback.overallScore} / 100</span>
              </div>
            )}
          </div>

          {aiFeedback.summary && (
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-200 text-sm leading-relaxed">
              {aiFeedback.summary}
            </div>
          )}

          {aiFeedback.bricks && Array.isArray(aiFeedback.bricks) && (
            <div className="space-y-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Hər Kərpic üçün Təkmilləşdirmə Təklifləri
              </h4>
              {aiFeedback.bricks.map((b: any, i: number) => (
                <div key={i} className="bg-slate-900/80 rounded-xl p-4 border border-slate-700/60 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-amber-400">Kərpic {b.brick || i + 1}</span>
                    <button
                      onClick={() => speakText(b.improved || b.original)}
                      className="text-slate-400 hover:text-amber-400 flex items-center gap-1"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Dinlə</span>
                    </button>
                  </div>

                  <div className="text-sm">
                    <p className="text-slate-400 text-xs">Sizin yazdığınız:</p>
                    <p className="text-slate-300 italic mb-2">"{b.original}"</p>

                    <p className="text-slate-400 text-xs">Təkmilləşdirilmiş Native versiya:</p>
                    <p className="text-emerald-300 font-semibold text-base">"{b.improved}"</p>
                    {b.translation && (
                      <p className="text-slate-400 text-xs mt-0.5">Tərcümə: {b.translation}</p>
                    )}
                  </div>

                  {b.note && (
                    <div className="text-xs text-amber-300/90 pt-1 border-t border-slate-800">
                      💡 <strong>Məsləhət:</strong> {b.note}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
