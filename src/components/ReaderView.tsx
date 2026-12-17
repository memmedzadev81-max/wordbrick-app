import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  BookOpen,
  Volume2,
  Play,
  Square,
  Plus,
  Check,
  Eye,
  EyeOff,
  Sparkles,
  Loader2,
  Languages,
} from 'lucide-react';
import { WordItem } from '../types';
import { BILINGUAL_ARTICLES, BilingualArticle, GlossaryEntry } from '../data/articles';
import { speakText, playSound } from '../utils/audio';
import { getTodayDateString } from '../utils/leitner';
import { addXP } from '../utils/gamification';
import { recordStudyActivity } from '../utils/activityTracker';

interface ReaderViewProps {
  words: WordItem[];
  maxWordId: number;
  onAddWord: (word: WordItem) => void;
  soundEnabled: boolean;
  onXpEarned?: (amount: number) => void;
}

interface WordLookupResult {
  word: string;
  az: string;
  phonetic?: string;
  partOfSpeech?: WordItem['partOfSpeech'];
  category?: string;
  example: string;
  example_az: string;
  alreadyInDeck: boolean;
  fromAi?: boolean;
}

export const ReaderView: React.FC<ReaderViewProps> = ({
  words,
  maxWordId,
  onAddWord,
  soundEnabled,
  onXpEarned,
}) => {
  const [levelFilter, setLevelFilter] = useState<string>('Hamısı');
  const [selectedArticleId, setSelectedArticleId] = useState<string>(BILINGUAL_ARTICLES[0].id);
  const [showAllTranslations, setShowAllTranslations] = useState<boolean>(true);
  const [revealedSentenceIdx, setRevealedSentenceIdx] = useState<number | null>(null);
  const [activeSentenceIdx, setActiveSentenceIdx] = useState<number | null>(null);
  const [isPlayingArticle, setIsPlayingArticle] = useState<boolean>(false);
  const [slowSpeech, setSlowSpeech] = useState<boolean>(false);
  const [selectedLookup, setSelectedLookup] = useState<WordLookupResult | null>(null);
  const [isEnrichingLookup, setIsEnrichingLookup] = useState<boolean>(false);
  const [readDoneArticles, setReadDoneArticles] = useState<Record<string, boolean>>({});

  const playbackAbortRef = useRef<boolean>(false);
  const nextIdRef = useRef<number>(maxWordId);
  nextIdRef.current = Math.max(nextIdRef.current, maxWordId);

  useEffect(() => {
    return () => {
      playbackAbortRef.current = true;
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const filteredArticles = useMemo(() => {
    if (levelFilter === 'Hamısı') return BILINGUAL_ARTICLES;
    return BILINGUAL_ARTICLES.filter((a) => a.level === levelFilter);
  }, [levelFilter]);

  const activeArticle: BilingualArticle = useMemo(() => {
    return (
      filteredArticles.find((a) => a.id === selectedArticleId) ||
      filteredArticles[0] ||
      BILINGUAL_ARTICLES[0]
    );
  }, [filteredArticles, selectedArticleId]);

  const wordsByLower = useMemo(() => {
    const map = new Map<string, WordItem>();
    for (const w of words) {
      map.set(w.word.trim().toLowerCase(), w);
    }
    return map;
  }, [words]);

  const glossaryByLower = useMemo(() => {
    const map = new Map<string, GlossaryEntry>();
    for (const g of activeArticle.glossary) {
      map.set(g.word.trim().toLowerCase(), g);
    }
    return map;
  }, [activeArticle]);

  const stopPlayback = useCallback(() => {
    playbackAbortRef.current = true;
    setIsPlayingArticle(false);
    setActiveSentenceIdx(null);
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const handlePlaySentence = useCallback(
    async (idx: number) => {
      stopPlayback();
      const sentence = activeArticle.sentences[idx];
      if (!sentence) return;
      setActiveSentenceIdx(idx);
      await speakText(sentence.en, slowSpeech);
      setActiveSentenceIdx((cur) => (cur === idx ? null : cur));
    },
    [activeArticle, slowSpeech, stopPlayback]
  );

  const handlePlayFullArticle = useCallback(async () => {
    if (isPlayingArticle) {
      stopPlayback();
      return;
    }
    playbackAbortRef.current = false;
    setIsPlayingArticle(true);

    for (let i = 0; i < activeArticle.sentences.length; i++) {
      if (playbackAbortRef.current) break;
      setActiveSentenceIdx(i);
      await speakText(activeArticle.sentences[i].en, slowSpeech);
      if (playbackAbortRef.current) break;
      await new Promise((r) => setTimeout(r, 350));
    }

    if (!playbackAbortRef.current && !readDoneArticles[activeArticle.id]) {
      setReadDoneArticles((prev) => ({ ...prev, [activeArticle.id]: true }));
      addXP(20);
      recordStudyActivity({ wordsStudied: 2, xpEarned: 20 });
      onXpEarned?.(20);
      if (soundEnabled) playSound('correct');
    }

    setIsPlayingArticle(false);
    setActiveSentenceIdx(null);
  }, [
    isPlayingArticle,
    stopPlayback,
    activeArticle,
    slowSpeech,
    readDoneArticles,
    onXpEarned,
    soundEnabled,
  ]);

  const handleTokenClick = useCallback(
    (rawToken: string, sentenceEn: string, sentenceAz: string) => {
      const cleaned = rawToken.replace(/^[^a-zA-Z'-]+|[^a-zA-Z'-]+$/g, '').trim();
      if (!cleaned || cleaned.length < 2) return;

      speakText(cleaned, slowSpeech);
      const lower = cleaned.toLowerCase();

      const inDeck = wordsByLower.get(lower);
      if (inDeck) {
        setSelectedLookup({
          word: inDeck.word,
          az: inDeck.az,
          phonetic: inDeck.phonetic,
          partOfSpeech: inDeck.partOfSpeech,
          category: inDeck.category,
          example: sentenceEn,
          example_az: sentenceAz,
          alreadyInDeck: true,
        });
        return;
      }

      const inGlossary = glossaryByLower.get(lower);
      if (inGlossary) {
        setSelectedLookup({
          word: inGlossary.word,
          az: inGlossary.az,
          phonetic: inGlossary.phonetic,
          partOfSpeech: inGlossary.partOfSpeech,
          category: inGlossary.category,
          example: sentenceEn,
          example_az: sentenceAz,
          alreadyInDeck: false,
        });
        return;
      }

      setSelectedLookup({
        word: cleaned,
        az: 'Mənanı AI ilə öyrənmək üçün aşağıdakı düyməyə toxunun.',
        phonetic: `/${lower}/`,
        partOfSpeech: 'noun',
        category: activeArticle.category,
        example: sentenceEn,
        example_az: sentenceAz,
        alreadyInDeck: false,
      });
    },
    [slowSpeech, wordsByLower, glossaryByLower, activeArticle.category]
  );

  const handleEnrichSelectedLookup = useCallback(async () => {
    if (!selectedLookup) return;
    setIsEnrichingLookup(true);
    try {
      const res = await fetch('/api/gemini/enrich-word', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          word: selectedLookup.word,
          customContext: selectedLookup.example,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const wd = data.wordData;
        if (wd?.az) {
          setSelectedLookup((prev) =>
            prev
              ? {
                  ...prev,
                  az: wd.az,
                  phonetic: wd.phonetic || prev.phonetic,
                  partOfSpeech: wd.partOfSpeech || prev.partOfSpeech,
                  fromAi: true,
                }
              : null
          );
        }
      }
    } catch {
      // keep existing fallback message cleanly
    } finally {
      setIsEnrichingLookup(false);
    }
  }, [selectedLookup]);

  const handleAddLookupToDeck = useCallback(() => {
    if (!selectedLookup || selectedLookup.alreadyInDeck) return;
    nextIdRef.current += 1;
    const newItem: WordItem = {
      id: nextIdRef.current,
      word: selectedLookup.word,
      az: selectedLookup.az.includes('AI ilə öyrənmək')
        ? `${selectedLookup.word} (mətn sözü)`
        : selectedLookup.az,
      phonetic: selectedLookup.phonetic,
      partOfSpeech: selectedLookup.partOfSpeech || 'noun',
      example: selectedLookup.example,
      example_az: selectedLookup.example_az,
      level: activeArticle.level,
      category: selectedLookup.category || activeArticle.category,
      tags: [activeArticle.category],
      box: 1,
      next_review: getTodayDateString(),
      correct: 0,
      wrong: 0,
    };
    onAddWord(newItem);
    setSelectedLookup((prev) => (prev ? { ...prev, alreadyInDeck: true } : null));
    if (soundEnabled) playSound('correct');
    addXP(10);
    onXpEarned?.(10);
  }, [selectedLookup, activeArticle, onAddWord, soundEnabled, onXpEarned]);

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white flex items-center gap-2.5">
            <BookOpen className="w-7 h-7 text-amber-400" />
            <span>İnteraktiv Oxu & Dinləmə Klubu</span>
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Məqalədə istənilən sözə klikləyərək tələffüzünü dinləyin, mənasını görün və 1 kliklə lüğətinizə əlavə edin.
          </p>
        </div>

        {/* CEFR Filter */}
        <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-xl self-start">
          {['Hamısı', 'A2', 'B1', 'B2', 'C1'].map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => {
                stopPlayback();
                setLevelFilter(lvl);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                levelFilter === lvl
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split Layout: Article Library + Interactive Reader Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Article List */}
        <div className="lg:col-span-4 space-y-3">
          {filteredArticles.map((art) => {
            const isSelected = art.id === activeArticle.id;
            const isDone = !!readDoneArticles[art.id];
            return (
              <button
                key={art.id}
                type="button"
                onClick={() => {
                  stopPlayback();
                  setSelectedArticleId(art.id);
                  setSelectedLookup(null);
                }}
                className={`w-full text-left p-4 rounded-2xl border transition-all ${
                  isSelected
                    ? 'bg-slate-800/90 border-amber-500/60 shadow-lg'
                    : 'bg-slate-900 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
                  <span>
                    {art.level} · {art.category} · {art.readMinutes} dəq
                  </span>
                  {isDone && (
                    <span className="text-emerald-400 font-semibold flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" />
                      <span>Oxundu</span>
                    </span>
                  )}
                </div>
                <h3 className="text-sm font-bold text-white leading-snug">{art.title}</h3>
                <p className="text-xs text-slate-400 mt-1 line-clamp-2">{art.titleAz}</p>
              </button>
            );
          })}
        </div>

        {/* Right: Active Bilingual Reader */}
        <div className="lg:col-span-8 space-y-5">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5">
            {/* Article Title & Playback Controls */}
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-800">
              <div>
                <div className="text-xs text-amber-400 font-semibold mb-1">
                  CEFR {activeArticle.level} · {activeArticle.category} · {activeArticle.sentences.length} cümlə
                </div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-white leading-tight">
                  {activeArticle.title}
                </h2>
                <p className="text-xs text-slate-400 mt-1">{activeArticle.summaryAz}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handlePlayFullArticle}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold transition-colors whitespace-nowrap ${
                    isPlayingArticle
                      ? 'bg-rose-500 hover:bg-rose-400 text-white'
                      : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                  }`}
                >
                  {isPlayingArticle ? (
                    <>
                      <Square className="w-3.5 h-3.5 fill-current" />
                      <span>Dayandır</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Hamısını Dinlə</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setSlowSpeech((s) => !s)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors whitespace-nowrap ${
                    slowSpeech
                      ? 'bg-indigo-500/20 border-indigo-500/40 text-indigo-300'
                      : 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white'
                  }`}
                >
                  {slowSpeech ? '0.7x Yavaş' : '1.0x Normal'}
                </button>

                <button
                  type="button"
                  onClick={() => setShowAllTranslations((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-slate-800 border border-slate-700 text-slate-300 hover:text-white whitespace-nowrap"
                >
                  {showAllTranslations ? (
                    <>
                      <EyeOff className="w-3.5 h-3.5" />
                      <span>Tərcüməni Gizlət</span>
                    </>
                  ) : (
                    <>
                      <Eye className="w-3.5 h-3.5" />
                      <span>Tərcüməni Göstər</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Sentences Stream */}
            <div className="space-y-4">
              {activeArticle.sentences.map((sent, idx) => {
                const isActive = activeSentenceIdx === idx;
                const tokens = sent.en.split(/(\s+)/);
                const showTrans = showAllTranslations || revealedSentenceIdx === idx;

                return (
                  <div
                    key={idx}
                    className={`p-4 rounded-xl border transition-colors ${
                      isActive
                        ? 'bg-amber-500/10 border-amber-500/50'
                        : 'bg-slate-950/60 border-slate-800/80'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-base sm:text-lg text-slate-100 leading-relaxed flex-1">
                        {tokens.map((tok, tIdx) => {
                          if (/^\s+$/.test(tok)) return <span key={tIdx}>{tok}</span>;
                          const cleanLower = tok
                            .replace(/^[^a-zA-Z'-]+|[^a-zA-Z'-]+$/g, '')
                            .toLowerCase();
                          const isGlossary = glossaryByLower.has(cleanLower);
                          const isInDeck = wordsByLower.has(cleanLower);
                          return (
                            <button
                              key={tIdx}
                              type="button"
                              onClick={() => handleTokenClick(tok, sent.en, sent.az)}
                              className={`inline rounded px-0.5 transition-colors text-left ${
                                isInDeck
                                  ? 'text-emerald-300 underline decoration-emerald-500/40 underline-offset-4 hover:bg-emerald-500/20'
                                  : isGlossary
                                  ? 'text-amber-300 underline decoration-amber-500/50 underline-offset-4 hover:bg-amber-500/20'
                                  : 'hover:bg-slate-800 hover:text-white'
                              }`}
                            >
                              {tok}
                            </button>
                          );
                        })}
                      </p>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handlePlaySentence(idx)}
                          title="Cümləni səsləndir"
                          className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-400"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                        {!showAllTranslations && (
                          <button
                            type="button"
                            onClick={() =>
                              setRevealedSentenceIdx((prev) => (prev === idx ? null : idx))
                            }
                            title="Tərcüməyə bax"
                            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                          >
                            <Languages className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {showTrans && (
                      <p className="text-xs sm:text-sm text-slate-400 mt-2.5 pt-2 border-t border-slate-800/70">
                        {sent.az}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Interactive Clicked Word Inspector */}
            {selectedLookup && (
              <div className="p-4 rounded-xl bg-slate-950 border border-amber-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5">
                    <span className="text-lg font-extrabold text-amber-400">
                      {selectedLookup.word}
                    </span>
                    {selectedLookup.phonetic && (
                      <span className="text-xs font-mono text-slate-400">
                        {selectedLookup.phonetic}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => speakText(selectedLookup.word, slowSpeech)}
                      className="p-1 rounded-md bg-slate-800 text-amber-400 hover:bg-slate-700"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-sm text-slate-200">{selectedLookup.az}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {selectedLookup.az.includes('AI ilə öyrənmək') && (
                    <button
                      type="button"
                      onClick={handleEnrichSelectedLookup}
                      disabled={isEnrichingLookup}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-bold disabled:opacity-60"
                    >
                      {isEnrichingLookup ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" />
                      )}
                      <span>AI Məna Tap</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleAddLookupToDeck}
                    disabled={selectedLookup.alreadyInDeck}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                      selectedLookup.alreadyInDeck
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 cursor-default'
                        : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                    }`}
                  >
                    {selectedLookup.alreadyInDeck ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Lüğətdə Var</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" />
                        <span>Qutu 1-ə Əlavə Et</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            {/* Key Glossary Strip */}
            <div className="pt-2 border-t border-slate-800">
              <h4 className="text-xs font-bold text-slate-400 mb-3">
                Məqalənin Əsas Sözləri ({activeArticle.glossary.length})
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {activeArticle.glossary.map((g) => {
                  const exists = wordsByLower.has(g.word.toLowerCase());
                  return (
                    <div
                      key={g.word}
                      className="flex items-center justify-between p-3 rounded-xl bg-slate-950/80 border border-slate-800 gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-white">{g.word}</span>
                          <span className="text-[11px] font-mono text-slate-500">
                            {g.phonetic}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 truncate">{g.az}</p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => speakText(g.word, slowSpeech)}
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-400"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={exists}
                          onClick={() => {
                            nextIdRef.current += 1;
                            onAddWord({
                              id: nextIdRef.current,
                              word: g.word,
                              az: g.az,
                              phonetic: g.phonetic,
                              partOfSpeech: g.partOfSpeech,
                              example:
                                activeArticle.sentences.find((s) =>
                                  s.en.toLowerCase().includes(g.word.toLowerCase())
                                )?.en || g.word,
                              example_az:
                                activeArticle.sentences.find((s) =>
                                  s.en.toLowerCase().includes(g.word.toLowerCase())
                                )?.az || g.az,
                              level: activeArticle.level,
                              category: g.category,
                              tags: [activeArticle.category],
                              box: 1,
                              next_review: getTodayDateString(),
                              correct: 0,
                              wrong: 0,
                            });
                            if (soundEnabled) playSound('correct');
                            addXP(10);
                            onXpEarned?.(10);
                          }}
                          className={`p-1.5 rounded-lg text-xs font-bold ${
                            exists
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                          }`}
                          title={exists ? 'Lüğətdə var' : 'Qutu 1-ə əlavə et'}
                        >
                          {exists ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
