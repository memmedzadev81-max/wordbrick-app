import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { WordItem } from '../types';
import { INITIAL_WORDS } from '../data/initialWords';
import { getTodayDateString } from './leitner';
import { ensureWordHasTags } from './tags';

export const WORDS_STORAGE_KEY = 'wordbrick_words_v1';
const GRAMMAR_SEED_APPLIED_KEY = 'wordbrick_grammar_seed_v1';
const TAGS_SEED_APPLIED_KEY = 'wordbrick_tags_seed_v1';
const VOCAB_EXPANSION_V2_KEY = 'wordbrick_vocab_expansion_v2';

/**
 * localStorage-dan sözləri təhlükəsiz şəkildə oxuyur və doğrulayır.
 */
export function readWordsFromStorage(): { words: WordItem[]; rawSnapshot: string | null } {
  try {
    const raw = localStorage.getItem(WORDS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        let workingList: WordItem[] = parsed;
        let mutated = false;

        const seedApplied = localStorage.getItem(GRAMMAR_SEED_APPLIED_KEY);
        if (!seedApplied) {
          const existingKeys = new Set(
            workingList.map((w: WordItem) => String(w.word || '').trim().toLowerCase())
          );
          let maxId = workingList.reduce((m: number, w: WordItem) => Math.max(m, w.id || 0), 0);
          const additions: WordItem[] = [];
          for (const seedWord of INITIAL_WORDS) {
            if (
              (seedWord.partOfSpeech === 'adv' ||
                seedWord.partOfSpeech === 'phrase' ||
                seedWord.partOfSpeech === 'idiom') &&
              !existingKeys.has(seedWord.word.toLowerCase())
            ) {
              maxId += 1;
              additions.push(ensureWordHasTags({ ...seedWord, id: maxId }));
              existingKeys.add(seedWord.word.toLowerCase());
            }
          }
          localStorage.setItem(GRAMMAR_SEED_APPLIED_KEY, '1');
          if (additions.length > 0) {
            workingList = [...workingList, ...additions];
            mutated = true;
          }
        }

        const tagsSeedApplied = localStorage.getItem(TAGS_SEED_APPLIED_KEY);
        if (!tagsSeedApplied || workingList.some((w) => !Array.isArray(w.tags) || w.tags.length === 0)) {
          workingList = workingList.map((w) => {
            const withTags = ensureWordHasTags(w);
            if (withTags !== w) mutated = true;
            return withTags;
          });
          localStorage.setItem(TAGS_SEED_APPLIED_KEY, '1');
        }

        const expansionV2Applied = localStorage.getItem(VOCAB_EXPANSION_V2_KEY);
        if (!expansionV2Applied) {
          const existingKeys = new Set(
            workingList.map((w: WordItem) => String(w.word || '').trim().toLowerCase())
          );
          let maxId = workingList.reduce((m: number, w: WordItem) => Math.max(m, w.id || 0), 0);
          const additions: WordItem[] = [];
          for (const seedWord of INITIAL_WORDS) {
            const key = seedWord.word.trim().toLowerCase();
            if (!key || existingKeys.has(key)) continue;
            maxId += 1;
            additions.push(ensureWordHasTags({ ...seedWord, id: maxId }));
            existingKeys.add(key);
          }
          localStorage.setItem(VOCAB_EXPANSION_V2_KEY, '1');
          if (additions.length > 0) {
            workingList = [...workingList, ...additions];
            mutated = true;
          }
        }

        if (mutated) {
          const nextRaw = JSON.stringify(workingList);
          localStorage.setItem(WORDS_STORAGE_KEY, nextRaw);
          return { words: workingList, rawSnapshot: nextRaw };
        }

        return { words: workingList, rawSnapshot: raw };
      }
    }
  } catch (e) {
    console.warn('Failed to parse saved words from localStorage:', e);
  }
  const seededInitial = INITIAL_WORDS.map(ensureWordHasTags);
  try {
    localStorage.setItem(GRAMMAR_SEED_APPLIED_KEY, '1');
    localStorage.setItem(TAGS_SEED_APPLIED_KEY, '1');
    localStorage.setItem(VOCAB_EXPANSION_V2_KEY, '1');
  } catch {}
  return { words: seededInitial, rawSnapshot: null };
}

/**
 * Sözləri localStorage-a yazır və serializasiya olunmuş JSON sətirini qaytarır.
 */
export function writeWordsToStorage(words: WordItem[], prevSnapshot?: string | null): string | null {
  try {
    const serialized = JSON.stringify(words);
    if (serialized === prevSnapshot) {
      return serialized;
    }
    localStorage.setItem(WORDS_STORAGE_KEY, serialized);
    return serialized;
  } catch (err) {
    console.error('Failed to write words to localStorage:', err);
    return prevSnapshot ?? null;
  }
}

export interface WordMetrics {
  todayStr: string;
  totalWords: number;
  dueWordsList: WordItem[];
  dueCount: number;
  masteredWords: WordItem[];
  masteredCount: number;
  boxCounts: Record<number, number>;
  maxBoxVal: number;
  totalCorrect: number;
  totalWrong: number;
  totalAttempts: number;
  accuracy: number;
  difficultWords: WordItem[];
  maxWordId: number;
  wordsById: Map<number, WordItem>;
}

/**
 * İstənilən söz siyahısı üçün (ümumi və ya tag ilə filtrlənmiş) O(N) statistik metrikaları hesablayır.
 */
