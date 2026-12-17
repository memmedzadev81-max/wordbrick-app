import React, { useState, useMemo, useCallback, useEffect } from 'react';
import {
  BookOpen,
  Sparkles,
  Volume2,
  Turtle,
  Eye,
  EyeOff,
  CheckCircle2,
  XCircle,
  Shuffle,
  HelpCircle,
  Flame,
  Plus,
  ChevronLeft,
  ChevronRight,
  Search,
  Layers,
  Lightbulb,
  RotateCcw,
  Trophy,
  Send,
  Zap,
  Check,
  AlertTriangle,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { WordItem, WordExample } from '../types';
import {
  getRichExamplesForWord,
  getCollocationsList,
  getMnemonicHint,
  splitSentenceWithHighlight,
  maskWordInSentence,
  tokenizeSentenceForScramble,
} from '../utils/sentenceExamples';
import { updateCard, getTodayDateString, makeOptions } from '../utils/leitner';
import { speakText, playSound } from '../utils/audio';
import { addXP } from '../utils/gamification';

interface SentenceMasteryViewProps {
  words: WordItem[];
  selectedWord?: WordItem;
  onSelectWord: (word: WordItem) => void;
  onUpdateWord: (word: WordItem) => void;
  soundEnabled: boolean;
  onXpEarned?: (amount: number) => void;
}

type MasteryTab = 'explorer' | 'cloze' | 'scramble' | 'mastery_loop';
type VisibilityMode = 'both' | 'hide_az' | 'hide_en';

interface ScrambleTile {
  id: string;
  text: string;
}

export const SentenceMasteryView: React.FC<SentenceMasteryViewProps> = React.memo(({
  words,
  selectedWord,
  onSelectWord,
  onUpdateWord,
  soundEnabled,
  onXpEarned,
}) => {
  const [activeTab, setActiveTab] = useState<MasteryTab>('explorer');
  const [searchTerm, setSearchTerm] = useState('');
  const [deckFilter, setDeckFilter] = useState<'all' | 'due' | 'hard'>('all');
  const [visibilityMode, setVisibilityMode] = useState<VisibilityMode>('both');
  const [revealedIndices, setRevealedIndices] = useState<Record<number, boolean>>({});
  const [accent, setAccent] = useState<'US' | 'UK'>('US');

  // Toast notification
  const [notice, setNotice] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);
  const showNotice = useCallback((text: string, type: 'success' | 'error' | 'info' = 'success') => {
    setNotice({ text, type });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 3400);
  }, []);

  // Filtered word list for selector
  const todayStr = useMemo(() => getTodayDateString(), []);
  const filteredWords = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = words.filter((w) => {
      if (deckFilter === 'due' && w.next_review > todayStr) return false;
      if (deckFilter === 'hard' && w.box > 1 && (w.wrong || 0) === 0) return false;
      if (!q) return true;
      return w.word.toLowerCase().includes(q) || w.az.toLowerCase().includes(q);
    });
    return list.length > 0 ? list : words;
  }, [words, searchTerm, deckFilter, todayStr]);

  const activeWord = useMemo(() => {
    if (selectedWord) {
      const match = filteredWords.find((w) => w.id === selectedWord.id);
      if (match) return match;
      const globalMatch = words.find((w) => w.id === selectedWord.id);
      if (globalMatch) return globalMatch;
    }
    return filteredWords[0] || words[0];
  }, [selectedWord, filteredWords, words]);

  const activeWordIndex = useMemo(() => {
    if (!activeWord) return 0;
    const idx = filteredWords.findIndex((w) => w.id === activeWord.id);
    return idx >= 0 ? idx : 0;
  }, [filteredWords, activeWord]);

  const richExamples = useMemo(
    () => (activeWord ? getRichExamplesForWord(activeWord) : []),
    [activeWord]
  );

  const collocations = useMemo(
    () => (activeWord ? getCollocationsList(activeWord) : []),
    [activeWord]
  );

  const mnemonicHint = useMemo(
    () => (activeWord ? getMnemonicHint(activeWord) : ''),
    [activeWord]
  );

  // Reset revealed sentences when switching word
  useEffect(() => {
    setRevealedIndices({});
  }, [activeWord?.id, visibilityMode]);

  const handleStepWord = useCallback(
    (delta: number) => {
      if (filteredWords.length === 0) return;
      const nextIdx = (activeWordIndex + delta + filteredWords.length) % filteredWords.length;
      onSelectWord(filteredWords[nextIdx]);
      if (soundEnabled) playSound('click');
    },
    [filteredWords, activeWordIndex, onSelectWord, soundEnabled]
  );

  // --- TAB 1: Explorer AI Enrichment & Custom User Sentence ---
  const [isEnrichingAi, setIsEnrichingAi] = useState(false);
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customEn, setCustomEn] = useState('');
  const [customAz, setCustomAz] = useState('');
  const [customContext, setCustomContext] = useState('Öz Cümləm');
  const [isCheckingCustom, setIsCheckingCustom] = useState(false);

  const handleAiEnrichActiveWord = useCallback(async () => {
    if (!activeWord || isEnrichingAi) return;
    setIsEnrichingAi(true);
    try {
      const res = await fetch('/api/gemini/enrich-word', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          word: activeWord.word,
          az: activeWord.az,
          customContext: activeWord.category || 'Gündəlik və Peşəkar İş',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.wordData) {
        showNotice(data.error || 'AI nümunələri yaradıla bilmədi.', 'error');
        return;
      }

      const wd = data.wordData;
      const incomingExamples: WordExample[] = Array.isArray(wd.examples)
        ? wd.examples
            .filter((ex: any) => ex && ex.en && ex.az)
            .map((ex: any) => ({
              en: String(ex.en).trim(),
              az: String(ex.az).trim(),
              context: ex.context ? String(ex.context).trim() : 'AI Konteksti',
              source: 'ai' as const,
            }))
        : [];

      const existingCustom = Array.isArray(activeWord.examples) ? activeWord.examples : [];
      const seen = new Set(existingCustom.map((e) => e.en.toLowerCase()));
      const mergedExamples = [...existingCustom];
      let addedCount = 0;
      for (const item of incomingExamples) {
        const k = item.en.toLowerCase();
        if (!seen.has(k) && k !== activeWord.example.toLowerCase()) {
          seen.add(k);
          mergedExamples.push(item);
          addedCount++;
        }
      }

      const mergedCollocations = Array.from(
        new Set([
          ...(activeWord.collocations || []),
          ...(Array.isArray(wd.collocations) ? wd.collocations.map(String) : []),
        ])
      ).slice(0, 10);

      const mergedSynonyms = Array.from(
        new Set([
          ...(activeWord.synonyms || []),
          ...(Array.isArray(wd.synonyms) ? wd.synonyms.map(String) : []),
        ])
      ).slice(0, 8);

      const updatedWord: WordItem = {
        ...activeWord,
        phonetic: activeWord.phonetic || wd.phonetic || '',
        mnemonic: wd.mnemonic || activeWord.mnemonic,
        collocations: mergedCollocations,
        synonyms: mergedSynonyms,
        examples: mergedExamples,
      };

      onUpdateWord(updatedWord);
      addXP(15);
      if (onXpEarned) onXpEarned(15);
      if (soundEnabled) playSound('fanfare');
      showNotice(`«${activeWord.word}» üçün ${addedCount} yeni AI cümləsi və yaddaş kodu yadda saxlanıldı!`);
    } catch (err) {
      console.error(err);
      showNotice('Serverlə əlaqə zamanı xəta baş verdi.', 'error');
    } finally {
      setIsEnrichingAi(false);
    }
  }, [activeWord, isEnrichingAi, onUpdateWord, onXpEarned, soundEnabled, showNotice]);

  const handleSaveCustomSentence = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (!activeWord || !customEn.trim()) return;
      const newEntry: WordExample = {
        en: customEn.trim(),
        az: customAz.trim() || `${activeWord.az} ilə şəxsi nümunə`,
        context: customContext.trim() || 'Öz Cümləm',
        source: 'user',
      };
      const updatedWord: WordItem = {
        ...activeWord,
        examples: [newEntry, ...(activeWord.examples || [])],
      };
      onUpdateWord(updatedWord);
      setCustomEn('');
      setCustomAz('');
      setShowCustomForm(false);
      addXP(10);
      if (onXpEarned) onXpEarned(10);
      if (soundEnabled) playSound('correct');
      showNotice('Şəxsi nümunə cümləniz bu sözün bazasına əlavə olundu!');
    },
    [activeWord, customEn, customAz, customContext, onUpdateWord, onXpEarned, soundEnabled, showNotice]
  );

  const handleAiImproveCustomSentence = useCallback(async () => {
    if (!activeWord || !customEn.trim() || isCheckingCustom) return;
    setIsCheckingCustom(true);
    try {
      const res = await fetch('/api/gemini/evaluate-sentence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          word: activeWord.word,
          wordAz: activeWord.az,
          userSentence: customEn.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        if (data.improved) setCustomEn(data.improved);
        if (data.translationAz) setCustomAz(data.translationAz);
        showNotice(data.feedbackAz || 'Cümlə AI tərəfindən təkmilləşdirildi və tərcümə olundu!', 'info');
      } else {
        showNotice(data.error || 'Cümlə yoxlanıla bilmədi.', 'error');
      }
    } catch {
      showNotice('AI yoxlaması zamanı xəta baş verdi.', 'error');
    } finally {
      setIsCheckingCustom(false);
    }
  }, [activeWord, customEn, isCheckingCustom, showNotice]);

  // --- TAB 2: Cloze Context Game (Boşluğu Doldur Oyunu) ---
  const [clozeScope, setClozeScope] = useState<'deck' | 'focus_word'>('deck');
  const [clozeInputMode, setClozeInputMode] = useState<'choices' | 'typing'>('choices');
  const [clozeRound, setClozeRound] = useState(0);
  const [clozeCombo, setClozeCombo] = useState(0);
  const [clozeScore, setClozeScore] = useState(0);
  const [clozeTypedAnswer, setClozeTypedAnswer] = useState('');
  const [clozeFeedback, setClozeFeedback] = useState<{ correct: boolean; answer: string; fullSentence: string } | null>(null);

  const clozeChallenge = useMemo(() => {
    if (words.length === 0) return null;
    let targetWordObj: WordItem;
    let chosenExample: WordExample;

    if (clozeScope === 'focus_word' && activeWord) {
      targetWordObj = activeWord;
      const exList = getRichExamplesForWord(activeWord);
      chosenExample = exList[clozeRound % exList.length];
    } else {
      const pool = filteredWords.length > 0 ? filteredWords : words;
      targetWordObj = pool[clozeRound % pool.length];
      const exList = getRichExamplesForWord(targetWordObj);
      const exIdx = Math.floor(clozeRound / Math.max(1, pool.length)) % exList.length;
      chosenExample = exList[exIdx];
    }

    const { masked, matchedToken } = maskWordInSentence(chosenExample.en, targetWordObj.word);

    // Build 4 English word choices
    const wrongWords = words
      .map((w) => w.word)
      .filter((wStr) => wStr.toLowerCase() !== targetWordObj.word.toLowerCase());
    const uniqueWrongs = Array.from(new Set(wrongWords));
    // Deterministic-ish shuffle seeded by clozeRound + word id
    const rotated = uniqueWrongs
      .map((item, i) => ({ item, sortKey: ((i + 1) * 31 + clozeRound * 17 + targetWordObj.id) % 97 }))
      .sort((a, b) => a.sortKey - b.sortKey)
      .slice(0, 3)
      .map((x) => x.item);

    const rawChoices = [...rotated, targetWordObj.word];
    const choices = rawChoices
      .map((item, i) => ({ item, sortKey: ((i + 3) * 23 + clozeRound * 13 + targetWordObj.id) % 89 }))
      .sort((a, b) => a.sortKey - b.sortKey)
      .map((x) => x.item);

    return {
      wordObj: targetWordObj,
      example: chosenExample,
      maskedSentence: masked,
      matchedToken,
      choices,
    };
  }, [words, filteredWords, activeWord, clozeScope, clozeRound]);

  const handleClozeAnswer = useCallback(
    (submittedWord: string) => {
      if (!clozeChallenge || clozeFeedback) return;
      const cleanSub = submittedWord.trim().toLowerCase().replace(/[^a-z\s-]/g, '');
      const cleanExpected = clozeChallenge.wordObj.word.trim().toLowerCase();
      const cleanMatched = clozeChallenge.matchedToken.trim().toLowerCase().replace(/[^a-z\s-]/g, '');

      const isCorrect = cleanSub === cleanExpected || cleanSub === cleanMatched;

      setClozeFeedback({
        correct: isCorrect,
        answer: clozeChallenge.wordObj.word,
        fullSentence: clozeChallenge.example.en,
      });

      const updated = updateCard(clozeChallenge.wordObj, isCorrect);
      onUpdateWord(updated);

      if (isCorrect) {
        const nextCombo = clozeCombo + 1;
        const gained = 10 + Math.min(nextCombo, 5) * 2;
        setClozeCombo(nextCombo);
        setClozeScore((s) => s + gained);
        addXP(gained);
        if (onXpEarned) onXpEarned(gained);
        if (soundEnabled) playSound('correct');
        speakText(clozeChallenge.example.en, false, accent);
      } else {
        setClozeCombo(0);
        if (soundEnabled) playSound('wrong');
      }
    },
    [clozeChallenge, clozeFeedback, clozeCombo, onUpdateWord, onXpEarned, soundEnabled, accent]
  );

  const handleNextCloze = useCallback(() => {
    setClozeFeedback(null);
    setClozeTypedAnswer('');
    setClozeRound((r) => r + 1);
  }, []);

  // --- TAB 3: Sentence Scramble Game (Cümlə Qur Oyunu) ---
  const [scrambleRound, setScrambleRound] = useState(0);
  const [scrambleScope, setScrambleScope] = useState<'focus_word' | 'deck'>('focus_word');
  const [availableTiles, setAvailableTiles] = useState<ScrambleTile[]>([]);
  const [placedTiles, setPlacedTiles] = useState<ScrambleTile[]>([]);
  const [scrambleStatus, setScrambleStatus] = useState<'playing' | 'correct' | 'wrong'>('playing');

  const scrambleTarget = useMemo(() => {
    if (words.length === 0) return null;
    const wordObj =
      scrambleScope === 'focus_word' && activeWord
        ? activeWord
        : filteredWords[scrambleRound % filteredWords.length] || words[0];

    const exList = getRichExamplesForWord(wordObj);
    const chosen = exList[scrambleRound % exList.length];
    const tokens = tokenizeSentenceForScramble(chosen.en);
    return {
      wordObj,
      example: chosen,
      tokens,
    };
  }, [words, filteredWords, activeWord, scrambleScope, scrambleRound]);

  useEffect(() => {
    if (!scrambleTarget) return;
    const tiles: ScrambleTile[] = scrambleTarget.tokens.map((text, idx) => ({
      id: `${scrambleRound}-${idx}-${text}`,
      text,
    }));
    // Shuffle tiles deterministically/cleanly ensuring not identical if length > 1
    const shuffled = [...tiles].map((v) => ({ v, r: Math.random() })).sort((a, b) => a.r - b.r).map(({ v }) => v);
    if (shuffled.length > 1 && shuffled.every((t, i) => t.text === tiles[i].text)) {
      const temp = shuffled[0];
      shuffled[0] = shuffled[1];
      shuffled[1] = temp;
    }
    setAvailableTiles(shuffled);
    setPlacedTiles([]);
    setScrambleStatus('playing');
  }, [scrambleTarget, scrambleRound]);

  const handlePickTile = useCallback(
    (tile: ScrambleTile) => {
      if (scrambleStatus === 'correct') return;
      setScrambleStatus('playing');
      setAvailableTiles((prev) => prev.filter((t) => t.id !== tile.id));
      setPlacedTiles((prev) => [...prev, tile]);
      if (soundEnabled) playSound('click');
    },
    [scrambleStatus, soundEnabled]
  );

  const handleReturnTile = useCallback(
    (tile: ScrambleTile) => {
      if (scrambleStatus === 'correct') return;
      setScrambleStatus('playing');
      setPlacedTiles((prev) => prev.filter((t) => t.id !== tile.id));
      setAvailableTiles((prev) => [...prev, tile]);
      if (soundEnabled) playSound('click');
    },
    [scrambleStatus, soundEnabled]
  );

  const handleScrambleHint = useCallback(() => {
    if (!scrambleTarget || scrambleStatus === 'correct') return;
    // Find first mismatch or next needed token
    let validPrefixLen = 0;
    while (
      validPrefixLen < placedTiles.length &&
      placedTiles[validPrefixLen].text === scrambleTarget.tokens[validPrefixLen]
    ) {
      validPrefixLen++;
    }

    const wrongPlaced = placedTiles.slice(validPrefixLen);
    const neededText = scrambleTarget.tokens[validPrefixLen];
    if (!neededText) return;

    const pool = [...availableTiles, ...wrongPlaced];
    const matchTileIdx = pool.findIndex((t) => t.text === neededText);
    if (matchTileIdx === -1) return;

    const matchedTile = pool[matchTileIdx];
    const remainingPool = pool.filter((_, idx) => idx !== matchTileIdx);

    setPlacedTiles([...placedTiles.slice(0, validPrefixLen), matchedTile]);
    setAvailableTiles(remainingPool);
    setScrambleStatus('playing');
  }, [scrambleTarget, scrambleStatus, placedTiles, availableTiles]);

  const handleCheckScramble = useCallback(() => {
    if (!scrambleTarget) return;
    const built = placedTiles.map((t) => t.text).join(' ').trim();
    const expected = scrambleTarget.tokens.join(' ').trim();

    if (built.toLowerCase() === expected.toLowerCase()) {
      setScrambleStatus('correct');
      const updated = updateCard(scrambleTarget.wordObj, true);
      onUpdateWord(updated);
      addXP(20);
      if (onXpEarned) onXpEarned(20);
      if (soundEnabled) playSound('correct');
      speakText(scrambleTarget.example.en, false, accent);
    } else {
      setScrambleStatus('wrong');
      if (soundEnabled) playSound('wrong');
    }
  }, [scrambleTarget, placedTiles, onUpdateWord, onXpEarned, soundEnabled, accent]);

  // --- TAB 4: 4-Stage Deep Memory Mastery Loop (Unudulmaz 4-Mərhələli Möhürləmə) ---
  const [loopStage, setLoopStage] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [stage1Selected, setStage1Selected] = useState<string | null>(null);
  const [stage2Selected, setStage2Selected] = useState<string | null>(null);
  const [stage3Placed, setStage3Placed] = useState<ScrambleTile[]>([]);
  const [stage3Pool, setStage3Pool] = useState<ScrambleTile[]>([]);
  const [stage4Sentence, setStage4Sentence] = useState('');
  const [stage4AiResult, setStage4AiResult] = useState<{
    isCorrect: boolean;
    score: number;
    improved: string;
    translationAz: string;
    feedbackAz: string;
  } | null>(null);
  const [isEvaluatingStage4, setIsEvaluatingStage4] = useState(false);

  // Reset 4-stage loop when activeWord changes
  useEffect(() => {
    setLoopStage(1);
    setStage1Selected(null);
    setStage2Selected(null);
    setStage4Sentence('');
    setStage4AiResult(null);
  }, [activeWord?.id]);

  const stage1Options = useMemo(() => {
    if (!activeWord) return [];
    return makeOptions(words, activeWord.az, 4);
  }, [words, activeWord]);

  const stage2Data = useMemo(() => {
    if (!activeWord) return null;
    const ex = richExamples[Math.min(3, richExamples.length - 1)];
    if (!ex) return null;
    const { masked } = maskWordInSentence(ex.en, activeWord.word);
    const distractors = words
      .map((w) => w.word)
      .filter((x) => x.toLowerCase() !== activeWord.word.toLowerCase())
      .slice(0, 3);
    const opts = [...distractors, activeWord.word].sort((a, b) => a.localeCompare(b));
    return { example: ex, masked, options: opts };
  }, [activeWord, richExamples, words]);

  const stage3Example = useMemo(() => {
    if (!activeWord || richExamples.length === 0) return null;
    const ex = richExamples[Math.min(4, richExamples.length - 1)];
    const tokens = tokenizeSentenceForScramble(ex.en);
    return { ex, tokens };
  }, [activeWord, richExamples]);

  useEffect(() => {
    if (!stage3Example) return;
    const tiles = stage3Example.tokens.map((t, i) => ({ id: `s3-${i}-${t}`, text: t }));
    setStage3Pool([...tiles].map((v) => ({ v, r: Math.random() })).sort((a, b) => a.r - b.r).map(({ v }) => v));
    setStage3Placed([]);
  }, [stage3Example]);

  const handleStage4Submit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!activeWord || !stage4Sentence.trim() || isEvaluatingStage4) return;
      setIsEvaluatingStage4(true);
      try {
        const res = await fetch('/api/gemini/evaluate-sentence', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            word: activeWord.word,
            wordAz: activeWord.az,
            userSentence: stage4Sentence.trim(),
          }),
        });
        const data = await res.json();
        if (res.ok && data.success) {
          setStage4AiResult({
            isCorrect: Boolean(data.isCorrect),
            score: Number(data.score) || 80,
            improved: data.improved || stage4Sentence.trim(),
            translationAz: data.translationAz || '',
            feedbackAz: data.feedbackAz || 'Əla cəhd!',
          });
          if (data.isCorrect) {
            if (soundEnabled) playSound('fanfare');
          } else if (soundEnabled) {
            playSound('wrong');
          }
        } else {
          showNotice(data.error || 'Yoxlama mümkün olmadı.', 'error');
        }
      } catch {
        showNotice('Server xətası baş verdi.', 'error');
      } finally {
        setIsEvaluatingStage4(false);
      }
    },
    [activeWord, stage4Sentence, isEvaluatingStage4, soundEnabled, showNotice]
  );

  const handleCompleteMasteryLoop = useCallback(
    (saveImprovedSentence: boolean) => {
      if (!activeWord) return;
      let wordToUpdate = updateCard(activeWord, true);

      if (saveImprovedSentence && stage4AiResult?.improved) {
        const newEx: WordExample = {
          en: stage4AiResult.improved,
          az: stage4AiResult.translationAz || activeWord.az,
          context: 'Öz Yaddaş Cümləm',
          source: 'user',
        };
        wordToUpdate = {
          ...wordToUpdate,
          examples: [newEx, ...(wordToUpdate.examples || [])],
        };
      }

      onUpdateWord(wordToUpdate);
      addXP(35);
      if (onXpEarned) onXpEarned(35);
      confetti({ particleCount: 90, spread: 75, origin: { y: 0.6 } });
      setLoopStage(5);
    },
    [activeWord, stage4AiResult, onUpdateWord, onXpEarned]
  );

  if (!activeWord) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center text-slate-400">
        Bazada söz tapılmadı.
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      {/* Toast Notice */}
      {notice && (
        <div className="fixed top-20 right-4 z-50 bg-slate-900 border border-amber-500/40 text-white px-4 py-3 rounded-xl shadow-2xl flex items-center gap-2.5 text-xs font-semibold">
          {notice.type === 'error' ? (
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Header & Word Picker Bar */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-white flex items-center gap-2.5">
              <BookOpen className="w-6 h-6 text-amber-400" />
              <span>Cümlə Laboratoriyası, Oyunlar və Yaddaş Təkrarı</span>
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Hər söz üçün çoxsaylı real kontekst cümlələri, boşluq doldurma, cümlə qurma oyunları və 4-mərhələli unudulmaz təkrar dövrəsi.
            </p>
          </div>

          {/* Accent & Filter */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center bg-slate-800 rounded-xl p-1 text-xs font-semibold">
              <button
                onClick={() => setDeckFilter('all')}
                className={`px-2.5 py-1.5 rounded-lg transition-colors ${
                  deckFilter === 'all' ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'
                }`}
              >
                Hamısı ({words.length})
              </button>
              <button
                onClick={() => setDeckFilter('due')}
                className={`px-2.5 py-1.5 rounded-lg transition-colors ${
                  deckFilter === 'due' ? 'bg-emerald-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'
                }`}
              >
                Təkrar Vaxtı
              </button>
              <button
                onClick={() => setDeckFilter('hard')}
                className={`px-2.5 py-1.5 rounded-lg transition-colors ${
                  deckFilter === 'hard' ? 'bg-rose-500 text-white font-bold' : 'text-slate-400 hover:text-white'
                }`}
              >
                Çətinlər
              </button>
            </div>

            <div className="flex items-center bg-slate-800 rounded-xl p-1 text-xs font-semibold">
              <button
                onClick={() => setAccent('US')}
                className={`px-2 py-1.5 rounded-lg ${
                  accent === 'US' ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-400'
                }`}
              >
                🇺🇸 US
              </button>
              <button
                onClick={() => setAccent('UK')}
                className={`px-2 py-1.5 rounded-lg ${
                  accent === 'UK' ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-400'
                }`}
              >
                🇬🇧 UK
              </button>
            </div>
          </div>
        </div>

        {/* Active Word Spotlight + Search Switcher */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-2 border-t border-slate-800/80 items-center">
          <div className="lg:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Söz axtar və ya siyahıdan seç..."
              className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-amber-500"
            />
          </div>

          <div className="lg:col-span-7 flex flex-wrap items-center justify-between gap-2 bg-slate-950/90 border border-slate-800 rounded-xl px-3 py-2">
            <div className="flex items-center gap-2">
              <button
                onClick={() => handleStepWord(-1)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                title="Əvvəlki söz"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <select
                value={activeWord.id}
                onChange={(e) => {
                  const found = words.find((w) => w.id === Number(e.target.value));
                  if (found) onSelectWord(found);
                }}
                className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-sm font-bold text-white focus:outline-none focus:border-amber-500 max-w-[220px] sm:max-w-xs"
              >
                {filteredWords.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.word} — {w.az}
                  </option>
                ))}
              </select>

              <button
                onClick={() => handleStepWord(1)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                title="Növbəti söz"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <button
                onClick={() => speakText(activeWord.word, false, accent)}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 font-semibold border border-amber-500/30"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>Dinlə</span>
              </button>
              <span className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 font-mono tabular-nums">
                Qutu {activeWord.box}/5
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-bold tabular-nums">
                {richExamples.length} nümunə
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Mode Switcher Tabs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <button
          onClick={() => setActiveTab('explorer')}
          className={`flex items-center justify-center gap-2 p-3.5 rounded-xl border text-xs sm:text-sm font-bold transition-all ${
            activeTab === 'explorer'
              ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-lg shadow-amber-500/15'
              : 'bg-slate-900/90 text-slate-300 border-slate-800 hover:border-slate-700 hover:text-white'
          }`}
        >
          <BookOpen className="w-4 h-4 shrink-0" />
          <span>Çoxsaylı Nümunələr ({richExamples.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('cloze')}
          className={`flex items-center justify-center gap-2 p-3.5 rounded-xl border text-xs sm:text-sm font-bold transition-all ${
            activeTab === 'cloze'
              ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-lg shadow-amber-500/15'
              : 'bg-slate-900/90 text-slate-300 border-slate-800 hover:border-slate-700 hover:text-white'
          }`}
        >
          <HelpCircle className="w-4 h-4 shrink-0" />
          <span>Boşluğu Doldur Oyunu</span>
        </button>

        <button
          onClick={() => setActiveTab('scramble')}
          className={`flex items-center justify-center gap-2 p-3.5 rounded-xl border text-xs sm:text-sm font-bold transition-all ${
            activeTab === 'scramble'
              ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-lg shadow-amber-500/15'
              : 'bg-slate-900/90 text-slate-300 border-slate-800 hover:border-slate-700 hover:text-white'
          }`}
        >
          <Shuffle className="w-4 h-4 shrink-0" />
          <span>Cümlə Qur Oyunu</span>
        </button>

        <button
          onClick={() => setActiveTab('mastery_loop')}
          className={`flex items-center justify-center gap-2 p-3.5 rounded-xl border text-xs sm:text-sm font-bold transition-all ${
            activeTab === 'mastery_loop'
              ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-lg shadow-emerald-500/15'
              : 'bg-slate-900/90 text-slate-300 border-slate-800 hover:border-slate-700 hover:text-white'
          }`}
        >
          <Flame className="w-4 h-4 shrink-0" />
          <span>4-Mərhələli Yaddaş Möhürü</span>
        </button>
      </div>

      {/* ==================== TAB 1: DEEP EXAMPLES EXPLORER ==================== */}
      {activeTab === 'explorer' && (
        <div className="space-y-6">
          {/* Word Memory Card: Translation + Mnemonic + Collocations */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 bg-slate-900/90 border border-slate-800 rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-3xl font-extrabold text-white tracking-tight">{activeWord.word}</h2>
                    {activeWord.phonetic && (
                      <span className="text-xs font-mono text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/20">
                        {activeWord.phonetic}
                      </span>
                    )}
                    {activeWord.partOfSpeech && (
                      <span className="text-xs italic text-slate-400 bg-slate-800 px-2 py-0.5 rounded">
                        {activeWord.partOfSpeech}
                      </span>
                    )}
                  </div>
                  <p className="text-lg font-bold text-amber-400 mt-1">{activeWord.az}</p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={handleAiEnrichActiveWord}
                    disabled={isEnrichingAi}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-all disabled:opacity-50"
                  >
                    <Sparkles className={`w-4 h-4 ${isEnrichingAi ? 'animate-spin' : ''}`} />
                    <span>{isEnrichingAi ? 'AI Cümlələr Yaradır...' : 'AI ilə +6 Nümunə Yarat'}</span>
                  </button>

                  <button
                    onClick={() => setShowCustomForm((s) => !s)}
                    className="flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs border border-slate-700"
                  >
                    <Plus className="w-4 h-4 text-amber-400" />
                    <span>Öz Cümlən</span>
                  </button>
                </div>
              </div>

              {/* Memory Hook / Mnemonic */}
              <div className="bg-slate-950/80 border border-amber-500/25 rounded-xl p-3.5 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-amber-400">
                  <Lightbulb className="w-4 h-4" />
                  <span>Yaddan Çıxmaması Üçün Yaddaş Açarı (Assosiasiya)</span>
                </div>
                <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">{mnemonicHint}</p>
              </div>
            </div>

            {/* Collocations & Synonyms Panel */}
            <div className="lg:col-span-5 bg-slate-900/90 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between space-y-4">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Sabit Söz Birləşmələri (Kliklə və Dinlə)</span>
                </h3>
                <div className="flex flex-wrap gap-2">
                  {collocations.map((col, idx) => (
                    <button
                      key={idx}
                      onClick={() => speakText(col, false, accent)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 transition-colors"
                    >
                      <Volume2 className="w-3 h-3 text-amber-400" />
                      <span>{col}</span>
                    </button>
                  ))}
                </div>
              </div>

              {activeWord.synonyms && activeWord.synonyms.length > 0 && (
                <div className="pt-3 border-t border-slate-800">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
                    Yaxınmənalı Sözlər (Sinonimlər)
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {activeWord.synonyms.map((syn, idx) => (
                      <span
                        key={idx}
                        onClick={() => speakText(syn, false, accent)}
                        className="cursor-pointer px-2.5 py-1 rounded-md bg-indigo-500/10 border border-indigo-500/25 text-indigo-300 text-xs font-medium hover:bg-indigo-500/20"
                      >
                        {syn}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Add Custom Personal Sentence Form */}
          {showCustomForm && (
            <form
              onSubmit={handleSaveCustomSentence}
              className="bg-slate-900 border border-amber-500/30 rounded-2xl p-5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">
                  «{activeWord.word}» sözü üçün öz nümunə cümləni əlavə et
                </h3>
                <button
                  type="button"
                  onClick={handleAiImproveCustomSentence}
                  disabled={!customEn.trim() || isCheckingCustom}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-300 border border-indigo-500/30 text-xs font-semibold disabled:opacity-40"
                >
                  <Sparkles className={`w-3.5 h-3.5 ${isCheckingCustom ? 'animate-spin' : ''}`} />
                  <span>{isCheckingCustom ? 'AI Yoxlayır...' : 'AI ilə Yoxla & Tərcümə Et'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={customEn}
                  onChange={(e) => setCustomEn(e.target.value)}
                  placeholder={`İngiliscə cümlə (məs: We need a ${activeWord.word} plan...)`}
                  className="bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                />
                <input
                  type="text"
                  value={customAz}
                  onChange={(e) => setCustomAz(e.target.value)}
                  placeholder="Azərbaycanca tərcüməsi (boş qalsa AI doldura bilər)"
                  className="bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="flex items-center justify-between gap-3">
                <input
                  type="text"
                  value={customContext}
                  onChange={(e) => setCustomContext(e.target.value)}
                  placeholder="Kontekst etiketi (məs: İş görüşü)"
                  className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-300 w-48 focus:outline-none focus:border-amber-500"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCustomForm(false)}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white"
                  >
                    Bağla
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
                  >
                    Cümləni Saxla
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Self-Test Visibility Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-900/70 border border-slate-800 rounded-xl px-4 py-3">
            <span className="text-xs font-semibold text-slate-300">
              Акtiv Təkrar Rejimi: Cümlələrin bir tərəfini gizlədib özünüzü yoxlayın
            </span>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setVisibilityMode('both')}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  visibilityMode === 'both'
                    ? 'bg-amber-500 text-slate-950 font-bold'
                    : 'bg-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Hər İkisi Açıq</span>
              </button>
              <button
                onClick={() => setVisibilityMode('hide_az')}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  visibilityMode === 'hide_az'
                    ? 'bg-amber-500 text-slate-950 font-bold'
                    : 'bg-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                <EyeOff className="w-3.5 h-3.5" />
                <span>Tərcüməni Gizlət</span>
              </button>
              <button
                onClick={() => setVisibilityMode('hide_en')}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  visibilityMode === 'hide_en'
                    ? 'bg-amber-500 text-slate-950 font-bold'
                    : 'bg-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                <EyeOff className="w-3.5 h-3.5" />
                <span>İngiliscəni Gizlət</span>
              </button>
            </div>
          </div>

          {/* Multi-Context Examples Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {richExamples.map((ex, idx) => {
              const isRevealed = Boolean(revealedIndices[idx]);
              const hideEn = visibilityMode === 'hide_en' && !isRevealed;
              const hideAz = visibilityMode === 'hide_az' && !isRevealed;
              const segments = splitSentenceWithHighlight(ex.en, activeWord.word);

              return (
                <div
                  key={`${ex.en}-${idx}`}
                  className="bg-slate-900/90 border border-slate-800 hover:border-slate-700 rounded-2xl p-5 flex flex-col justify-between space-y-3 transition-colors"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-lg bg-slate-800 text-amber-400 font-mono text-xs font-bold flex items-center justify-center tabular-nums">
                          {idx + 1}
                        </span>
                        <span className="text-[11px] font-bold uppercase tracking-wide px-2.5 py-0.5 rounded-md bg-slate-800 text-slate-300 border border-slate-700">
                          {ex.context}
                        </span>
                        {ex.source === 'ai' && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                            AI
                          </span>
                        )}
                        {ex.source === 'user' && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                            Şəxsi
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => speakText(ex.en, false, accent)}
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-400"
                          title="Cümləni normal sürətlə dinlə"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => speakText(ex.en, true, accent)}
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                          title="Yavaş sürətlə dinlə"
                        >
                          <Turtle className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* English Sentence */}
                    <div
                      onClick={() => {
                        if (hideEn) setRevealedIndices((prev) => ({ ...prev, [idx]: true }));
                      }}
                      className={`text-sm sm:text-base font-medium leading-relaxed ${
                        hideEn
                          ? 'blur-sm select-none cursor-pointer bg-slate-800/60 rounded-lg p-2'
                          : 'text-slate-100'
                      }`}
                    >
                      {segments.map((seg, sIdx) =>
                        seg.isMatch ? (
                          <span
                            key={sIdx}
                            className="text-amber-300 font-extrabold underline decoration-amber-500/60 underline-offset-4"
                          >
                            {seg.text}
                          </span>
                        ) : (
                          <span key={sIdx}>{seg.text}</span>
                        )
                      )}
                    </div>

                    {/* Azerbaijani Translation */}
                    {ex.az && (
                      <div
                        onClick={() => {
                          if (hideAz) setRevealedIndices((prev) => ({ ...prev, [idx]: true }));
                        }}
                        className={`text-xs sm:text-sm leading-relaxed ${
                          hideAz
                            ? 'blur-sm select-none cursor-pointer bg-slate-800/60 rounded-lg p-2'
                            : 'text-slate-400 italic'
                        }`}
                      >
                        {ex.az}
                      </div>
                    )}
                  </div>

                  {(hideEn || hideAz) && (
                    <button
                      onClick={() => setRevealedIndices((prev) => ({ ...prev, [idx]: true }))}
                      className="text-[11px] font-semibold text-amber-400 hover:underline self-start"
                    >
                      Cavabı göstər
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== TAB 2: CLOZE CONTEXT GAME ==================== */}
      {activeTab === 'cloze' && clozeChallenge && (
        <div className="max-w-3xl mx-auto bg-slate-900/90 border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setClozeScope('deck');
                  setClozeFeedback(null);
                  setClozeRound(0);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                  clozeScope === 'deck' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                }`}
              >
                Qarışıq Lüğət Cümlələri
              </button>
              <button
                onClick={() => {
                  setClozeScope('focus_word');
                  setClozeFeedback(null);
                  setClozeRound(0);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                  clozeScope === 'focus_word' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                }`}
              >
                Yalnız «{activeWord.word}» ({richExamples.length} cümlə)
              </button>
            </div>

            <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
              <button
                onClick={() => setClozeInputMode((m) => (m === 'choices' ? 'typing' : 'choices'))}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-sans font-semibold"
              >
                Rejim: {clozeInputMode === 'choices' ? '4 Variant' : 'Klaviaturadan Yaz'}
              </button>
              <span className="text-orange-400 font-bold">Kombo x{Math.max(1, clozeCombo)}</span>
              <span className="text-emerald-400 font-bold">{clozeScore} xal</span>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-md bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                Kontekst: {clozeChallenge.example.context}
              </span>
              <span className="text-xs text-slate-400">
                İpucu (Məna): <strong className="text-amber-300">{clozeChallenge.wordObj.az}</strong>
              </span>
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-2xl p-6 text-center space-y-3">
              <p className="text-lg sm:text-xl font-bold text-white leading-relaxed">
                {clozeChallenge.maskedSentence}
              </p>
              {clozeChallenge.example.az && (
                <p className="text-xs sm:text-sm text-slate-400 italic">{clozeChallenge.example.az}</p>
              )}
            </div>

            {clozeInputMode === 'choices' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                {clozeChallenge.choices.map((choice) => {
                  const isExpected = choice.toLowerCase() === clozeChallenge.wordObj.word.toLowerCase();
                  let btnStyle = 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-white';
                  if (clozeFeedback) {
                    if (isExpected) {
                      btnStyle = 'bg-emerald-500/20 border-emerald-500 text-emerald-300';
                    } else {
                      btnStyle = 'bg-slate-900 border-slate-800 text-slate-500 opacity-60';
                    }
                  }
                  return (
                    <button
                      key={choice}
                      disabled={Boolean(clozeFeedback)}
                      onClick={() => handleClozeAnswer(choice)}
                      className={`p-4 rounded-xl border font-bold text-sm transition-all text-left flex items-center justify-between ${btnStyle}`}
                    >
                      <span>{choice}</span>
                      {clozeFeedback && isExpected && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                    </button>
                  );
                })}
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (clozeTypedAnswer.trim()) handleClozeAnswer(clozeTypedAnswer);
                }}
                className="flex gap-2 pt-2"
              >
                <input
                  type="text"
                  disabled={Boolean(clozeFeedback)}
                  value={clozeTypedAnswer}
                  onChange={(e) => setClozeTypedAnswer(e.target.value)}
                  placeholder="Boşluğa uyğun ingilis sözünü yazın..."
                  className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 text-sm text-white font-bold focus:outline-none focus:border-amber-500"
                />
                <button
                  type="submit"
                  disabled={Boolean(clozeFeedback) || !clozeTypedAnswer.trim()}
                  className="px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm disabled:opacity-40"
                >
                  Yoxla
                </button>
              </form>
            )}

            {clozeFeedback && (
              <div
                className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  clozeFeedback.correct
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                }`}
              >
                <div className="space-y-1">
                  <div className="font-bold text-sm flex items-center gap-2">
                    {clozeFeedback.correct ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        <span>Tamamilə doğrudur! Leitner qutusu yeniləndi.</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="w-4 h-4 text-rose-400" />
                        <span>Düzgün söz: «{clozeFeedback.answer}»</span>
                      </>
                    )}
                  </div>
                  <p className="text-xs text-slate-300">{clozeFeedback.fullSentence}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => speakText(clozeFeedback.fullSentence, false, accent)}
                    className="p-2 rounded-lg bg-slate-800 text-amber-400 hover:bg-slate-700"
                    title="Tam cümləni dinlə"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={handleNextCloze}
                    className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
                  >
                    Növbəti Cümlə →
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== TAB 3: SENTENCE SCRAMBLE BUILDER ==================== */}
      {activeTab === 'scramble' && scrambleTarget && (
        <div className="max-w-3xl mx-auto bg-slate-900/90 border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setScrambleScope('focus_word');
                  setScrambleRound(0);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                  scrambleScope === 'focus_word' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                }`}
              >
                «{activeWord.word}» Cümlələri
              </button>
              <button
                onClick={() => {
                  setScrambleScope('deck');
                  setScrambleRound(0);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                  scrambleScope === 'deck' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                }`}
              >
                Bütün Sözlərdən Qarışıq
              </button>
            </div>

            <button
              onClick={() => speakText(scrambleTarget.example.en, false, accent)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-semibold"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>Səsli İpucu Dinlə</span>
            </button>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">
              Azərbaycan Tərcüməsinə Əsasən İngilis Cümləsini Yığın (Hədəf söz: {scrambleTarget.wordObj.word})
            </span>
            <p className="text-base sm:text-lg font-bold text-white bg-slate-950 border border-slate-800 rounded-xl p-4">
              {scrambleTarget.example.az || `${scrambleTarget.wordObj.az} — kontekst cümləsi`}
            </p>
          </div>

          {/* Constructed Sentence Drop Zone */}
          <div className="min-h-[84px] bg-slate-950/90 border-2 border-dashed border-slate-700 rounded-2xl p-4 flex flex-wrap items-center gap-2">
            {placedTiles.length === 0 ? (
              <span className="text-xs text-slate-500">
                Aşağıdakı söz plitələrinə ardıcıllıqla klikləyərək cümləni qurun...
              </span>
            ) : (
              placedTiles.map((tile) => (
                <button
                  key={tile.id}
                  onClick={() => handleReturnTile(tile)}
                  className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-bold text-sm shadow transition-transform active:scale-95"
                >
                  {tile.text}
                </button>
              ))
            )}
          </div>

          {/* Shuffled Word Bank */}
          <div className="flex flex-wrap gap-2 pt-1">
            {availableTiles.map((tile) => (
              <button
                key={tile.id}
                onClick={() => handlePickTile(tile)}
                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 font-semibold text-sm transition-transform active:scale-95"
              >
                {tile.text}
              </button>
            ))}
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-800">
            <div className="flex items-center gap-2">
              <button
                onClick={handleScrambleHint}
                disabled={scrambleStatus === 'correct'}
                className="px-3 py-2 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/30 text-xs font-semibold disabled:opacity-40"
              >
                💡 İpucu (Növbəti Söz)
              </button>
              <button
                onClick={() => {
                  if (scrambleStatus === 'correct') return;
                  setAvailableTiles((prev) => [...prev, ...placedTiles]);
                  setPlacedTiles([]);
                  setScrambleStatus('playing');
                }}
                disabled={placedTiles.length === 0 || scrambleStatus === 'correct'}
                className="flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold disabled:opacity-40"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Sıfırla</span>
              </button>
            </div>

            {scrambleStatus !== 'correct' ? (
              <button
                onClick={handleCheckScramble}
                disabled={availableTiles.length > 0}
                className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs disabled:opacity-40"
              >
                Cümləni Yoxla
              </button>
            ) : (
              <button
                onClick={() => setScrambleRound((r) => r + 1)}
                className="px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs"
              >
                Əla! Növbəti Cümlə →
              </button>
            )}
          </div>

          {scrambleStatus === 'wrong' && (
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-semibold">
              Söz sırası tam dəqiq deyil. Yanlış plitəyə klikləyib geri qaytarın və ya «İpucu» düyməsini sıxın.
            </div>
          )}

          {scrambleStatus === 'correct' && (
            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center justify-between">
              <span>🎉 Möhtəşəm! Cümləni tam düzgün yığdınız (+20 XP).</span>
              <button
                onClick={() => speakText(scrambleTarget.example.en, false, accent)}
                className="flex items-center gap-1 text-amber-300 hover:underline"
              >
                <Volume2 className="w-4 h-4" /> Yenidən dinlə
              </button>
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 4: 4-STAGE DEEP MEMORY MASTERY LOOP ==================== */}
      {activeTab === 'mastery_loop' && (
        <div className="max-w-3xl mx-auto bg-slate-900/90 border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
          {/* Progress Stepper */}
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-800">
            {[
              { step: 1, label: '1. Kontekst & Səs' },
              { step: 2, label: '2. Boşluğu Tap' },
              { step: 3, label: '3. Cümləni Yığ' },
              { step: 4, label: '4. Öz Cümləni Yaz' },
            ].map((item) => {
              const done = loopStage > item.step;
              const current = loopStage === item.step;
              return (
                <div
                  key={item.step}
                  className={`flex-1 text-center py-2 px-2 rounded-xl text-[11px] sm:text-xs font-bold border ${
                    done
                      ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                      : current
                      ? 'bg-amber-500 text-slate-950 border-amber-400'
                      : 'bg-slate-950 border-slate-800 text-slate-500'
                  }`}
                >
                  {done ? '✓ ' : ''}
                  {item.label}
                </div>
              );
            })}
          </div>

          {/* STAGE 1 */}
          {loopStage === 1 && (
            <div className="space-y-5">
              <div>
                <h3 className="text-lg font-extrabold text-white">
                  Mərhələ 1: «{activeWord.word}» sözünü 3 fərqli cümlədə dinləyin və mənasını təsdiqləyin
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Sözün müxtəlif kontekstlərdə necə işləndiyini görmək beyninizdə çoxqatlı əlaqə yaradır.
                </p>
              </div>

              <div className="space-y-2.5">
                {richExamples.slice(0, 3).map((ex, i) => (
                  <div
                    key={i}
                    className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 flex items-center justify-between gap-3"
                  >
                    <p className="text-sm text-slate-200 font-medium">{ex.en}</p>
                    <button
                      onClick={() => speakText(ex.en, false, accent)}
                      className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-400 shrink-0"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="space-y-2 pt-2">
                <span className="text-xs font-bold text-amber-400 uppercase">
                  «{activeWord.word}» sözünün dəqiq Azərbaycan mənası hansıdır?
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {stage1Options.map((opt) => (
                    <button
                      key={opt}
                      onClick={() => {
                        setStage1Selected(opt);
                        if (opt === activeWord.az) {
                          if (soundEnabled) playSound('correct');
                          window.setTimeout(() => setLoopStage(2), 450);
                        } else if (soundEnabled) {
                          playSound('wrong');
                        }
                      }}
                      className={`p-3.5 rounded-xl border text-left text-xs sm:text-sm font-bold transition-all ${
                        stage1Selected === opt
                          ? opt === activeWord.az
                            ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                            : 'bg-rose-500/20 border-rose-500 text-rose-300'
                          : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STAGE 2 */}
          {loopStage === 2 && stage2Data && (
            <div className="space-y-5">
              <h3 className="text-lg font-extrabold text-white">
                Mərhələ 2: Yeni kontekst cümləsində boşluğu tamamlayın
              </h3>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-5 space-y-2">
                <p className="text-base sm:text-lg font-bold text-white">{stage2Data.masked}</p>
                <p className="text-xs text-slate-400 italic">{stage2Data.example.az}</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {stage2Data.options.map((opt) => (
                  <button
                    key={opt}
                    onClick={() => {
                      setStage2Selected(opt);
                      if (opt.toLowerCase() === activeWord.word.toLowerCase()) {
                        if (soundEnabled) playSound('correct');
                        speakText(stage2Data.example.en, false, accent);
                        window.setTimeout(() => setLoopStage(3), 500);
                      } else if (soundEnabled) {
                        playSound('wrong');
                      }
                    }}
                    className={`p-3.5 rounded-xl border font-bold text-sm ${
                      stage2Selected === opt
                        ? opt.toLowerCase() === activeWord.word.toLowerCase()
                          ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                          : 'bg-rose-500/20 border-rose-500 text-rose-300'
                        : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-white'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* STAGE 3 */}
          {loopStage === 3 && stage3Example && (
            <div className="space-y-5">
              <h3 className="text-lg font-extrabold text-white">
                Mərhələ 3: Cümləni söz-söz yığaraq aktiv sintaksisi möhkəmləndirin
              </h3>
              <p className="text-sm text-amber-300 bg-slate-950 border border-slate-800 rounded-xl p-3.5 font-medium">
                {stage3Example.ex.az}
              </p>

              <div className="min-h-[72px] bg-slate-950 border-2 border-dashed border-slate-700 rounded-xl p-3.5 flex flex-wrap gap-2">
                {stage3Placed.map((tile) => (
                  <button
                    key={tile.id}
                    onClick={() => {
                      setStage3Placed((p) => p.filter((x) => x.id !== tile.id));
                      setStage3Pool((p) => [...p, tile]);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-bold text-xs sm:text-sm"
                  >
                    {tile.text}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap gap-2">
                {stage3Pool.map((tile) => (
                  <button
                    key={tile.id}
                    onClick={() => {
                      const nextPlaced = [...stage3Placed, tile];
                      const nextPool = stage3Pool.filter((x) => x.id !== tile.id);
                      setStage3Placed(nextPlaced);
                      setStage3Pool(nextPool);
                      if (nextPool.length === 0) {
                        const built = nextPlaced.map((t) => t.text).join(' ');
                        if (built.toLowerCase() === stage3Example.tokens.join(' ').toLowerCase()) {
                          if (soundEnabled) playSound('correct');
                          speakText(stage3Example.ex.en, false, accent);
                          window.setTimeout(() => setLoopStage(4), 600);
                        } else if (soundEnabled) {
                          playSound('wrong');
                        }
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-xs sm:text-sm font-semibold"
                  >
                    {tile.text}
                  </button>
                ))}
              </div>

              {stage3Pool.length === 0 &&
                stage3Placed.map((t) => t.text).join(' ').toLowerCase() !==
                  stage3Example.tokens.join(' ').toLowerCase() && (
                  <div className="flex items-center justify-between text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 p-3 rounded-xl">
                    <span>Sıralamada kiçik fərq var. Düzgün cümlə: {stage3Example.ex.en}</span>
                    <button
                      onClick={() => {
                        const tiles = stage3Example.tokens.map((t, i) => ({ id: `s3r-${i}-${t}`, text: t }));
                        setStage3Pool([...tiles].map((v) => ({ v, r: Math.random() })).sort((a, b) => a.r - b.r).map(({ v }) => v));
                        setStage3Placed([]);
                      }}
                      className="px-3 py-1 rounded-lg bg-slate-800 text-white font-bold"
                    >
                      Yenidən Yığ
                    </button>
                  </div>
                )}
            </div>
          )}

          {/* STAGE 4 */}
          {loopStage === 4 && (
            <div className="space-y-5">
              <div>
                <h3 className="text-lg font-extrabold text-white">
                  Son Mərhələ (4/4): «{activeWord.word}» sözü ilə öz cümlənizi yazın — AI dərhal yoxlasın!
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Bir sözlə özünüz 1 dəfə cümlə qurduqda həmin söz passiv yaddaşdan aktiv nitq yaddaşına keçir.
                </p>
              </div>

              <form onSubmit={handleStage4Submit} className="space-y-3">
                <textarea
                  rows={3}
                  value={stage4Sentence}
                  onChange={(e) => setStage4Sentence(e.target.value)}
                  placeholder={`Məsələn: "${activeWord.word}" sözünü öz işiniz və ya gündəlik həyatınızla bağlı bir cümlədə işlədin...`}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl p-4 text-sm text-white focus:outline-none focus:border-amber-500"
                />

                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-400">
                    Məna: <strong className="text-amber-400">{activeWord.az}</strong>
                  </span>
                  <button
                    type="submit"
                    disabled={!stage4Sentence.trim() || isEvaluatingStage4}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs disabled:opacity-40"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{isEvaluatingStage4 ? 'AI Yoxlayır...' : 'AI ilə Yoxla'}</span>
                  </button>
                </div>
              </form>

              {stage4AiResult && (
                <div className="bg-slate-950 border border-emerald-500/30 rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-emerald-400">
                      AI Qiymətləndirməsi: {stage4AiResult.score}/100 bal
                    </span>
                    <button
                      onClick={() => speakText(stage4AiResult.improved, false, accent)}
                      className="text-xs text-amber-300 flex items-center gap-1 hover:underline"
                    >
                      <Volume2 className="w-3.5 h-3.5" /> Təkmil versiyanı dinlə
                    </button>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed">{stage4AiResult.feedbackAz}</p>

                  <div className="bg-slate-900 rounded-xl p-3 border border-slate-800 space-y-1">
                    <span className="text-[11px] uppercase font-bold text-amber-400 block">
                      Native Təkmilləşdirilmiş Cümlə:
                    </span>
                    <p className="text-sm font-bold text-white">{stage4AiResult.improved}</p>
                    {stage4AiResult.translationAz && (
                      <p className="text-xs text-slate-400 italic">{stage4AiResult.translationAz}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
                    <button
                      onClick={() => handleCompleteMasteryLoop(true)}
                      className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5"
                    >
                      <Zap className="w-4 h-4 fill-current" />
                      <span>Cümləni Sözə Əlavə Et & Möhürlə (+35 XP)</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STAGE 5: Completed Celebration */}
          {loopStage === 5 && (
            <div className="text-center py-6 space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center mx-auto">
                <Trophy className="w-8 h-8" />
              </div>
              <h3 className="text-2xl font-extrabold text-white">
                «{activeWord.word}» Yaddaşa Tam Möhürləndi!
              </h3>
              <p className="text-sm text-slate-300 max-w-md mx-auto">
                4 fərqli koqnitiv mərhələni (Dinləmə, Boşluq doldurma, Cümlə yığma və Aktiv AI yazısı) uğurla tamamladınız.
              </p>
              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  onClick={() => {
                    setLoopStage(1);
                    handleStepWord(1);
                  }}
                  className="px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
                >
                  Növbəti Sözü Möhürlə →
                </button>
                <button
                  onClick={() => setActiveTab('explorer')}
                  className="px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs"
                >
                  Bütün Nümunələrə Bax
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
});
