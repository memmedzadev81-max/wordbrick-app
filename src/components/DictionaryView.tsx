import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { 
  Search, 
  Plus, 
  Download, 
  Upload, 
  Sparkles, 
  Filter, 
  Volume2, 
  Layers, 
  Check, 
  Trash2, 
  Eye,
  Star,
  FileSpreadsheet,
  X,
  BookOpen,
  Printer,
  Package,
  Layers3,
  FileJson,
  AlertTriangle,
  Tag,
  Mic
} from 'lucide-react';
import { WordItem, LearningMode } from '../types';
import { 
  exportToCSV, 
  parseCSV, 
  getTodayDateString, 
  exportToBackupJSON, 
  parseBackupJSON 
} from '../utils/leitner';
import { speakText, playSound } from '../utils/audio';
import { exportToAnkiTxt, openPrintSummary, openPracticeWorksheetPDF } from '../utils/exportAnki';
import { WORD_PACKS, WordPack } from '../data/wordPacks';
import {
  PRESET_WORD_TAGS,
  computeTagSummaries,
  getWordTags,
  inferDefaultTags,
  normalizeTag,
  normalizeTagList,
} from '../utils/tags';

interface DictionaryViewProps {
  words: WordItem[];
  onAddWord: (word: WordItem) => void;
  onAddMultipleWords: (words: WordItem[]) => void;
  onUpdateWord: (word: WordItem) => void;
  onDeleteWord: (id: number) => void;
  onRestoreWords?: (words: WordItem[]) => void;
  onSelectModeWithWord: (mode: LearningMode, word: WordItem) => void;
  onSelectMode?: (mode: LearningMode) => void;
  onOpenPronunciationCoach?: (word: WordItem) => void;
  soundEnabled: boolean;
}

interface DictionaryRowProps {
  wordItem: WordItem;
  activeTagFilter: string;
  onFilterByTag: (tag: string) => void;
  onEditTags: (word: WordItem) => void;
  onSelectModeWithWord: (mode: LearningMode, word: WordItem) => void;
  onOpenPronunciationCoach?: (word: WordItem) => void;
  onRequestDelete: (word: WordItem) => void;
}

const DictionaryRow: React.FC<DictionaryRowProps> = React.memo(({
  wordItem: w,
  activeTagFilter,
  onFilterByTag,
  onEditTags,
  onSelectModeWithWord,
  onOpenPronunciationCoach,
  onRequestDelete,
}) => {
  const rowTags = getWordTags(w);

  return (
    <tr className="hover:bg-slate-700/30 transition-colors group">
      <td className="py-3 px-4 text-xs font-mono text-slate-500 tabular-nums">
        {w.id}
      </td>
      <td className="py-3 px-4">
        <div className="flex items-center gap-2">
          <span className="font-bold text-white text-base">{w.word}</span>
          <button
            onClick={() => speakText(w.word)}
            className="text-slate-500 hover:text-amber-400 p-0.5"
            title="Sözü səsləndir"
          >
            <Volume2 className="w-3.5 h-3.5" />
          </button>
        </div>
        {w.phonetic && (
          <span className="text-[11px] font-mono text-amber-400/80 block">
            {w.phonetic}
          </span>
        )}
      </td>
      <td className="py-3 px-4 font-semibold text-slate-200">
        {w.az}
      </td>
      <td className="py-3 px-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {rowTags.map((tag, idx) => {
            const isActive = activeTagFilter !== 'all' && activeTagFilter.toLocaleLowerCase('az-AZ') === tag.toLocaleLowerCase('az-AZ');
            return (
              <React.Fragment key={tag}>
                {idx > 0 && (
                  <span className="text-slate-600 text-xs" aria-hidden="true">
                    ·
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => onFilterByTag(isActive ? 'all' : tag)}
                  className={`text-xs font-semibold transition-colors whitespace-nowrap shrink-0 hover:underline ${
                    isActive ? 'text-amber-400 font-bold' : 'text-slate-300 hover:text-amber-300'
                  }`}
                  title={`«${tag}» kateqoriyası üzrə filtrlə`}
                >
                  #{tag}
                </button>
              </React.Fragment>
            );
          })}
          <button
            type="button"
            onClick={() => onEditTags(w)}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] text-slate-300 hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 ml-1"
            title="Kateqoriya tag-larını redaktə et"
          >
            <Tag className="w-3 h-3" />
            <span>Tag</span>
          </button>
        </div>
      </td>
      <td className="py-3 px-4 hidden lg:table-cell max-w-xs">
        <p className="text-xs text-slate-300 truncate" title={w.example}>
          {w.example}
        </p>
        {w.example_az && (
          <p className="text-[11px] text-slate-500 italic truncate" title={w.example_az}>
            {w.example_az}
          </p>
        )}
      </td>
      <td className="py-3 px-4 text-center text-xs font-mono tabular-nums">
        <span className={
          w.box >= 4
            ? 'text-emerald-400 font-bold'
            : w.box === 1
            ? 'text-rose-400 font-bold'
            : 'text-amber-400 font-bold'
        }>
          Qutu {w.box}
        </span>
      </td>
      <td className="py-3 px-4 text-center text-xs font-mono text-slate-400 tabular-nums">
        {w.next_review}
      </td>
      <td className="py-3 px-4 text-right">
        <div className="flex items-center justify-end gap-1.5">
          <button
            onClick={() => onSelectModeWithWord('sentences', w)}
            className="px-2 py-1 rounded bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-xs font-bold whitespace-nowrap shrink-0"
            title="Çoxsaylı cümlələr və oyunlar"
          >
            Cümlələr
          </button>
          <button
            onClick={() => onSelectModeWithWord('cards', w)}
            className="px-2 py-1 rounded bg-slate-700/60 hover:bg-slate-700 text-slate-300 text-xs font-semibold whitespace-nowrap shrink-0"
          >
            Kart
          </button>
          <button
            onClick={() => onSelectModeWithWord('bricks', w)}
            className="px-2 py-1 rounded bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 text-xs font-semibold whitespace-nowrap shrink-0"
          >
            Kərpic
          </button>
          <button
            onClick={() => onSelectModeWithWord('shadowing', w)}
            className="px-2 py-1 rounded bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 text-xs font-semibold whitespace-nowrap shrink-0"
          >
            Kölgə
          </button>
          {onOpenPronunciationCoach && (
            <button
              onClick={() => onOpenPronunciationCoach(w)}
              title="Pronunciation Coach — Tələffüzü müqayisə et (Similarity Score)"
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-xs font-bold whitespace-nowrap shrink-0"
            >
              <Mic className="w-3 h-3" />
              <span>Coach</span>
            </button>
          )}
          <button
            onClick={() => onRequestDelete(w)}
            title="Sözü bazadan sil"
            className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 hover:text-rose-300 transition-colors ml-0.5 shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </td>
    </tr>
  );
});