export function computeWordMetrics(words: WordItem[], explicitTodayStr?: string): WordMetrics {
  const todayStr = explicitTodayStr || getTodayDateString();
  const dueWordsList: WordItem[] = [];
  const masteredWords: WordItem[] = [];
  const withMistakes: WordItem[] = [];
  const boxCounts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const wordsById = new Map<number, WordItem>();

  let totalCorrect = 0;
  let totalWrong = 0;
  let maxWordId = 0;

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    wordsById.set(w.id, w);
    if (w.id > maxWordId) maxWordId = w.id;

    const box = w.box >= 1 && w.box <= 5 ? w.box : 1;
    boxCounts[box] = (boxCounts[box] || 0) + 1;

    if (w.next_review <= todayStr) {
      dueWordsList.push(w);
    }
    if (box >= 4) {
      masteredWords.push(w);
    }

    const c = w.correct || 0;
    const wr = w.wrong || 0;
    totalCorrect += c;
    totalWrong += wr;

    if (wr > 0) {
      withMistakes.push(w);
    }
  }

  withMistakes.sort((a, b) => (b.wrong || 0) - (a.wrong || 0));
  const difficultWords = withMistakes.slice(0, 5);
  const totalAttempts = totalCorrect + totalWrong;
  const accuracy = totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 0;
  const maxBoxVal = Math.max(boxCounts[1], boxCounts[2], boxCounts[3], boxCounts[4], boxCounts[5], 1);

  return {
    todayStr,
    totalWords: words.length,
    dueWordsList,
    dueCount: dueWordsList.length,
    masteredWords,
    masteredCount: masteredWords.length,
    boxCounts,
    maxBoxVal,
    totalCorrect,
    totalWrong,
    totalAttempts,
    accuracy,
    difficultWords,
    maxWordId,
    wordsById,
  };
}

/**
 * localStorage ilə sinxronlaşdırılmış, useMemo və useCallback ilə
 * render dövrəsi optimallaşdırılmış mərkəzi söz bazası hook-u.
 */
export function useWordsStorage() {
  const initialReadRef = useRef<{ words: WordItem[]; rawSnapshot: string | null } | null>(null);
  if (initialReadRef.current === null) {
    initialReadRef.current = readWordsFromStorage();
  }

  const [words, setWords] = useState<WordItem[]>(() => initialReadRef.current!.words);
  const lastSavedSnapshotRef = useRef<string | null>(initialReadRef.current.rawSnapshot);
  const saveTimerRef = useRef<number | null>(null);
  const latestWordsRef = useRef<WordItem[]>(words);
  latestWordsRef.current = words;

  const flushWordsToStorage = useCallback((targetWords: WordItem[]) => {
    lastSavedSnapshotRef.current = writeWordsToStorage(targetWords, lastSavedSnapshotRef.current);
  }, []);

  // Debounced & deduplicated localStorage write + guaranteed flush on tab hide/unload
  useEffect(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }

    saveTimerRef.current = window.setTimeout(() => {
      flushWordsToStorage(words);
      saveTimerRef.current = null;
    }, 150);

    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
    };
  }, [words, flushWordsToStorage]);

  // Flush pending changes before page unload & sync across browser tabs
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      flushWordsToStorage(latestWordsRef.current);
    };

    const handleStorageEvent = (e: StorageEvent) => {
      if (e.key === WORDS_STORAGE_KEY && e.newValue && e.newValue !== lastSavedSnapshotRef.current) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed) && parsed.length > 0) {
            lastSavedSnapshotRef.current = e.newValue;
            setWords(parsed.map(ensureWordHasTags));
          }
        } catch (err) {
          console.warn('Cross-tab storage sync error:', err);
        }
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('storage', handleStorageEvent);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('storage', handleStorageEvent);
    };
  }, [flushWordsToStorage]);

  // Stable CRUD callbacks using functional state updates
  const updateWord = useCallback((updated: WordItem) => {
    const normalized = ensureWordHasTags(updated);
    setWords((prev) => {
      let changed = false;
      const next = prev.map((w) => {
        if (w.id === normalized.id) {
          changed = true;
          return normalized;
        }
        return w;
      });
      return changed ? next : prev;
    });
  }, []);

  const addWord = useCallback((newWord: WordItem) => {
    const normalized = ensureWordHasTags(newWord);
    setWords((prev) => [normalized, ...prev]);
  }, []);

  const addMultipleWords = useCallback((newWords: WordItem[]) => {
    if (!Array.isArray(newWords) || newWords.length === 0) return;
    setWords((prev) => {
      const existing = new Set(prev.map((w) => w.word.trim().toLowerCase()));
      const uniqueNew = newWords
        .filter((w) => {
          const key = w.word.trim().toLowerCase();
          if (!key || existing.has(key)) return false;
          existing.add(key);
          return true;
        })
        .map(ensureWordHasTags);
      if (uniqueNew.length === 0) return prev;
      return [...uniqueNew, ...prev];
    });
  }, []);

  const deleteWord = useCallback((id: number) => {
    setWords((prev) => {
      const next = prev.filter((w) => w.id !== id);
      return next.length === prev.length ? prev : next;
    });
  }, []);

  const restoreWords = useCallback((restored: WordItem[]) => {
    if (Array.isArray(restored) && restored.length > 0) {
      const normalized = restored.map(ensureWordHasTags);
      setWords(normalized);
      flushWordsToStorage(normalized);
    }
  }, [flushWordsToStorage]);

  const reloadWordsFromStorage = useCallback(() => {
    const { words: loaded, rawSnapshot } = readWordsFromStorage();
    lastSavedSnapshotRef.current = rawSnapshot;
    setWords(loaded);
    return loaded;
  }, []);

  // Single-pass O(N) memoized word statistics, lookup map & Leitner queues
  const metrics: WordMetrics = useMemo(() => computeWordMetrics(words), [words]);

  return {
    words,
    metrics,
    updateWord,
    addWord,
    addMultipleWords,
    deleteWord,
    restoreWords,
    reloadWordsFromStorage,
    flushWordsToStorage,
  };
}
