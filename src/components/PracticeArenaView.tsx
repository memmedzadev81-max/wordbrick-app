import React, { useState, useMemo, useCallback, useEffect } from 'react';
import {
  BookOpen,
  Link2,
  Headphones,
  ShieldAlert,
  Wand2,
  Volume2,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  ArrowRight,
  Play,
  Eye,
  Flame,
  Send,
} from 'lucide-react';
import { WordItem } from '../types';
import { speakText, playSound } from '../utils/audio';
import { updateCard, getTodayDateString } from '../utils/leitner';
import { addXP } from '../utils/gamification';
import { recordStudyActivity } from '../utils/activityTracker';
import confetti from 'canvas-confetti';

interface PracticeArenaViewProps {
  words: WordItem[];
  selectedWord?: WordItem;
  onUpdateWord: (word: WordItem) => void;
  soundEnabled: boolean;
  onXpEarned?: (amount: number) => void;
}

type ArenaTab = 'cloze' | 'collocation' | 'dictation' | 'clinic' | 'sentence_ai';

interface ClozeSegment {
  type: 'text' | 'blank';
  value: string; // text content or target word
  blankIndex?: number;
  wordObj?: WordItem;
}

function extractCollocationClue(w: WordItem): string {
  if (Array.isArray(w.collocations) && w.collocations.length > 0) {
    const first = w.collocations[0];
    const regex = new RegExp(`\\b${w.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'ig');
    const masked = first.replace(regex, '___').trim();
    if (masked !== first && masked.length > 3) {
      return masked;
    }
    return `${first} (${w.partOfSpeech || 'ifadə'})`;
  }
  if (Array.isArray(w.synonyms) && w.synonyms.length > 0) {
    return `Sinonim: ${w.synonyms.slice(0, 2).join(', ')}`;
  }
  if (w.example) {
    const regex = new RegExp(`\\b${w.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\w*`, 'ig');
    const masked = w.example.replace(regex, '_____');
    if (masked !== w.example) {
      return masked.length > 68 ? `${masked.slice(0, 65)}...` : masked;
    }
  }
  return `Məna: ${w.az}`;
}

function buildDeterministicClozeStory(pool: WordItem[], format: string): {
  title: string;
  storyWithPlaceholders: string;
  translationAz: string;
} {
  const picked = pool.slice(0, 6);
  if (picked.length === 0) {
    return {
      title: 'Gündəlik Mətn Məşqi',
      storyWithPlaceholders: 'Lüğət bazasına söz əlavə etdikdən sonra mətn yaradılacaq.',
      translationAz: '',
    };
  }

  const connectors = [
    'In our weekly review,',
    'Furthermore, the team noted that',
    'From a practical perspective,',
    'During the next sprint,',
    'Consequently,',
    'Finally, everyone agreed:',
  ];

  const sentencesEn: string[] = [];
  const sentencesAz: string[] = [];

  picked.forEach((w, idx) => {
    const baseEx = w.example || `We need to apply ${w.word} carefully in this project.`;
    const escaped = w.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`\\b${escaped}\\w*`, 'i');
    const replaced = regex.test(baseEx)
      ? baseEx.replace(regex, `{{${w.word}}}`)
      : `${connectors[idx % connectors.length]} "${`{{${w.word}}}`}" plays a key role.`;

    sentencesEn.push(replaced);
    sentencesAz.push(w.example_az || `${w.word} — ${w.az}`);
  });

  return {
    title: `${format}: Seçilmiş ${picked.length} Hədəf Sözlə Kontekst Mətni`,
    storyWithPlaceholders: sentencesEn.join(' '),
    translationAz: sentencesAz.join(' '),
  };
}

export const PracticeArenaView: React.FC<PracticeArenaViewProps> = React.memo(({
  words,
  selectedWord,
  onUpdateWord,
  soundEnabled,
  onXpEarned,
}) => {
  const [activeTab, setActiveTab] = useState<ArenaTab>('cloze');
  const todayStr = useMemo(() => getTodayDateString(), []);

  const rewardUser = useCallback(
    (xpAmount: number, wordsCount = 1) => {
      addXP(xpAmount);
      recordStudyActivity({ wordsStudied: wordsCount, xpEarned: xpAmount });
      if (onXpEarned) onXpEarned(xpAmount);
    },
    [onXpEarned]
  );

  const promoteOrDemoteWord = useCallback(
    (word: WordItem, isCorrect: boolean) => {
      onUpdateWord(updateCard(word, isCorrect));
    },
    [onUpdateWord]
  );

  // ============================================================================
  // TAB 1: CONTEXTUAL CLOZE STORY (Hekayə & Mətn İçi Boşluq Doldurma)
  // ============================================================================
  const [storySeed, setStorySeed] = useState(0);
  const [storyFormat, setStoryFormat] = useState<string>('Biznes E-poçtu');
  const [isGeneratingAiStory, setIsGeneratingAiStory] = useState(false);
  const [customAiStory, setCustomAiStory] = useState<{
    title: string;
    storyWithPlaceholders: string;
    translationAz: string;
  } | null>(null);
  const [activeBlankIdx, setActiveBlankIdx] = useState<number>(0);
  const [filledBlanks, setFilledBlanks] = useState<Record<number, string>>({});
  const [clozeChecked, setClozeChecked] = useState(false);
  const [showStoryTranslation, setShowStoryTranslation] = useState(false);

  const storyPool = useMemo(() => {
    const dueFirst = [...words].sort((a, b) => {
      const aDue = a.next_review <= todayStr ? 0 : 1;
      const bDue = b.next_review <= todayStr ? 0 : 1;
      if (aDue !== bDue) return aDue - bDue;
      return a.box - b.box;
    });
    const offset = (storySeed * 5) % Math.max(1, dueFirst.length);
    const rotated = [...dueFirst.slice(offset), ...dueFirst.slice(0, offset)];
    return rotated.slice(0, Math.min(6, rotated.length));
  }, [words, todayStr, storySeed]);

  const activeStoryData = useMemo(() => {
    if (customAiStory) return customAiStory;
    return buildDeterministicClozeStory(storyPool, storyFormat);
  }, [customAiStory, storyPool, storyFormat]);

  const { clozeSegments, blankTargets } = useMemo(() => {
    const raw = activeStoryData.storyWithPlaceholders;
    const regex = /\{\{([^}]+)\}\}/g;
    const segments: ClozeSegment[] = [];
    const targets: Array<{ index: number; answer: string; wordObj?: WordItem }> = [];

    let lastIdx = 0;
    let match: RegExpExecArray | null;
    let bIdx = 0;

    while ((match = regex.exec(raw)) !== null) {
      if (match.index > lastIdx) {
        segments.push({ type: 'text', value: raw.slice(lastIdx, match.index) });
      }
      const cleanAnswer = match[1].trim();
      const matchedWord =
        storyPool.find((w) => w.word.toLowerCase() === cleanAnswer.toLowerCase()) ||
        words.find((w) => w.word.toLowerCase() === cleanAnswer.toLowerCase());

      segments.push({
        type: 'blank',
        value: cleanAnswer,
        blankIndex: bIdx,
        wordObj: matchedWord,
      });
      targets.push({ index: bIdx, answer: cleanAnswer, wordObj: matchedWord });
      bIdx++;
      lastIdx = match.index + match[0].length;
    }

    if (lastIdx < raw.length) {
      segments.push({ type: 'text', value: raw.slice(lastIdx) });
    }

    return { clozeSegments: segments, blankTargets: targets };
  }, [activeStoryData.storyWithPlaceholders, storyPool, words]);

  const shuffledClozeBank = useMemo(() => {
    const list = blankTargets.map((t) => t.answer);
    return [...list].sort((a, b) => a.localeCompare(b));
  }, [blankTargets]);

  const resetClozeRound = useCallback((nextSeed?: boolean) => {
    setFilledBlanks({});
    setClozeChecked(false);
    setActiveBlankIdx(0);
    setShowStoryTranslation(false);
    setCustomAiStory(null);
    if (nextSeed) setStorySeed((s) => s + 1);
  }, []);

  const handleGenerateAiClozeStory = useCallback(async () => {
    if (storyPool.length < 3 || isGeneratingAiStory) return;
    setIsGeneratingAiStory(true);
    try {
      const res = await fetch('/api/gemini/cloze-story', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          words: storyPool.map((w) => ({ word: w.word, az: w.az })),
          format: storyFormat,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success && data.storyWithPlaceholders) {
        setCustomAiStory({
          title: data.title || storyFormat,
          storyWithPlaceholders: data.storyWithPlaceholders,
          translationAz: data.translationAz || '',
        });
        setFilledBlanks({});
        setClozeChecked(false);
        setActiveBlankIdx(0);
      }
    } catch {
      // Fallback stays active seamlessly
    } finally {
      setIsGeneratingAiStory(false);
    }
  }, [storyPool, storyFormat, isGeneratingAiStory]);

  const handlePickBankWord = useCallback(
    (wordStr: string) => {
      if (clozeChecked || blankTargets.length === 0) return;
      setFilledBlanks((prev) => {
        const next = { ...prev, [activeBlankIdx]: wordStr };
        // Advance to next empty blank automatically
        for (let i = 0; i < blankTargets.length; i++) {
          const candidate = (activeBlankIdx + 1 + i) % blankTargets.length;
          if (!next[candidate]) {
            setActiveBlankIdx(candidate);
            break;
          }
        }
        return next;
      });
    },
    [clozeChecked, blankTargets.length, activeBlankIdx]
  );

  const handleCheckCloze = useCallback(() => {
    if (blankTargets.length === 0 || clozeChecked) return;
    setClozeChecked(true);
    let correctCount = 0;
    blankTargets.forEach((t) => {
      const chosen = (filledBlanks[t.index] || '').toLowerCase();
      const isOk = chosen === t.answer.toLowerCase();
      if (isOk) correctCount++;
      if (t.wordObj) {
        promoteOrDemoteWord(t.wordObj, isOk);
      }
    });

    if (correctCount === blankTargets.length) {
      if (soundEnabled) playSound('fanfare');
      confetti({ particleCount: 70, spread: 65, origin: { y: 0.6 } });
      rewardUser(25, correctCount);
    } else if (correctCount > 0) {
      if (soundEnabled) playSound('correct');
      rewardUser(correctCount * 4, correctCount);
    } else if (soundEnabled) {
      playSound('wrong');
    }
  }, [blankTargets, clozeChecked, filledBlanks, promoteOrDemoteWord, rewardUser, soundEnabled]);

  // ============================================================================
  // TAB 2: COLLOCATION & SYNONYM MATCH (Kollokasiya & Sinonim Cütləşdirmə)
  // ============================================================================
  const [matchSeed, setMatchSeed] = useState(0);
  const [selectedLeftId, setSelectedLeftId] = useState<number | null>(null);
  const [matchedIds, setMatchedIds] = useState<number[]>([]);
  const [wrongFlashPair, setWrongFlashPair] = useState<{ left: number; right: number } | null>(null);
  const [matchCombo, setMatchCombo] = useState(0);
  const [matchMistakes, setMatchMistakes] = useState(0);

  const matchPairs = useMemo(() => {
    const offset = (matchSeed * 6) % Math.max(1, words.length);
    const rotated = [...words.slice(offset), ...words.slice(0, offset)];
    const chosen = rotated.slice(0, Math.min(6, rotated.length));
    return chosen.map((w) => ({
      id: w.id,
      wordObj: w,
      word: w.word,
      az: w.az,
      clue: extractCollocationClue(w),
    }));
  }, [words, matchSeed]);

  const shuffledRightClues = useMemo(() => {
    return [...matchPairs].sort((a, b) => {
      const ha = (a.id * 37 + matchSeed * 13) % 101;
      const hb = (b.id * 37 + matchSeed * 13) % 101;
      return ha - hb;
    });
  }, [matchPairs, matchSeed]);

  const handleSelectClueRight = useCallback(
    (rightId: number) => {
      if (selectedLeftId === null || matchedIds.includes(rightId)) return;
      const pair = matchPairs.find((p) => p.id === selectedLeftId);
      if (!pair) return;

      if (selectedLeftId === rightId) {
        const nextMatched = [...matchedIds, rightId];
        setMatchedIds(nextMatched);
        setSelectedLeftId(null);
        setMatchCombo((c) => c + 1);
        if (soundEnabled) {
          playSound('correct');
          speakText(pair.word);
        }
        promoteOrDemoteWord(pair.wordObj, true);

        if (nextMatched.length === matchPairs.length) {
          confetti({ particleCount: 65, spread: 70, origin: { y: 0.6 } });
          rewardUser(25, matchPairs.length);
        } else {
          rewardUser(5, 1);
        }
      } else {
        setMatchCombo(0);
        setMatchMistakes((m) => m + 1);
        setWrongFlashPair({ left: selectedLeftId, right: rightId });
        if (soundEnabled) playSound('wrong');
        promoteOrDemoteWord(pair.wordObj, false);
        window.setTimeout(() => {
          setWrongFlashPair(null);
          setSelectedLeftId(null);
        }, 550);
      }
    },
    [selectedLeftId, matchedIds, matchPairs, soundEnabled, promoteOrDemoteWord, rewardUser]
  );

  const handleResetCollocationRound = useCallback(() => {
    setMatchedIds([]);
    setSelectedLeftId(null);
    setMatchCombo(0);
    setMatchMistakes(0);
    setMatchSeed((s) => s + 1);
  }, []);

  // ============================================================================
  // TAB 3: LISTENING DICTATION (Səsdən Yazıya Diktor Məşqi)
  // ============================================================================
  const [dictationMode, setDictationMode] = useState<'word' | 'sentence'>('word');
  const [dictationIdx, setDictationIdx] = useState(0);
  const [dictationInput, setDictationInput] = useState('');
  const [dictationSubmitted, setDictationSubmitted] = useState(false);
  const [dictationHintShown, setDictationHintShown] = useState(false);

  const dictationWord = useMemo(() => {
    if (words.length === 0) return null;
    if (dictationIdx === 0 && selectedWord) return selectedWord;
    return words[dictationIdx % words.length];
  }, [words, dictationIdx, selectedWord]);

  const dictationTargetText = useMemo(() => {
    if (!dictationWord) return '';
    if (dictationMode === 'word') return dictationWord.word;
    return dictationWord.example || dictationWord.word;
  }, [dictationWord, dictationMode]);

  const playDictationAudio = useCallback(
    (slow = false) => {
      if (!dictationTargetText) return;
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(dictationTargetText);
        utter.lang = 'en-US';
        utter.rate = slow ? 0.68 : 0.96;
        window.speechSynthesis.speak(utter);
      } else {
        speakText(dictationTargetText);
      }
    },
    [dictationTargetText]
  );

  const normalizeDictation = (str: string) =>
    str
      .toLowerCase()
      .replace(/[.,!?;:"'()\-]/g, '')
      .replace(/\s+/g, ' ')
      .trim();

  const isDictationExact =
    dictationSubmitted &&
    normalizeDictation(dictationInput) === normalizeDictation(dictationTargetText);

  const handleCheckDictation = useCallback(
    (e?: React.FormEvent) => {
      if (e) e.preventDefault();
      if (!dictationWord || !dictationInput.trim() || dictationSubmitted) return;
      const isOk =
        normalizeDictation(dictationInput) === normalizeDictation(dictationTargetText);
      setDictationSubmitted(true);
      promoteOrDemoteWord(dictationWord, isOk);
      if (isOk) {
        if (soundEnabled) playSound('correct');
        rewardUser(dictationMode === 'sentence' ? 15 : 10, 1);
      } else if (soundEnabled) {
        playSound('wrong');
      }
    },
    [
      dictationWord,
      dictationInput,
      dictationSubmitted,
      dictationTargetText,
      promoteOrDemoteWord,
      soundEnabled,
      rewardUser,
      dictationMode,
    ]
  );

  const handleNextDictation = useCallback(() => {
    setDictationIdx((i) => i + 1);
    setDictationInput('');
    setDictationSubmitted(false);
    setDictationHintShown(false);
  }, []);

  // ============================================================================
  // TAB 4: MISTAKE CLINIC (Səhv Bankı & "Zəif Həlqə" 3/3 Marafonu)
  // ============================================================================
  const [clinicStreaks, setClinicStreaks] = useState<Record<number, number>>({});
  const [graduatedIds, setGraduatedIds] = useState<number[]>([]);
  const [clinicCursor, setClinicCursor] = useState(0);
  const [clinicAnswer, setClinicAnswer] = useState('');
  const [clinicFeedback, setClinicFeedback] = useState<{
    ok: boolean;
    expected: string;
  } | null>(null);

  const clinicQueue = useMemo(() => {
    const errorWords = words
      .filter((w) => (w.wrong || 0) > 0 && !graduatedIds.includes(w.id))
      .sort((a, b) => b.wrong - a.wrong);

    if (errorWords.length > 0) return errorWords;

    return words
      .filter((w) => w.box <= 2 && !graduatedIds.includes(w.id))
      .slice(0, 10);
  }, [words, graduatedIds]);

  const currentClinicWord =
    clinicQueue.length > 0 ? clinicQueue[clinicCursor % clinicQueue.length] : null;

  const currentClinicStreak = currentClinicWord ? clinicStreaks[currentClinicWord.id] || 0 : 0;

  // Stage 0 -> Multiple choice meaning, Stage 1 -> Choose English from Az, Stage 2 -> Type exact English word
  const clinicOptions = useMemo(() => {
    if (!currentClinicWord) return [];
    const distractors = words
      .filter((w) => w.id !== currentClinicWord.id)
      .sort((a, b) => ((a.id * 19 + clinicCursor * 7) % 53) - ((b.id * 19 + clinicCursor * 7) % 53))
      .slice(0, 3);

    if (currentClinicStreak === 0) {
      return [currentClinicWord.az, ...distractors.map((d) => d.az)].sort((a, b) =>
        a.localeCompare(b)
      );
    }
    return [currentClinicWord.word, ...distractors.map((d) => d.word)].sort((a, b) =>
      a.localeCompare(b)
    );
  }, [currentClinicWord, currentClinicStreak, words, clinicCursor]);

  const submitClinicAttempt = useCallback(
    (userVal: string) => {
      if (!currentClinicWord || clinicFeedback) return;
      const expected =
        currentClinicStreak === 0 ? currentClinicWord.az : currentClinicWord.word;
      const isOk = userVal.trim().toLowerCase() === expected.trim().toLowerCase();

      setClinicFeedback({ ok: isOk, expected });

      if (isOk) {
        const nextStreak = currentClinicStreak + 1;
        if (soundEnabled) {
          playSound('correct');
          speakText(currentClinicWord.word);
        }
        if (nextStreak >= 3) {
          promoteOrDemoteWord(currentClinicWord, true);
          rewardUser(20, 1);
          confetti({ particleCount: 55, spread: 60, origin: { y: 0.65 } });
        } else {
          rewardUser(5, 0);
        }
        setClinicStreaks((prev) => ({ ...prev, [currentClinicWord.id]: nextStreak }));
      } else {
        if (soundEnabled) playSound('wrong');
        setClinicStreaks((prev) => ({ ...prev, [currentClinicWord.id]: 0 }));
      }
    },
    [currentClinicWord, clinicFeedback, currentClinicStreak, soundEnabled, promoteOrDemoteWord, rewardUser]
  );

  const advanceClinicNext = useCallback(() => {
    if (currentClinicWord && (clinicStreaks[currentClinicWord.id] || 0) >= 3) {
      setGraduatedIds((prev) => [...prev, currentClinicWord.id]);
    } else {
      setClinicCursor((c) => c + 1);
    }
    setClinicAnswer('');
    setClinicFeedback(null);
  }, [currentClinicWord, clinicStreaks]);

  // ============================================================================
  // TAB 5: AI SENTENCE FEEDBACK (AI Cümlə və Üslub Yoxlayıcı)
  // ============================================================================
  const [aiSentenceInput, setAiSentenceInput] = useState('');
  const [aiTargetWordOpt, setAiTargetWordOpt] = useState<string>(
    selectedWord?.word || words[0]?.word || ''
  );
  const [isCheckingSentence, setIsCheckingSentence] = useState(false);
  const [sentenceFeedbackRes, setSentenceFeedbackRes] = useState<{
    isFallback?: boolean;
    grammarScore: number;
    isNatural: boolean;
    correctedSentence: string;
    naturalSpokenVariant: string;
    businessVariant: string;
    academicVariant: string;
    translationAz: string;
    keyFixes: string[];
  } | null>(null);
  const [sentenceError, setSentenceError] = useState<string | null>(null);

  useEffect(() => {
    if (selectedWord?.word) {
      setAiTargetWordOpt(selectedWord.word);
    }
  }, [selectedWord]);

  const handleAnalyzeSentence = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!aiSentenceInput.trim() || isCheckingSentence) return;
      setIsCheckingSentence(true);
      setSentenceError(null);
      try {
        const res = await fetch('/api/gemini/sentence-feedback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sentence: aiSentenceInput.trim(),
            targetWord: aiTargetWordOpt.trim() || undefined,
          }),
        });
        const data = await res.json();
        if (res.ok && data.success) {
          setSentenceFeedbackRes(data);
          rewardUser(15, 1);
          if (soundEnabled) playSound('correct');
        } else {
          setSentenceError(data.error || 'Cümlə yoxlanıla bilmədi.');
        }
      } catch {
        setSentenceError('Serverlə əlaqə xətası baş verdi.');
      } finally {
        setIsCheckingSentence(false);
      }
    },
    [aiSentenceInput, aiTargetWordOpt, isCheckingSentence, rewardUser, soundEnabled]
  );

  const arenaTabs: Array<{
    id: ArenaTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'cloze', label: 'Hekayə & Boşluq', icon: BookOpen },
    { id: 'collocation', label: 'Kollokasiya Cütləşdir', icon: Link2 },
    { id: 'dictation', label: 'Səsdən Yazıya (Diktor)', icon: Headphones },
    { id: 'clinic', label: 'Səhv Bankı (3/3)', icon: ShieldAlert },
    { id: 'sentence_ai', label: 'AI Cümlə Yoxlayıcı', icon: Wand2 },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      {/* Header & Segmented Tab Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-800">
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            Yaddaş Laboratoriyası və Praktiki Məşqlər
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Sözləri tək əzbərləmək əvəzinə hekayə, kollokasiya, eşitmə diktatoru, səhv marafonu və üslub analizi ilə qalıcı yaddaşa köçürün.
          </p>
        </div>

        <div
          role="tablist"
          className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-xl overflow-x-auto no-scrollbar"
        >
          {arenaTabs.map((t) => {
            const Icon = t.icon;
            const isActive = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* =================================================================== */}
      {/* 1. CONTEXTUAL CLOZE STORY                                           */}
      {/* =================================================================== */}
      {activeTab === 'cloze' && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800">
            <div className="space-y-0.5">
              <h2 className="text-base sm:text-lg font-bold text-white">
                {activeStoryData.title}
              </h2>
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span>Boşluğa klikləyin və aşağıdakı bankdan uyğun sözü seçin</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {Object.keys(filledBlanks).length} / {blankTargets.length} doldurulub
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={storyFormat}
                onChange={(e) => {
                  setStoryFormat(e.target.value);
                  setCustomAiStory(null);
                }}
                aria-label="Mətn formatı"
                className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
              >
                <option value="Biznes E-poçtu">Biznes E-poçtu</option>
                <option value="Analitika Hesabatı">Analitika Hesabatı</option>
                <option value="Qısa Hekayə">Qısa Hekayə</option>
                <option value="Akademik Xülasə">Akademik Xülasə</option>
              </select>

              <button
                type="button"
                onClick={handleGenerateAiClozeStory}
                disabled={isGeneratingAiStory}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-amber-400 border border-slate-700 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>{isGeneratingAiStory ? 'Yaradılır...' : 'AI ilə Yeni Hekayə'}</span>
              </button>

              <button
                type="button"
                onClick={() => resetClozeRound(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 text-xs font-medium text-slate-300 border border-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Digər Sözlər</span>
              </button>
            </div>
          </div>

          {/* Interactive Story Passage */}
          <div className="text-sm sm:text-base text-slate-200 leading-loose bg-slate-950/60 border border-slate-800 rounded-xl p-5">
            {clozeSegments.map((seg, i) => {
              if (seg.type === 'text') {
                return <span key={i}>{seg.value}</span>;
              }
              const bIdx = seg.blankIndex ?? 0;
              const userChoice = filledBlanks[bIdx];
              const isSelected = activeBlankIdx === bIdx && !clozeChecked;
              const isRight =
                clozeChecked &&
                userChoice &&
                userChoice.toLowerCase() === seg.value.toLowerCase();
              const isWrong = clozeChecked && !isRight;

              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => !clozeChecked && setActiveBlankIdx(bIdx)}
                  className={`mx-1 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md font-mono text-xs sm:text-sm font-semibold border transition-colors align-baseline ${
                    isRight
                      ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                      : isWrong
                      ? 'bg-rose-500/15 border-rose-500/50 text-rose-300'
                      : isSelected
                      ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                      : userChoice
                      ? 'bg-slate-800 border-slate-600 text-white'
                      : 'bg-slate-900 border-dashed border-slate-600 text-slate-400'
                  }`}
                >
                  <span>
                    {userChoice ? userChoice : `[#${bIdx + 1}]`}
                  </span>
                  {isWrong && (
                    <span className="text-emerald-400 ml-1">→ {seg.value}</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Word Bank + Meaning Hints */}
          <div className="space-y-3">
            <div className="text-xs font-semibold text-slate-400">
              Söz Bankı (klikləyərək seçilmiş #{activeBlankIdx + 1} boşluğuna yerləşdirin):
            </div>
            <div className="flex flex-wrap gap-2">
              {shuffledClozeBank.map((wordStr) => {
                const isUsed = Object.values(filledBlanks).some(
                  (v) => v.toLowerCase() === wordStr.toLowerCase()
                );
                const wordMeta = storyPool.find(
                  (w) => w.word.toLowerCase() === wordStr.toLowerCase()
                );
                return (
                  <button
                    key={wordStr}
                    type="button"
                    disabled={clozeChecked}
                    onClick={() => handlePickBankWord(wordStr)}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                      isUsed
                        ? 'bg-slate-950 border-slate-800 text-slate-500'
                        : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-white'
                    }`}
                  >
                    <span>{wordStr}</span>
                    {wordMeta && (
                      <span className="text-slate-400 font-normal">({wordMeta.az})</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {showStoryTranslation && activeStoryData.translationAz && (
            <div className="pt-4 border-t border-slate-800 text-xs sm:text-sm text-slate-300 leading-relaxed">
              <span className="font-semibold text-amber-400 mr-2">Tərcümə:</span>
              {activeStoryData.translationAz}
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  speakText(
                    activeStoryData.storyWithPlaceholders.replace(/\{\{([^}]+)\}\}/g, '$1')
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 border border-slate-700 transition-colors whitespace-nowrap shrink-0"
              >
                <Volume2 className="w-3.5 h-3.5 text-sky-400" />
                <span>Tam Mətni Dinlə</span>
              </button>

              <button
                type="button"
                onClick={() => setShowStoryTranslation((s) => !s)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 text-xs font-medium text-slate-300 border border-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{showStoryTranslation ? 'Tərcüməni Gizlət' : 'Tərcüməyə Bax'}</span>
              </button>
            </div>

            {!clozeChecked ? (
              <button
                type="button"
                onClick={handleCheckCloze}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap shrink-0"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Cavabları Yoxla</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => resetClozeRound(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap shrink-0"
              >
                <span>Növbəti Hekayəyə Keç</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* 2. COLLOCATION & SYNONYM MATCH                                      */}
      {/* =================================================================== */}
      {activeTab === 'collocation' && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800">
            <div className="space-y-0.5">
              <h2 className="text-base sm:text-lg font-bold text-white">
                Kollokasiya və Kontekst Cütləşdirmə
              </h2>
              <p className="text-xs text-slate-400">
                Soldan hədəf sözü seçin, sağdan isə onun işləndiyi sabit ifadəni və ya sinonimini tapın.
              </p>
            </div>

            <div className="flex items-center gap-4 text-xs font-mono tabular-nums">
              <span className="text-amber-400 flex items-center gap-1">
                <Flame className="w-3.5 h-3.5" /> Kombo: {matchCombo}x
              </span>
              <span className="text-slate-400">
                Tapıldı: {matchedIds.length}/{matchPairs.length}
              </span>
              <span className="text-rose-400">Səhv: {matchMistakes}</span>
              <button
                type="button"
                onClick={handleResetCollocationRound}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-sans font-semibold border border-slate-700 transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Yeni Dəst</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Left Column: Words */}
            <div className="space-y-2.5">
              <div className="text-xs font-semibold text-slate-400 pb-1">
                1. Hədəf Sözlər
              </div>
              {matchPairs.map((item) => {
                const isDone = matchedIds.includes(item.id);
                const isSelected = selectedLeftId === item.id;
                const isWrong = wrongFlashPair?.left === item.id;

                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={isDone}
                    onClick={() => setSelectedLeftId(item.id)}
                    className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border text-left transition-colors ${
                      isDone
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300 opacity-60'
                        : isWrong
                        ? 'bg-rose-500/20 border-rose-500 text-rose-200'
                        : isSelected
                        ? 'bg-amber-500/15 border-amber-400 text-white'
                        : 'bg-slate-950/80 border-slate-800 hover:border-slate-700 text-slate-100'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-bold">{item.word}</div>
                      <div className="text-xs text-slate-400">{item.az}</div>
                    </div>
                    {isDone && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
                  </button>
                );
              })}
            </div>

            {/* Right Column: Collocations & Contextual Expressions */}
            <div className="space-y-2.5">
              <div className="text-xs font-semibold text-slate-400 pb-1">
                2. Sabit Birləşmə / Sinonim / Kontekst İfadəsi
              </div>
              {shuffledRightClues.map((item) => {
                const isDone = matchedIds.includes(item.id);
                const isWrong = wrongFlashPair?.right === item.id;

                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={isDone || selectedLeftId === null}
                    onClick={() => handleSelectClueRight(item.id)}
                    className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border text-left transition-colors min-h-[58px] ${
                      isDone
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300 opacity-60'
                        : isWrong
                        ? 'bg-rose-500/20 border-rose-500 text-rose-200'
                        : selectedLeftId !== null
                        ? 'bg-slate-950 border-slate-700 hover:border-sky-400 text-slate-200 cursor-pointer'
                        : 'bg-slate-950/50 border-slate-800 text-slate-400'
                    }`}
                  >
                    <span className="text-xs sm:text-sm leading-snug">{item.clue}</span>
                    {isDone && (
                      <span className="text-xs font-mono text-emerald-400 ml-2 shrink-0">
                        {item.word}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* 3. LISTENING DICTATION                                              */}
      {/* =================================================================== */}
      {activeTab === 'dictation' && dictationWord && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800">
            <div className="space-y-0.5">
              <h2 className="text-base sm:text-lg font-bold text-white">
                Səsdən Yazıya Diktor Məşqi (Listening & Spelling)
              </h2>
              <p className="text-xs text-slate-400">
                Səsi dinləyin və eşitdiyiniz ifadəni hərfbəhərf dəqiq yazın.
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => {
                  setDictationMode('word');
                  setDictationInput('');
                  setDictationSubmitted(false);
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  dictationMode === 'word'
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Tək Söz
              </button>
              <button
                type="button"
                onClick={() => {
                  setDictationMode('sentence');
                  setDictationInput('');
                  setDictationSubmitted(false);
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  dictationMode === 'sentence'
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Tam Cümlə
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-slate-950/70 border border-slate-800 rounded-xl p-5">
            <div className="space-y-1 text-center sm:text-left">
              <div className="text-xs text-slate-400">Azərbaycanca məna ipucu:</div>
              <div className="text-base font-semibold text-amber-400">
                {dictationMode === 'word'
                  ? dictationWord.az
                  : dictationWord.example_az || dictationWord.az}
              </div>
              {dictationHintShown && (
                <div className="text-xs font-mono text-sky-400 pt-1">
                  Başlanğıc ipucu: &quot;{dictationTargetText.slice(0, Math.max(2, Math.ceil(dictationTargetText.length * 0.3)))}...&quot; ({dictationTargetText.length} simvol)
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => playDictationAudio(false)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap shrink-0"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Normal Dinlə (1.0x)</span>
              </button>
              <button
                type="button"
                onClick={() => playDictationAudio(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition-colors whitespace-nowrap shrink-0"
              >
                <Volume2 className="w-3.5 h-3.5 text-amber-400" />
                <span>Yavaş (0.7x)</span>
              </button>
            </div>
          </div>

          <form onSubmit={handleCheckDictation} className="space-y-4">
            <input
              type="text"
              value={dictationInput}
              onChange={(e) => setDictationInput(e.target.value)}
              disabled={dictationSubmitted}
              placeholder={
                dictationMode === 'word'
                  ? 'Eşitdiyiniz ingilis sözünü yazın...'
                  : 'Eşitdiyiniz ingilis cümləsini tam yazın...'
              }
              className="w-full bg-slate-950 border border-slate-800 focus:border-sky-500 rounded-xl px-4 py-3.5 text-sm sm:text-base text-white font-mono focus:outline-none"
            />

            {dictationSubmitted && (
              <div className="p-4 rounded-xl border border-slate-800 bg-slate-950 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold">
                  {isDictationExact ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      <span className="text-emerald-400">Tam dəqiq yazılış!</span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="w-4 h-4 text-rose-400" />
                      <span className="text-rose-400">Hərf fərqlərinə diqqət yetirin:</span>
                    </>
                  )}
                </div>

                {/* Character-by-character comparison */}
                <div className="font-mono text-sm tracking-wide flex flex-wrap gap-0.5 pt-1">
                  {dictationTargetText.split('').map((ch, idx) => {
                    const typedChar = dictationInput[idx] || '';
                    const match = typedChar.toLowerCase() === ch.toLowerCase();
                    return (
                      <span
                        key={idx}
                        className={
                          match
                            ? 'text-emerald-400'
                            : 'text-rose-400 underline decoration-rose-500 font-bold'
                        }
                      >
                        {ch === ' ' ? '\u00A0' : ch}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setDictationHintShown(true)}
                className="text-xs font-medium text-slate-400 hover:text-white transition-colors"
              >
                İpucu göstər (ilk hərflər)
              </button>

              {!dictationSubmitted ? (
                <button
                  type="submit"
                  disabled={!dictationInput.trim()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Yazılışı Yoxla</span>
                  <CheckCircle2 className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleNextDictation}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Növbəti Diktor Sözü</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      {/* =================================================================== */}
      {/* 4. MISTAKE CLINIC (Səhv Bankı & "Zəif Həlqə" 3/3 Marafonu)          */}
      {/* =================================================================== */}
      {activeTab === 'clinic' && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800">
            <div className="space-y-0.5">
              <h2 className="text-base sm:text-lg font-bold text-white">
                Səhv Bankı — &quot;Zəif Həlqə&quot; 3/3 Təmizləmə Marafonu
              </h2>
              <p className="text-xs text-slate-400">
                Söz yalnız ardıcıl 3 mərhələdə (Məna → Əks Tərcümə → Hərfbəhərf Yazılış) düz tapıldıqda klinikadan məzun olur.
              </p>
            </div>

            <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-slate-300">
              <span>Növbədə: {clinicQueue.length} söz</span>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-400">Məzun oldu: {graduatedIds.length}</span>
            </div>
          </div>

          {currentClinicWord ? (
            <div className="space-y-6">
              {/* Word Header & 3-Step Mastery Progress */}
              <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-950/70 border border-slate-800 rounded-xl p-5">
                <div className="space-y-1">
                  <div className="text-xs text-slate-400 font-mono tabular-nums">
                    Tarixi səhv sayı: {currentClinicWord.wrong} · Qutu {currentClinicWord.box}
                  </div>
                  <div className="text-lg sm:text-xl font-bold text-white">
                    {currentClinicStreak === 0 ? (
                      <span className="inline-flex items-center gap-2">
                        <span>{currentClinicWord.word}</span>
                        <button
                          type="button"
                          onClick={() => speakText(currentClinicWord.word)}
                          className="text-sky-400 hover:text-sky-300"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                      </span>
                    ) : (
                      <span className="text-amber-400">{currentClinicWord.az}</span>
                    )}
                  </div>
                </div>

                {/* 3 Consecutive Correct Indicator */}
                <div className="flex items-center gap-2">
                  {[1, 2, 3].map((step) => (
                    <div
                      key={step}
                      className={`px-3 py-1.5 rounded-lg text-xs font-mono tabular-nums border ${
                        currentClinicStreak >= step
                          ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300 font-bold'
                          : 'bg-slate-900 border-slate-800 text-slate-500'
                      }`}
                    >
                      Mərhələ {step}/3
                    </div>
                  ))}
                </div>
              </div>

              {/* Stage Interaction */}
              {currentClinicStreak < 2 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {clinicOptions.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      disabled={!!clinicFeedback}
                      onClick={() => submitClinicAttempt(opt)}
                      className="px-4 py-3.5 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 text-left text-sm font-medium text-slate-100 transition-colors"
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    submitClinicAttempt(clinicAnswer);
                  }}
                  className="flex flex-col sm:flex-row gap-3"
                >
                  <input
                    type="text"
                    value={clinicAnswer}
                    onChange={(e) => setClinicAnswer(e.target.value)}
                    disabled={!!clinicFeedback}
                    placeholder="Son mərhələ (3/3): İngilis sözünü dəqiq yazın..."
                    className="flex-1 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl px-4 py-3 text-sm text-white font-mono focus:outline-none"
                  />
                  {!clinicFeedback && (
                    <button
                      type="submit"
                      disabled={!clinicAnswer.trim()}
                      className="px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap shrink-0"
                    >
                      Təsdiqlə (3/3)
                    </button>
                  )}
                </form>
              )}

              {clinicFeedback && (
                <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-800">
                  <div className="flex items-center gap-2 text-xs sm:text-sm">
                    {clinicFeedback.ok ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span className="text-emerald-300 font-semibold">
                          {(clinicStreaks[currentClinicWord.id] || 0) >= 3
                            ? `"${currentClinicWord.word}" 3/3 tamamlandı və növbəti qutuya yüksəldi!`
                            : 'Düzgündür! Ardıcıl seriya davam edir.'}
                        </span>
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                        <span className="text-rose-300">
                          Səhv cavab — seriya 0/3-ə sıfırlandı. Düzgün cavab:{' '}
                          <strong className="font-mono">{clinicFeedback.expected}</strong>
                        </span>
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={advanceClinicNext}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold border border-slate-700 transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Davam Et</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="py-10 text-center space-y-3">
              <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
              <h3 className="text-base font-bold text-white">
                Təbriklər! Səhv Bankındakı bütün sözləri təmizlədiniz.
              </h3>
              <button
                type="button"
                onClick={() => {
                  setGraduatedIds([]);
                  setClinicStreaks({});
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white border border-slate-700"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Yenidən Başlat</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* 5. AI SENTENCE FEEDBACK (AI Cümlə & Üslub Yoxlayıcı)                */}
      {/* =================================================================== */}
      {activeTab === 'sentence_ai' && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 space-y-6">
          <div className="space-y-1 pb-4 border-b border-slate-800">
            <h2 className="text-base sm:text-lg font-bold text-white">
              AI Cümlə Yoxlayıcı — Qrammatika, Business və Academic (C1) Üslub Təkmilləşdirici
            </h2>
            <p className="text-xs text-slate-400">
              Öz qurduğunuz ingiliscə cümləni daxil edin — sistem qrammatikanı yoxlayır və həm Gündəlik, həm İşgüzar, həm də Akademik alternativlərini göstərir.
            </p>
          </div>

          <form onSubmit={handleAnalyzeSentence} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div className="md:col-span-1 space-y-1">
                <label className="text-xs font-medium text-slate-400">
                  Hədəf söz (istəyə bağlı)
                </label>
                <input
                  type="text"
                  value={aiTargetWordOpt}
                  onChange={(e) => setAiTargetWordOpt(e.target.value)}
                  placeholder="məs: mitigate"
                  className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white focus:outline-none"
                />
              </div>

              <div className="md:col-span-3 space-y-1">
                <label className="text-xs font-medium text-slate-400">
                  Yoxlanılacaq İngilis cümləniz
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={aiSentenceInput}
                    onChange={(e) => setAiSentenceInput(e.target.value)}
                    placeholder="Məsələn: We need mitigate financial risks before launch new product..."
                    className="flex-1 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={isCheckingSentence || !aiSentenceInput.trim()}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{isCheckingSentence ? 'Yoxlanılır...' : 'AI ilə Yoxla'}</span>
                  </button>
                </div>
              </div>
            </div>
          </form>

          {sentenceError && (
            <div className="flex items-center gap-2 text-xs text-rose-400">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{sentenceError}</span>
            </div>
          )}

          {sentenceFeedbackRes && (
            <div className="space-y-5 pt-4 border-t border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-semibold">
                  {sentenceFeedbackRes.isFallback ? (
                    <AlertTriangle className="w-4 h-4 text-amber-400" />
                  ) : sentenceFeedbackRes.isNatural ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-400" />
                  )}
                  <span className="text-white">
                    {sentenceFeedbackRes.isFallback
                      ? 'AI yoxlaması aparılmadı (Gemini açarı qurulmayıb)'
                      : sentenceFeedbackRes.isNatural
                      ? 'Cümlə təbii və aydın səslənir'
                      : 'Cümlədə üslub və ya qrammatika düzəlişi tövsiyə olunur'}
                  </span>
                </div>

                <span className="font-mono tabular-nums text-xs font-bold text-emerald-400">
                  Dəqiqlik və Təbiilik: {sentenceFeedbackRes.isFallback ? '—' : sentenceFeedbackRes.grammarScore}/100
                </span>
              </div>

              {/* 3 Register Variants */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                  {
                    label: 'Təbii Danışıq (Native Spoken)',
                    text: sentenceFeedbackRes.naturalSpokenVariant,
                  },
                  {
                    label: 'İşgüzar Üslub (Business)',
                    text: sentenceFeedbackRes.businessVariant,
                  },
                  {
                    label: 'Akademik Üslub (IELTS / C1)',
                    text: sentenceFeedbackRes.academicVariant,
                  },
                ].map((variant) => (
                  <div
                    key={variant.label}
                    className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 flex flex-col justify-between space-y-3"
                  >
                    <div className="space-y-1.5">
                      <div className="text-xs font-semibold text-sky-400">{variant.label}</div>
                      <p className="text-xs sm:text-sm text-slate-100 leading-relaxed">
                        {variant.text}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => speakText(variant.text)}
                      className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors self-start"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Dinlə</span>
                    </button>
                  </div>
                ))}
              </div>

              <div className="space-y-2 pt-3 border-t border-slate-800 text-xs text-slate-300">
                <div>
                  <span className="font-semibold text-amber-400 mr-2">Düzəldilmiş tərcümə:</span>
                  {sentenceFeedbackRes.translationAz}
                </div>
                {Array.isArray(sentenceFeedbackRes.keyFixes) &&
                  sentenceFeedbackRes.keyFixes.length > 0 && (
                    <ul className="list-disc list-inside space-y-1 text-slate-400 pt-1">
                      {sentenceFeedbackRes.keyFixes.map((fix, i) => (
                        <li key={i}>{fix}</li>
                      ))}
                    </ul>
                  )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
});

PracticeArenaView.displayName = 'PracticeArenaView';