export const DictionaryView: React.FC<DictionaryViewProps> = ({
  words,
  onAddWord,
  onAddMultipleWords,
  onUpdateWord,
  onDeleteWord,
  onRestoreWords,
  onSelectModeWithWord,
  onSelectMode,
  onOpenPronunciationCoach,
  soundEnabled,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLevel, setSelectedLevel] = useState<string>('all');
  const [selectedBox, setSelectedBox] = useState<string>('all');
  const [selectedTag, setSelectedTag] = useState<string>('all');

  // Modals state
  const [showAddModal, setShowAddModal] = useState(false);
  const [showAiModal, setShowAiModal] = useState(false);
  const [showPacksModal, setShowPacksModal] = useState(false);
  const [wordToDelete, setWordToDelete] = useState<WordItem | null>(null);
  const [wordToEditTags, setWordToEditTags] = useState<WordItem | null>(null);
  const [editingTagsList, setEditingTagsList] = useState<string[]>([]);
  const [customTagInput, setCustomTagInput] = useState('');
  const [newWordCustomTag, setNewWordCustomTag] = useState('');
  const [feedbackToast, setFeedbackToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  // New Word Form State
  const [newWord, setNewWord] = useState<Partial<WordItem>>({
    word: '',
    az: '',
    phonetic: '',
    partOfSpeech: 'noun',
    example: '',
    example_az: '',
    level: 'B1',
    category: 'Gündəlik',
    tags: ['Gündəlik'],
  });

  // AI Generator Form State
  const [aiTopic, setAiTopic] = useState('Data Analitikası və Power BI');
  const [aiLevel, setAiLevel] = useState('B2');
  const [aiCount, setAiCount] = useState(10);
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [aiGeneratedWords, setAiGeneratedWords] = useState<WordItem[]>([]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const jsonFileInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showNotification = useCallback((message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setFeedbackToast({ message, type });
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setFeedbackToast(null);
      toastTimerRef.current = null;
    }, 3500);
  }, []);

  // Memoize maximum word ID across the dictionary
  const maxWordId = useMemo(() => {
    let max = 0;
    for (let i = 0; i < words.length; i++) {
      if (words[i].id > max) max = words[i].id;
    }
    return max;
  }, [words]);

  const tagSummaries = useMemo(
    () => computeTagSummaries(words, getTodayDateString()),
    [words]
  );

  // Memoize filtered words so typing in modals or opening popups does not re-filter the entire dictionary
  const filteredWords = useMemo(() => {
    const normalizedQuery = searchQuery.trim().replace(/^#+/, '').toLowerCase();
    const targetTagLower = selectedTag === 'all' ? '' : selectedTag.toLocaleLowerCase('az-AZ');

    return words.filter((w) => {
      const wTags = getWordTags(w);
      const matchesSearch =
        !normalizedQuery ||
        w.word.toLowerCase().includes(normalizedQuery) ||
        w.az.toLowerCase().includes(normalizedQuery) ||
        (w.example && w.example.toLowerCase().includes(normalizedQuery)) ||
        wTags.some((t) => t.toLowerCase().includes(normalizedQuery));

      const matchesLevel = selectedLevel === 'all' || w.level === selectedLevel;
      const matchesBox = selectedBox === 'all' || String(w.box) === selectedBox;
      const matchesTag =
        !targetTagLower ||
        wTags.some((t) => t.toLocaleLowerCase('az-AZ') === targetTagLower);

      return matchesSearch && matchesLevel && matchesBox && matchesTag;
    });
  }, [words, searchQuery, selectedLevel, selectedBox, selectedTag]);

  const handleRequestDelete = useCallback((word: WordItem) => {
    setWordToDelete(word);
  }, []);

  const handleOpenTagEditor = useCallback((word: WordItem) => {
    setWordToEditTags(word);
    setEditingTagsList(getWordTags(word));
    setCustomTagInput('');
  }, []);

  const handleToggleEditingTag = useCallback((tag: string) => {
    const norm = normalizeTag(tag);
    if (!norm) return;
    setEditingTagsList((prev) => {
      const exists = prev.some((t) => t.toLocaleLowerCase('az-AZ') === norm.toLocaleLowerCase('az-AZ'));
      if (exists) {
        return prev.filter((t) => t.toLocaleLowerCase('az-AZ') !== norm.toLocaleLowerCase('az-AZ'));
      }
      return [...prev, norm];
    });
  }, []);

  const handleAddCustomEditingTag = useCallback(() => {
    const norm = normalizeTag(customTagInput);
    if (!norm) return;
    setEditingTagsList((prev) => normalizeTagList([...prev, norm]));
    setCustomTagInput('');
  }, [customTagInput]);

  const handleSaveEditedTags = useCallback(() => {
    if (!wordToEditTags) return;
    const finalTags = editingTagsList.length > 0 ? normalizeTagList(editingTagsList) : inferDefaultTags(wordToEditTags);
    onUpdateWord({
      ...wordToEditTags,
      tags: finalTags,
      category: finalTags[0] || wordToEditTags.category,
    });
    if (soundEnabled) playSound('correct');
    showNotification(`«${wordToEditTags.word}» üçün kateqoriya tag-ları yeniləndi: ${finalTags.join(', ')}`);
    setWordToEditTags(null);
  }, [wordToEditTags, editingTagsList, onUpdateWord, soundEnabled, showNotification]);

  // Export CSV
  const handleExportCSV = useCallback(() => {
    const csvContent = exportToCSV(words);
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `wordbrick_words_${getTodayDateString()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    if (soundEnabled) playSound('click');
    showNotification('CSV faylı uğurla endirildi!', 'info');
  }, [words, soundEnabled, showNotification]);

  // Import CSV with collision-proof IDs
  const handleImportCSV = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (text) {
        const parsed = parseCSV(text, maxWordId + 1);
        if (parsed.length > 0) {
          onAddMultipleWords(parsed);
          if (soundEnabled) playSound('correct');
          showNotification(`${parsed.length} söz toqquşmasız ID ilə bazaya əlavə edildi!`);
        } else {
          showNotification('CSV faylında etibarlı sözlər tapılmadı.', 'error');
        }
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }, [maxWordId, onAddMultipleWords, soundEnabled, showNotification]);

  // Export Full JSON Backup
  const handleExportJSON = useCallback(() => {
    const jsonContent = exportToBackupJSON(words);
    const blob = new Blob([jsonContent], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `wordbrick_backup_${getTodayDateString()}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    if (soundEnabled) playSound('click');
    showNotification('Tam JSON ehtiyat nüsxəsi endirildi!', 'info');
  }, [words, soundEnabled, showNotification]);

  // Import Full JSON Backup
  const handleImportJSON = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (text) {
        try {
          const parsed = parseBackupJSON(text);
          if (parsed.length > 0) {
            if (onRestoreWords) {
              onRestoreWords(parsed);
            } else {
              onAddMultipleWords(parsed);
            }
            if (soundEnabled) playSound('fanfare');
            showNotification(`${parsed.length} sözdən ibarət ehtiyat nüsxə tam bərpa edildi!`);
          } else {
            showNotification('Ehtiyat nüsxədə söz tapılmadı.', 'error');
          }
        } catch (err: any) {
          showNotification('Ehtiyat nüsxə oxunarkən xəta: ' + (err.message || 'Yanlış JSON'), 'error');
        }
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }, [onRestoreWords, onAddMultipleWords, soundEnabled, showNotification]);

  // Toggle (Install or Uninstall) a curated Word Pack
  const handleToggleWordPack = useCallback(
    (pack: WordPack, isAlreadyInstalled: boolean) => {
      if (isAlreadyInstalled) {
        const packWordSet = new Set(pack.words.map((w) => w.word.toLowerCase()));
        const remaining = words.filter((w) => !packWordSet.has(w.word.toLowerCase()));
        if (onRestoreWords && remaining.length > 0) {
          onRestoreWords(remaining);
          if (soundEnabled) playSound('click');
          showNotification(`«${pack.titleAz}» paketi lüğətdən çıxarıldı.`, 'info');
        }
        return;
      }

      const todayStr = getTodayDateString();
      const formatted: WordItem[] = pack.words.map((w, idx) => ({
        id: maxWordId + idx + 1,
        ...w,
        box: 1,
        next_review: todayStr,
        correct: 0,
        wrong: 0,
      }));

      onAddMultipleWords(formatted);
      if (soundEnabled) playSound('fanfare');
      showNotification(`«${pack.titleAz}» paketi (${pack.words.length} söz) əlavə olundu!`);
    },
    [words, maxWordId, onAddMultipleWords, onRestoreWords, soundEnabled, showNotification]
  );

  // Submit manual word
  const handleSaveNewWord = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    if (!newWord.word || !newWord.az) return;

    const chosenTags = normalizeTagList(newWord.tags);
    const resolvedTags =
      chosenTags.length > 0
        ? chosenTags
        : inferDefaultTags({
            word: newWord.word.trim(),
            level: (newWord.level as any) || 'B1',
            category: newWord.category?.trim() || 'Gündəlik',
          });

    const item: WordItem = {
      id: maxWordId + 1,
      word: newWord.word.trim(),
      az: newWord.az.trim(),
      phonetic: newWord.phonetic?.trim() || '',
      partOfSpeech: (newWord.partOfSpeech as any) || 'noun',
      example: newWord.example?.trim() || `The concept of ${newWord.word} is important.`,
      example_az: newWord.example_az?.trim() || `${newWord.az} anlayışı vacibdir.`,
      box: 1,
      next_review: getTodayDateString(),
      correct: 0,
      wrong: 0,
      level: (newWord.level as any) || 'B1',
      category: resolvedTags[0] || newWord.category?.trim() || 'Gündəlik',
      tags: resolvedTags,
    };

    onAddWord(item);
    setShowAddModal(false);
    setNewWord({
      word: '',
      az: '',
      phonetic: '',
      partOfSpeech: 'noun',
      example: '',
      example_az: '',
      level: 'B1',
      category: 'Gündəlik',
      tags: ['Gündəlik'],
    });
    setNewWordCustomTag('');
    if (soundEnabled) playSound('correct');
    showNotification(`«${item.word}» (${resolvedTags.join(', ')}) lüğətə əlavə edildi!`);
  }, [newWord, maxWordId, onAddWord, soundEnabled, showNotification]);

  // Submit AI Generation
  const handleGenerateAiWords = useCallback(async () => {
    setIsGeneratingAi(true);
    setAiGeneratedWords([]);

    try {
      const res = await fetch('/api/gemini/generate-words', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: aiTopic,
          level: aiLevel,
          count: aiCount,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        showNotification(data.error || 'Sözlər yaradıla bilmədi.', 'error');
        return;
      }

      if (Array.isArray(data.words) && data.words.length > 0) {
        const todayStr = getTodayDateString();
        const formatted: WordItem[] = data.words
          .filter((w: any) => w && w.word && w.az)
          .map((w: any, idx: number) => ({
            id: maxWordId + idx + 1,
            word: String(w.word).trim(),
            az: String(w.az).trim(),
            phonetic: w.phonetic || '',
            partOfSpeech: w.partOfSpeech || 'noun',
            example: w.example || '',
            example_az: w.example_az || '',
            mnemonic: w.mnemonic || undefined,
            collocations: Array.isArray(w.collocations) ? w.collocations.map(String) : undefined,
            examples: Array.isArray(w.examples)
              ? w.examples.map((ex: any) => ({
                  en: String(ex.en || '').trim(),
                  az: String(ex.az || '').trim(),
                  context: String(ex.context || 'AI Nümunəsi').trim(),
                  source: 'ai' as const,
                }))
              : undefined,
            box: 1,
            next_review: todayStr,
            correct: 0,
            wrong: 0,
            level: aiLevel as any,
            category: w.category || aiTopic,
          }));

        setAiGeneratedWords(formatted);
      } else {
        showNotification('AI tərəfindən uyğun söz siyahısı qaytarılmadı.', 'error');
      }
    } catch (err) {
      console.error(err);
      showNotification('AI ilə sözlər generasiya edilərkən xəta baş verdi', 'error');
    } finally {
      setIsGeneratingAi(false);
    }
  }, [aiTopic, aiLevel, aiCount, maxWordId, showNotification]);

  const handleAddAiWordsToDatabase = useCallback(() => {
    if (aiGeneratedWords.length === 0) return;
    const count = aiGeneratedWords.length;
    onAddMultipleWords(aiGeneratedWords);
    setShowAiModal(false);
    setAiGeneratedWords([]);
    if (soundEnabled) playSound('fanfare');
    showNotification(`${count} yeni AI sözü lüğət bazasına əlavə olundu!`);
  }, [aiGeneratedWords, onAddMultipleWords, soundEnabled, showNotification]);

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 relative">
      {/* Toast Notification */}
      {feedbackToast && (
        <div className="fixed top-20 right-4 z-50 bg-slate-900 border border-amber-500/50 text-white font-semibold px-4 py-3 rounded-xl shadow-2xl flex items-center gap-2.5 text-xs animate-fade-in">
          {feedbackToast.type === 'error' ? (
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span>{feedbackToast.message}</span>
        </div>
      )}

      {/* Top Banner & Action Buttons */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h2 className="text-2xl font-bold text-white flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-amber-500" />
            <span>Sözlük və Lüğət Bazası</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Cəmi <strong>{words.length}</strong> söz aktiv bazada mövcuddur.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Word Packs Button */}
          <button
            onClick={() => setShowPacksModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-bold text-xs transition-all shadow-md shadow-indigo-500/20 active:scale-95"
          >
            <Package className="w-4 h-4" />
            <span>📦 Söz Paketləri</span>
          </button>

          {onOpenPronunciationCoach && words.length > 0 && (
            <button
              type="button"
              onClick={() => onOpenPronunciationCoach(filteredWords[0] || words[0])}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold text-xs transition-colors border border-amber-500/30 whitespace-nowrap shrink-0"
            >
              <Mic className="w-4 h-4 text-amber-400" />
              <span>Pronunciation Coach</span>
            </button>
          )}

          {onSelectMode && (
            <button
              onClick={() => onSelectMode('studio')}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-all shadow-md shadow-emerald-500/20 active:scale-95"
            >
              <Sparkles className="w-4 h-4 fill-current" />
              <span>AI Studiya & Əlavə Et</span>
            </button>
          )}

          {/* AI Generator Button */}
          <button
            onClick={() => setShowAiModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-bold text-xs transition-all shadow-md shadow-orange-500/20 active:scale-95"
          >
            <Sparkles className="w-4 h-4 fill-current" />
            <span>Mövzu Paketi Yarat</span>
          </button>

          {/* Add single word */}
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs transition-colors border border-slate-700"
          >
            <Plus className="w-4 h-4 text-amber-400" />
            <span>Söz Əlavə Et</span>
          </button>

          {/* Full JSON Backup Export */}
          <button
            onClick={handleExportJSON}
            title="Bütün lüğəti və tərəqqini JSON kimi ehtiyat nüsxə çıxar"
            className="flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white font-semibold text-xs transition-colors border border-slate-700"
          >
            <FileJson className="w-3.5 h-3.5 text-amber-400" />
            <span>JSON Ehtiyat</span>
          </button>

          {/* Full JSON Backup Import */}
          <button
            onClick={() => jsonFileInputRef.current?.click()}
            title="JSON ehtiyat nüsxəsindən bərpa et"
            className="flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white font-semibold text-xs transition-colors border border-slate-700"
          >
            <Upload className="w-3.5 h-3.5 text-amber-400" />
            <span>JSON Bərpa</span>
          </button>
          <input
            ref={jsonFileInputRef}
            type="file"
            accept=".json"
            onChange={handleImportJSON}
            className="hidden"
          />

          {/* Anki Export */}
          <button
            onClick={() => exportToAnkiTxt(words)}
            title="Anki tətbiqi üçün (.txt) ixrac et"
            className="flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white font-semibold text-xs transition-colors border border-slate-700"
          >
            <Download className="w-3.5 h-3.5 text-blue-400" />
            <span>Anki (.txt)</span>
          </button>

          {/* Print/PDF */}
          <button
            onClick={() => openPrintSummary(filteredWords)}
            title="Lüğəti çap et və ya PDF kimi yadda saxla"
            className="flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white font-semibold text-xs transition-colors border border-slate-700"
          >
            <Printer className="w-3.5 h-3.5 text-emerald-400" />
            <span>Çap / PDF</span>
          </button>

          {/* A4 Practice Worksheet PDF */}
          <button
            onClick={() => openPracticeWorksheetPDF(filteredWords)}
            title="Cavab açarlı A4 PDF çalışma vərəqi yarat"
            className="flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 font-semibold text-xs transition-colors border border-amber-500/30"
          >
            <Printer className="w-3.5 h-3.5 text-amber-400" />
            <span>Çalışma Vərəqi</span>
          </button>

          {/* CSV Export */}
          <button
            onClick={handleExportCSV}
            title="CSV faylı kimi endir"
            className="flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white font-semibold text-xs transition-colors border border-slate-700"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">CSV İxrac</span>
          </button>

          {/* Import CSV */}
          <button
            onClick={() => fileInputRef.current?.click()}
            title="CSV faylından daxil et"
            className="flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white font-semibold text-xs transition-colors border border-slate-700"
          >
            <Upload className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">CSV İdxal</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv"
            onChange={handleImportCSV}
            className="hidden"
          />
        </div>
      </div>

      {/* Search & Filter Controls */}
      <div className="bg-slate-900/90 rounded-2xl p-4 border border-slate-800 space-y-3.5 mb-6">
        <div className="flex flex-col md:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Söz, tərcümə və ya #tag üzrə axtarın (məs: resilient, Biznes, Akademik)..."
              className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-10 pr-4 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-500 font-medium"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <select
            value={selectedLevel}
            onChange={(e) => setSelectedLevel(e.target.value)}
            className="w-full md:w-auto bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-slate-200 font-medium focus:outline-none focus:border-amber-500"
          >
            <option value="all">Bütün Səviyyələr</option>
            <option value="Analitika">Analitika & Data</option>
            <option value="A1">A1 - Başlanğıc</option>
            <option value="A2">A2 - Əsas</option>
            <option value="B1">B1 - Orta</option>
            <option value="B2">B2 - Yuxarı Orta</option>
            <option value="C1">C1 - İrəli</option>
            <option value="İT">İT & Texnologiya</option>
            <option value="Biznes">Biznes & Karyera</option>
          </select>

          <select
            value={selectedBox}
            onChange={(e) => setSelectedBox(e.target.value)}
            className="w-full md:w-auto bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-slate-200 font-medium focus:outline-none focus:border-amber-500"
          >
            <option value="all">Bütün Qutular (1-5)</option>
            <option value="1">Qutu 1 (Yeni / Çətin)</option>
            <option value="2">Qutu 2 (2 gün sonra)</option>
            <option value="3">Qutu 3 (4 gün sonra)</option>
            <option value="4">Qutu 4 (7 gün sonra)</option>
            <option value="5">Qutu 5 (Öyrənilib)</option>
          </select>
        </div>

        {/* Interactive Category Tag Filter Strip */}
        <div className="pt-2.5 border-t border-slate-800 flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-semibold text-slate-400 mr-1.5 flex items-center gap-1.5">
            <Tag className="w-3.5 h-3.5 text-amber-400" />
            <span>Kateqoriya Tag-ları:</span>
          </span>

          <button
            type="button"
            onClick={() => setSelectedTag('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 font-mono tabular-nums ${
              selectedTag === 'all'
                ? 'bg-amber-500 text-slate-950 font-bold'
                : 'bg-slate-950 text-slate-300 hover:bg-slate-800 border border-slate-800'
            }`}
          >
            Hamısı ({words.length})
          </button>

          {tagSummaries.map((item) => {
            const isSelected = selectedTag.toLocaleLowerCase('az-AZ') === item.tag.toLocaleLowerCase('az-AZ');
            return (
              <button
                key={item.tag}
                type="button"
                onClick={() => setSelectedTag(isSelected ? 'all' : item.tag)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 font-mono tabular-nums ${
                  isSelected
                    ? 'bg-amber-500 text-slate-950 font-bold'
                    : 'bg-slate-950 text-slate-300 hover:bg-slate-800 border border-slate-800'
                }`}
              >
                #{item.tag} ({item.count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Words Table */}
      <div className="bg-slate-900/80 rounded-2xl border border-slate-800 overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-300">
            <thead className="bg-slate-950/90 text-xs font-bold text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-3.5 px-4">#</th>
                <th className="py-3.5 px-4">İngilis Sözü</th>
                <th className="py-3.5 px-4">Azərbaycan Mənası</th>
                <th className="py-3.5 px-4">Kateqoriya (Tag)</th>
                <th className="py-3.5 px-4 hidden lg:table-cell">Nümunə Cümlə</th>
                <th className="py-3.5 px-4 text-center">Qutu</th>
                <th className="py-3.5 px-4 text-center">Növbəti Təkrar</th>
                <th className="py-3.5 px-4 text-right">Məşqlər</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 font-medium">
              {filteredWords.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400 space-y-2">
                    <p>Seçilmiş filtrə uyğun söz tapılmadı.</p>
                    {selectedTag !== 'all' && (
                      <button
                        type="button"
                        onClick={() => setSelectedTag('all')}
                        className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-400 text-xs font-semibold"
                      >
                        Tag Filtrini Sıfırla
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                filteredWords.map((w) => (
                  <DictionaryRow
                    key={w.id}
                    wordItem={w}
                    activeTagFilter={selectedTag}
                    onFilterByTag={setSelectedTag}
                    onEditTags={handleOpenTagEditor}
                    onSelectModeWithWord={onSelectModeWithWord}
                    onOpenPronunciationCoach={onOpenPronunciationCoach}
                    onRequestDelete={handleRequestDelete}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL: Delete Word Confirmation */}
      {wordToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-rose-500/40 rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/20 text-rose-400 flex items-center justify-center border border-rose-500/30 shrink-0">
                <Trash2 className="w-5 h-5 text-rose-400" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Sözü Silmək İstəyirsiniz?</h3>
                <p className="text-xs text-slate-400">Bu söz lüğət bazanızdan həmişəlik silinəcək.</p>
              </div>
            </div>

            <div className="bg-slate-800/80 p-3.5 rounded-xl border border-slate-700/80">
              <p className="text-base font-bold text-white">{wordToDelete.word}</p>
              <p className="text-xs text-amber-400 mt-0.5">{wordToDelete.az}</p>
              {wordToDelete.example && (
                <p className="text-[11px] text-slate-400 mt-1.5 italic truncate">{wordToDelete.example}</p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setWordToDelete(null)}
                className="px-4 py-2 rounded-xl text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 text-xs font-semibold transition-colors"
              >
                Ləğv et
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteWord(wordToDelete.id);
                  showNotification(`«${wordToDelete.word}» sözü bazadan silindi.`, 'info');
                  setWordToDelete(null);
                  if (soundEnabled) playSound('click');
                }}
                className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs shadow-md shadow-rose-500/20 transition-colors"
              >
                Bəli, Sil
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Pre-built Word Packs */}
      {showPacksModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 max-w-2xl w-full shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Package className="w-5 h-5 text-indigo-400" />
                <span>Hazır Tematik Söz Paketləri</span>
              </h3>
              <button onClick={() => setShowPacksModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-300">
              Peşəkar analitiklər və ingilis dili öyrənənlər üçün xüsusi seçilmiş söz kolleksiyaları. İstədiyiniz paketi 1 kliklə aktiv bazanıza daxil edin.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {WORD_PACKS.map((pack) => {
                const existingSet = new Set(words.map((w) => w.word.toLowerCase()));
                const installedCount = pack.words.filter((pw) =>
                  existingSet.has(pw.word.toLowerCase())
                ).length;
                const isPackInstalled = installedCount >= Math.ceil(pack.words.length * 0.7);

                return (
                  <div key={pack.id} className="bg-slate-800/80 rounded-xl p-4 border border-slate-700 flex flex-col justify-between space-y-3">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-2xl">{pack.icon}</span>
                        <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                          {pack.level}
                        </span>
                      </div>
                      <h4 className="font-bold text-white text-base mt-2">{pack.titleAz}</h4>
                      <p className="text-xs text-slate-400 mt-1 leading-relaxed">{pack.description}</p>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-700/60">
                      <span className="text-xs font-mono text-slate-400">
                        {installedCount}/{pack.words.length} aktiv
                      </span>
                      <button
                        onClick={() => handleToggleWordPack(pack, isPackInstalled)}
                        className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-colors ${
                          isPackInstalled
                            ? 'bg-emerald-500/20 hover:bg-rose-500/20 text-emerald-300 hover:text-rose-300 border border-emerald-500/30'
                            : 'bg-indigo-500 hover:bg-indigo-400 text-white'
                        }`}
                      >
                        {isPackInstalled ? 'Aktivdir (Çıxar)' : 'Paketi Aktiv Et'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Add Word */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 max-w-lg w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-700">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Plus className="w-5 h-5 text-amber-500" />
                <span>Yeni Söz Əlavə Et</span>
              </h3>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveNewWord} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1">İngilis Sözü *</label>
                  <input
                    type="text"
                    required
                    value={newWord.word}
                    onChange={(e) => setNewWord({ ...newWord, word: e.target.value })}
                    placeholder="Məs: consolidate"
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1">Azərbaycan Mənası *</label>
                  <input
                    type="text"
                    required
                    value={newWord.az}
                    onChange={(e) => setNewWord({ ...newWord, az: e.target.value })}
                    placeholder="Məs: möhkəmləndirmək, birləşdirmək"
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1">Transkripsiya (IPA)</label>
                  <input
                    type="text"
                    value={newWord.phonetic}
                    onChange={(e) => setNewWord({ ...newWord, phonetic: e.target.value })}
                    placeholder="Məs: /kənˈsɒl.ɪ.deɪt/"
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1">Səviyyə</label>
                  <select
                    value={newWord.level}
                    onChange={(e) => setNewWord({ ...newWord, level: e.target.value as any })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                  >
                    <option value="A1">A1</option>
                    <option value="A2">A2</option>
                    <option value="B1">B1</option>
                    <option value="B2">B2</option>
                    <option value="C1">C1</option>
                    <option value="Analitika">Analitika</option>
                    <option value="İT">İT</option>
                    <option value="Biznes">Biznes</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1">Nümunə İngilis Cümləsi</label>
                <textarea
                  rows={2}
                  value={newWord.example}
                  onChange={(e) => setNewWord({ ...newWord, example: e.target.value })}
                  placeholder="Məs: We must consolidate our multiple databases into a single warehouse."
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1">Cümlənin Tərcüməsi</label>
                <input
                  type="text"
                  value={newWord.example_az}
                  onChange={(e) => setNewWord({ ...newWord, example_az: e.target.value })}
                  placeholder="Məs: Çoxsaylı bazalarımızı vahid anbara birləşdirməliyik."
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              {/* Category Tags Selector */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-300 block">
                  Kateqoriya Tag-ları (Dashboard filtri üçün)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {PRESET_WORD_TAGS.map((tag) => {
                    const currentTags = newWord.tags || [];
                    const active = currentTags.some(
                      (t) => t.toLocaleLowerCase('az-AZ') === tag.toLocaleLowerCase('az-AZ')
                    );
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => {
                          const next = active
                            ? currentTags.filter(
                                (t) => t.toLocaleLowerCase('az-AZ') !== tag.toLocaleLowerCase('az-AZ')
                              )
                            : [...currentTags, tag];
                          setNewWord({ ...newWord, tags: next });
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-amber-500 text-slate-950 font-bold'
                            : 'bg-slate-900 text-slate-300 hover:bg-slate-700 border border-slate-700'
                        }`}
                      >
                        #{tag}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={newWordCustomTag}
                    onChange={(e) => setNewWordCustomTag(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const norm = normalizeTag(newWordCustomTag);
                        if (norm) {
                          setNewWord({
                            ...newWord,
                            tags: normalizeTagList([...(newWord.tags || []), norm]),
                          });
                          setNewWordCustomTag('');
                        }
                      }
                    }}
                    placeholder="Özəl tag əlavə et (məs: IELTS, Maliyyə, Müsahibə)..."
                    className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-amber-500"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const norm = normalizeTag(newWordCustomTag);
                      if (norm) {
                        setNewWord({
                          ...newWord,
                          tags: normalizeTagList([...(newWord.tags || []), norm]),
                        });
                        setNewWordCustomTag('');
                      }
                    }}
                    className="px-3 py-1.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-xs font-semibold text-white whitespace-nowrap shrink-0"
                  >
                    + Tag Əlavə Et
                  </button>
                </div>

                {(newWord.tags || []).length > 0 && (
                  <p className="text-[11px] text-slate-400">
                    Seçilmiş tag-lar: <strong className="text-amber-300">{(newWord.tags || []).join(' · ')}</strong>
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl text-slate-400 hover:text-white text-xs font-semibold"
                >
                  Ləğv et
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-md transition-colors"
                >
                  Sözü Yadda Saxla
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Edit Word Tags */}
      {wordToEditTags && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Tag className="w-5 h-5 text-amber-400" />
                <div>
                  <h3 className="text-base font-bold text-white">Kateqoriya Tag-larını İdarə Et</h3>
                  <p className="text-xs text-slate-400">
                    «{wordToEditTags.word}» — {wordToEditTags.az}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setWordToEditTags(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-semibold text-slate-300 block">
                Əsas Kateqoriyalar (kliklə seçin və ya çıxarın):
              </span>
              <div className="flex flex-wrap gap-1.5">
                {PRESET_WORD_TAGS.map((tag) => {
                  const active = editingTagsList.some(
                    (t) => t.toLocaleLowerCase('az-AZ') === tag.toLocaleLowerCase('az-AZ')
                  );
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => handleToggleEditingTag(tag)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-amber-500 text-slate-950 font-bold'
                          : 'bg-slate-950 text-slate-300 hover:bg-slate-800 border border-slate-800'
                      }`}
                    >
                      #{tag}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-semibold text-slate-300 block">
                Özəl Kateqoriya Tag-ı Əlavə Et:
              </span>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={customTagInput}
                  onChange={(e) => setCustomTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCustomEditingTag();
                    }
                  }}
                  placeholder="Məs: IELTS, Maliyyə, Danışıq..."
                  className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                />
                <button
                  type="button"
                  onClick={handleAddCustomEditingTag}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-amber-300 whitespace-nowrap shrink-0"
                >
                  Əlavə et
                </button>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-800 space-y-2">
              <span className="text-xs text-slate-400 block">Aktiv Tag-lar:</span>
              {editingTagsList.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Heç bir tag seçilməsə, avtomatik uyğun kateqoriya təyin ediləcək.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {editingTagsList.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => handleToggleEditingTag(tag)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-rose-500/20 border border-slate-700 text-xs text-slate-200 hover:text-rose-300 transition-colors"
                      title="Silmək üçün klikləyin"
                    >
                      <span>#{tag}</span>
                      <X className="w-3 h-3" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setWordToEditTags(null)}
                className="px-4 py-2 rounded-xl text-slate-400 hover:text-white text-xs font-semibold"
              >
                Ləğv et
              </button>
              <button
                type="button"
                onClick={handleSaveEditedTags}
                className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-colors"
              >
                Tag-ları Saxla
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: AI Word Generator */}
      {showAiModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 max-w-xl w-full shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-700">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-500" />
                <span>AI ilə İstənilən Mövzuda Söz Dəsti Yarat</span>
              </h3>
              <button onClick={() => setShowAiModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-300">
              İstənilən mövzu və ya peşə daxil edin. AI dərhal dəqiq Azərbaycan tərcümələri və nümunə cümlələrlə sözlər generasiya edəcək.
            </p>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1">Mövzu / Sahə</label>
                <input
                  type="text"
                  value={aiTopic}
                  onChange={(e) => setAiTopic(e.target.value)}
                  placeholder="Məs: Power BI DAX və Məlumat Modelləşdirməsi"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500 font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1">Səviyyə</label>
                  <select
                    value={aiLevel}
                    onChange={(e) => setAiLevel(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                  >
                    <option value="A1">A1 - Başlanğıc</option>
                    <option value="A2">A2 - Əsas</option>
                    <option value="B1">B1 - Orta</option>
                    <option value="B2">B2 - Yuxarı Orta</option>
                    <option value="C1">C1 - İrəli / Peşəkar</option>
                    <option value="Analitika">Analitika / Data Science</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1">Söz Sayı</label>
                  <select
                    value={aiCount}
                    onChange={(e) => setAiCount(Number(e.target.value))}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                  >
                    <option value={5}>5 söz</option>
                    <option value={10}>10 söz</option>
                    <option value={15}>15 söz</option>
                  </select>
                </div>
              </div>

              <button
                type="button"
                onClick={handleGenerateAiWords}
                disabled={isGeneratingAi}
                className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shadow-md transition-all active:scale-95 disabled:opacity-50"
              >
                {isGeneratingAi ? (
                  <>
                    <Sparkles className="w-4 h-4 animate-spin text-slate-950" />
                    <span>Gemini AI Sözləri Hazırlayır...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-slate-950 fill-current" />
                    <span>Sözləri Generasiya Et</span>
                  </>
                )}
              </button>
            </div>

            {aiGeneratedWords.length > 0 && (
              <div className="mt-4 pt-4 border-t border-slate-700 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-400">
                    Hazırlanmış {aiGeneratedWords.length} söz:
                  </span>
                  <button
                    onClick={handleAddAiWordsToDatabase}
                    className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs"
                  >
                    Hamısını Bazaya Əlavə Et
                  </button>
                </div>

                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {aiGeneratedWords.map((w, idx) => (
                    <div key={idx} className="bg-slate-900/80 p-2.5 rounded-xl border border-slate-700/80 text-xs">
                      <div className="flex items-center justify-between font-bold text-white">
                        <span>{w.word}</span>
                        <span className="text-amber-400">{w.az}</span>
                      </div>
                      <p className="text-slate-400 text-[11px] mt-0.5 truncate">{w.example}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
