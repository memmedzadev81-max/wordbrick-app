import React, { useState, useMemo, useCallback } from 'react';
import {
  Sparkles,
  Plus,
  FileText,
  ListPlus,
  Globe,
  Volume2,
  Trash2,
  Check,
  AlertTriangle,
  BookOpen,
  Wand2,
  Layers,
  Search,
  ArrowRight,
  Sliders,
  RotateCcw,
  Save,
  KeyRound,
  Tag,
  X,
} from 'lucide-react';
import { WordItem, WordExample, LearningMode } from '../types';
import { getTodayDateString } from '../utils/leitner';
import { getRichExamplesForWord } from '../utils/sentenceExamples';
import { speakText, playSound } from '../utils/audio';
import {
  PRESET_WORD_TAGS,
  inferDefaultTags,
  normalizeTag,
  normalizeTagList,
} from '../utils/tags';
import { addXP } from '../utils/gamification';
import {
  AiConfiguration,
  AiPersonaId,
  AI_PERSONA_PRESETS,
  AI_PROMPT_PRESETS,
  AVAILABLE_CONTEXT_DOMAINS,
  DEFAULT_AI_CONFIG,
  loadAiConfig,
  saveAiConfig,
  interpolatePromptTemplate,
} from '../utils/aiConfig';

interface StudioViewProps {
  words: WordItem[];
  maxWordId: number;
  onAddWord: (word: WordItem) => void;
  onAddMultipleWords: (words: WordItem[]) => void;
  onUpdateWord: (word: WordItem) => void;
  onSelectModeWithWord: (mode: LearningMode, word: WordItem) => void;
  soundEnabled: boolean;
  onXpEarned?: (amount: number) => void;
}

type StudioTab = 'single_ai' | 'ai_config' | 'ai_prompt_extract' | 'bulk_and_feed' | 'expand_existing';

export const StudioView: React.FC<StudioViewProps> = React.memo(({
  words,
  maxWordId,
  onAddWord,
  onAddMultipleWords,
  onUpdateWord,
  onSelectModeWithWord,
  soundEnabled,
  onXpEarned,
}) => {
  const [activeTab, setActiveTab] = useState<StudioTab>('single_ai');
  const [toast, setToast] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);

  const notify = useCallback((text: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ text, type });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3600);
  }, []);

  // ==================== AI KONFİQURASİYA & XÜSUSİ PROMPT SİSTEMİ ====================
  const [aiConfig, setAiConfig] = useState<AiConfiguration>(() => loadAiConfig());
  const [configSavedBadge, setConfigSavedBadge] = useState(false);

  // Custom Prompt Lab target word & generation state
  const [promptSourceMode, setPromptSourceMode] = useState<'existing' | 'new'>('existing');
  const [promptWordSearch, setPromptWordSearch] = useState('');
  const [selectedExistingId, setSelectedExistingId] = useState<number>(() => words[0]?.id ?? 0);
  const [customTargetWord, setCustomTargetWord] = useState('');
  const [customTargetAz, setCustomTargetAz] = useState('');
  const [customTargetLevel, setCustomTargetLevel] = useState<WordItem['level']>('B2');
  const [customPromptOverride, setCustomPromptOverride] = useState('');
  const [isPromptEditedManually, setIsPromptEditedManually] = useState(false);
  const [isGeneratingCustom, setIsGeneratingCustom] = useState(false);
  const [customGenResult, setCustomGenResult] = useState<{
    word: string;
    az: string;
    phonetic: string;
    partOfSpeech: WordItem['partOfSpeech'];
    level: WordItem['level'];
    category: string;
    usageTip: string;
    mnemonic: string;
    collocations: string[];
    synonyms: string[];
    examples: WordExample[];
  } | null>(null);

  const selectedExistingWord = useMemo(() => {
    return words.find((w) => w.id === selectedExistingId) || words[0] || null;
  }, [words, selectedExistingId]);

  const filteredPromptWords = useMemo(() => {
    const q = promptWordSearch.trim().toLowerCase();
    const list = q
      ? words.filter((w) => w.word.toLowerCase().includes(q) || w.az.toLowerCase().includes(q))
      : words;
    return list.slice(0, 18);
  }, [words, promptWordSearch]);

  const activePromptTarget = useMemo(() => {
    if (promptSourceMode === 'existing' && selectedExistingWord) {
      return {
        word: selectedExistingWord.word,
        az: selectedExistingWord.az,
        level: selectedExistingWord.level || 'B2',
      };
    }
    return {
      word: customTargetWord.trim(),
      az: customTargetAz.trim(),
      level: customTargetLevel || 'B2',
    };
  }, [promptSourceMode, selectedExistingWord, customTargetWord, customTargetAz, customTargetLevel]);

  const resolvedPromptPreview = useMemo(() => {
    if (isPromptEditedManually && customPromptOverride.trim()) {
      return customPromptOverride;
    }
    return interpolatePromptTemplate(aiConfig.promptTemplate, {
      word: activePromptTarget.word || 'resilient',
      az: activePromptTarget.az || 'dözümlü, çevik',
      level: activePromptTarget.level,
      domains: aiConfig.preferredDomains,
      count: aiConfig.sentencesPerWord,
    });
  }, [
    isPromptEditedManually,
    customPromptOverride,
    aiConfig.promptTemplate,
    aiConfig.preferredDomains,
    aiConfig.sentencesPerWord,
    activePromptTarget,
  ]);

  const handleSelectPersona = useCallback((personaId: AiPersonaId) => {
    const found = AI_PERSONA_PRESETS.find((p) => p.id === personaId);
    if (!found) return;
    setAiConfig((prev) => ({
      ...prev,
      personaId: found.id,
      systemInstruction: found.systemInstruction,
    }));
  }, []);

  const handleToggleDomain = useCallback((domain: string) => {
    setAiConfig((prev) => {
      const exists = prev.preferredDomains.includes(domain);
      const nextDomains = exists
        ? prev.preferredDomains.filter((d) => d !== domain)
        : [...prev.preferredDomains, domain];
      return {
        ...prev,
        preferredDomains: nextDomains.length > 0 ? nextDomains : [domain],
      };
    });
  }, []);

  const handlePersistAiConfig = useCallback(() => {
    saveAiConfig(aiConfig);
    setConfigSavedBadge(true);
    if (soundEnabled) playSound('correct');
    notify('AI Konfiqurasiya parametrləri və şablon yadda saxlanıldı!');
    window.setTimeout(() => setConfigSavedBadge(false), 2500);
  }, [aiConfig, soundEnabled, notify]);

  const handleResetAiConfig = useCallback(() => {
    setAiConfig(DEFAULT_AI_CONFIG);
    saveAiConfig(DEFAULT_AI_CONFIG);
    setIsPromptEditedManually(false);
    setCustomPromptOverride('');
    if (soundEnabled) playSound('click');
    notify('AI Konfiqurasiya standart parametrlərə qaytarıldı.', 'info');
  }, [soundEnabled, notify]);

  const handleInsertTemplateVar = useCallback((variableToken: string) => {
    setAiConfig((prev) => ({
      ...prev,
      promptTemplate: `${prev.promptTemplate}${prev.promptTemplate.endsWith(' ') ? '' : ' '}${variableToken}`,
    }));
    setIsPromptEditedManually(false);
  }, []);

  const handleGenerateWithCustomPrompt = useCallback(async () => {
    const targetW = activePromptTarget.word.trim();
    if (!targetW) {
      notify('Əvvəlcə bazadan bir söz seçin və ya yeni hədəf sözü daxil edin.', 'error');
      return;
    }
    if (isGeneratingCustom) return;

    saveAiConfig(aiConfig);
    setIsGeneratingCustom(true);
    try {
      const res = await fetch('/api/gemini/custom-prompt-examples', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          word: targetW,
          az: activePromptTarget.az,
          level: activePromptTarget.level,
          customPrompt: resolvedPromptPreview,
          aiConfig,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.result) {
        notify(data.error || 'Xüsusi prompt ilə nümunələr yaradıla bilmədi.', 'error');
        return;
      }

      const r = data.result;
      const mappedExamples: WordExample[] = Array.isArray(r.examples)
        ? r.examples
            .filter((e: any) => e && e.en)
            .map((e: any) => ({
              en: String(e.en || '').trim(),
              az: String(e.az || '').trim(),
              context: String(e.context || 'Xüsusi Prompt').trim(),
              source: 'ai' as const,
            }))
        : [];

      setCustomGenResult({
        word: String(r.word || targetW).trim(),
        az: String(r.az || activePromptTarget.az || '').trim(),
        phonetic: String(r.phonetic || '').trim(),
        partOfSpeech: (r.partOfSpeech || 'noun') as WordItem['partOfSpeech'],
        level: (r.level || activePromptTarget.level || 'B2') as WordItem['level'],
        category: String(r.category || 'AI Xüsusi Prompt').trim(),
        usageTip: String(r.usageTip || '').trim(),
        mnemonic: String(r.mnemonic || '').trim(),
        collocations: Array.isArray(r.collocations) ? r.collocations.map(String) : [],
        synonyms: Array.isArray(r.synonyms) ? r.synonyms.map(String) : [],
        examples: mappedExamples,
      });

      if (soundEnabled) playSound('correct');
      notify(`«${targetW}» üçün xüsusi prompt əsasında ${mappedExamples.length} kontekstual cümlə yaradıldı!`);
    } catch (err) {
      console.error(err);
      notify('AI servisi ilə əlaqə zamanı xəta baş verdi.', 'error');
    } finally {
      setIsGeneratingCustom(false);
    }
  }, [activePromptTarget, isGeneratingCustom, aiConfig, resolvedPromptPreview, soundEnabled, notify]);

  const handleSaveCustomPromptResult = useCallback(
    (openSentencesAfter = false) => {
      if (!customGenResult) return;
      const validExamples = customGenResult.examples.filter((e) => e.en.trim());
      if (validExamples.length === 0) {
        notify('Yadda saxlamaq üçün ən azı 1 nümunə cümlə olmalıdır.', 'error');
        return;
      }

      const existingMatch =
        promptSourceMode === 'existing' && selectedExistingWord
          ? selectedExistingWord
          : words.find((w) => w.word.toLowerCase() === customGenResult.word.toLowerCase());

      if (existingMatch) {
        const prevEx = Array.isArray(existingMatch.examples) ? existingMatch.examples : [];
        const seen = new Set(
          [existingMatch.example, ...prevEx.map((e) => e.en)].filter(Boolean).map((s) => s.toLowerCase())
        );
        const merged = [...prevEx];
        for (const ex of validExamples) {
          if (!seen.has(ex.en.toLowerCase())) {
            seen.add(ex.en.toLowerCase());
            merged.push(ex);
          }
        }

        const updatedWord: WordItem = {
          ...existingMatch,
          phonetic: existingMatch.phonetic || customGenResult.phonetic || undefined,
          mnemonic: customGenResult.mnemonic || existingMatch.mnemonic,
          collocations:
            customGenResult.collocations.length > 0
              ? Array.from(new Set([...(existingMatch.collocations || []), ...customGenResult.collocations]))
              : existingMatch.collocations,
          synonyms:
            customGenResult.synonyms.length > 0
              ? Array.from(new Set([...(existingMatch.synonyms || []), ...customGenResult.synonyms]))
              : existingMatch.synonyms,
          examples: merged,
        };

        onUpdateWord(updatedWord);
        addXP(15);
        if (onXpEarned) onXpEarned(15);
        if (soundEnabled) playSound('fanfare');
        notify(`«${updatedWord.word}» sözünə ${validExamples.length} yeni kontekstual cümlə birləşdirildi!`);
        if (openSentencesAfter) {
          onSelectModeWithWord('sentences', updatedWord);
        }
      } else {
        const primary = validExamples[0];
        const newWordItem: WordItem = {
          id: maxWordId + 1,
          word: customGenResult.word,
          az: customGenResult.az || 'yeni söz',
          phonetic: customGenResult.phonetic || undefined,
          partOfSpeech: customGenResult.partOfSpeech || 'noun',
          level: customGenResult.level || 'B2',
          category: customGenResult.category || 'AI Xüsusi Prompt',
          example: primary.en,
          example_az: primary.az,
          examples: validExamples.slice(1),
          mnemonic: customGenResult.mnemonic || undefined,
          collocations: customGenResult.collocations,
          synonyms: customGenResult.synonyms,
          box: 1,
          next_review: getTodayDateString(),
          correct: 0,
          wrong: 0,
        };

        onAddWord(newWordItem);
        addXP(20);
        if (onXpEarned) onXpEarned(20);
        if (soundEnabled) playSound('fanfare');
        notify(`«${newWordItem.word}» (${validExamples.length} cümlə ilə) lüğətə əlavə olundu!`);
        if (openSentencesAfter) {
          onSelectModeWithWord('sentences', newWordItem);
        }
      }
    },
    [
      customGenResult,
      promptSourceMode,
      selectedExistingWord,
      words,
      maxWordId,
      onUpdateWord,
      onAddWord,
      onSelectModeWithWord,
      onXpEarned,
      soundEnabled,
      notify,
    ]
  );

  // ==================== TAB 1: SMART SINGLE WORD + AI / PUBLIC DICTIONARY ====================
  const [wordInput, setWordInput] = useState('');
  const [azInput, setAzInput] = useState('');
  const [contextHintInput, setContextHintInput] = useState('');
  const [phoneticInput, setPhoneticInput] = useState('');
  const [posInput, setPosInput] = useState<WordItem['partOfSpeech']>('noun');
  const [levelInput, setLevelInput] = useState<WordItem['level']>('B2');
  const [categoryInput, setCategoryInput] = useState('Biznes');
  const [selectedTagsInput, setSelectedTagsInput] = useState<string[]>(['Biznes']);
  const [customStudioTagInput, setCustomStudioTagInput] = useState('');
  const [mnemonicInput, setMnemonicInput] = useState('');
  const [collocationsInput, setCollocationsInput] = useState('');
  const [synonymsInput, setSynonymsInput] = useState('');
  const [draftExamples, setDraftExamples] = useState<WordExample[]>([
    { en: '', az: '', context: 'Əsas Nümunə', source: 'user' },
  ]);
  const [isAiFilling, setIsAiFilling] = useState(false);
  const [isDictFetching, setIsDictFetching] = useState(false);

  const handleAiAutoFillSingle = useCallback(async () => {
    if (!wordInput.trim() && !azInput.trim()) {
      notify('Ən azı İngiliscə sözü və ya Azərbaycanca mənanı yazın.', 'error');
      return;
    }
    setIsAiFilling(true);
    try {
      const res = await fetch('/api/gemini/enrich-word', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          word: wordInput.trim(),
          az: azInput.trim(),
          customContext: contextHintInput.trim(),
          aiConfig,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.wordData) {
        notify(data.error || 'AI məlumatları hazırlaya bilmədi.', 'error');
        return;
      }

      const wd = data.wordData;
      if (wd.word) setWordInput(String(wd.word).trim());
      if (wd.az) setAzInput(String(wd.az).trim());
      if (wd.phonetic) setPhoneticInput(String(wd.phonetic).trim());
      if (wd.partOfSpeech) setPosInput(wd.partOfSpeech as WordItem['partOfSpeech']);
      if (wd.level) setLevelInput(wd.level as WordItem['level']);
      if (wd.category) {
        const nextCat = String(wd.category).trim();
        setCategoryInput(nextCat);
        const autoTags = inferDefaultTags({
          word: String(wd.word || wordInput).trim(),
          level: (wd.level || levelInput) as WordItem['level'],
          category: nextCat,
        });
        if (autoTags.length > 0) {
          setSelectedTagsInput(autoTags);
        }
      }
      if (wd.mnemonic) setMnemonicInput(String(wd.mnemonic).trim());
      if (Array.isArray(wd.collocations)) setCollocationsInput(wd.collocations.join(', '));
      if (Array.isArray(wd.synonyms)) setSynonymsInput(wd.synonyms.join(', '));
      if (Array.isArray(wd.examples) && wd.examples.length > 0) {
        setDraftExamples(
          wd.examples.map((ex: any) => ({
            en: String(ex.en || '').trim(),
            az: String(ex.az || '').trim(),
            context: String(ex.context || 'AI Nümunəsi').trim(),
            source: 'ai' as const,
          }))
        );
      }

      if (soundEnabled) playSound('correct');
      notify('Süni intellekt tərcüməni, yaddaş ipucunu və 6 fərqli cümləni hazır etdi!');
    } catch (err) {
      console.error(err);
      notify('AI servisi ilə əlaqə zamanı xəta baş verdi.', 'error');
    } finally {
      setIsAiFilling(false);
    }
  }, [wordInput, azInput, contextHintInput, aiConfig, soundEnabled, notify]);

  // Live Free Dictionary REST API lookup (keyless public dictionaryapi.dev)
  const handlePublicDictionaryLookup = useCallback(async () => {
    const cleanWord = wordInput.trim().toLowerCase();
    if (!cleanWord) {
      notify('Lüğət API sorğusu üçün əvvəlcə İngilis sözünü yazın.', 'error');
      return;
    }
    setIsDictFetching(true);
    try {
      const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(cleanWord)}`);
      if (!res.ok) {
        notify(`«${cleanWord}» üçün açıq lüğət bazasında qeyd tapılmadı. AI düyməsini yoxlayın!`, 'error');
        return;
      }
      const entries = await res.json();
      const first = Array.isArray(entries) ? entries[0] : null;
      if (!first) return;

      const phoneticText =
        first.phonetic ||
        (Array.isArray(first.phonetics) ? first.phonetics.find((p: any) => p?.text)?.text : '') ||
        '';
      if (phoneticText) setPhoneticInput(phoneticText);

      const extractedExamples: WordExample[] = [];
      const extractedSyns: string[] = [];

      if (Array.isArray(first.meanings)) {
        const firstPos = first.meanings[0]?.partOfSpeech;
        if (firstPos === 'verb' || firstPos === 'noun' || firstPos === 'adjective' || firstPos === 'adverb') {
          setPosInput(firstPos === 'adjective' ? 'adj' : firstPos === 'adverb' ? 'adv' : firstPos);
        }

        for (const m of first.meanings) {
          if (Array.isArray(m.synonyms)) {
            extractedSyns.push(...m.synonyms.slice(0, 4));
          }
          if (Array.isArray(m.definitions)) {
            for (const def of m.definitions) {
              if (def.example) {
                extractedExamples.push({
                  en: String(def.example).trim(),
                  az: def.definition ? `İzah: ${String(def.definition).trim()}` : '',
                  context: `Oxford/Dictionary (${m.partOfSpeech || 'nümunə'})`,
                  source: 'dictionary',
                });
              }
            }
          }
        }
      }

      if (extractedSyns.length > 0 && !synonymsInput.trim()) {
        setSynonymsInput(Array.from(new Set(extractedSyns)).slice(0, 6).join(', '));
      }

      if (extractedExamples.length > 0) {
        setDraftExamples((prev) => {
          const nonEmpty = prev.filter((p) => p.en.trim());
          return [...extractedExamples.slice(0, 5), ...nonEmpty];
        });
      }

      if (soundEnabled) playSound('click');
      notify('Beynəlxalq Lüğət REST API-dən transkripsiya və orijinal cümlələr çəkildi!', 'info');
    } catch {
      notify('Xarici lüğət servisinə qoşulmaq mümkün olmadı.', 'error');
    } finally {
      setIsDictFetching(false);
    }
  }, [wordInput, synonymsInput, soundEnabled, notify]);

  const handleSaveSingleWord = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (!wordInput.trim() || !azInput.trim()) {
        notify('İngilis sözü və Azərbaycan mənası mütləq doldurulmalıdır.', 'error');
        return;
      }

      const validExamples = draftExamples
        .filter((ex) => ex.en.trim())
        .map((ex) => ({
          en: ex.en.trim(),
          az: ex.az.trim() || `${azInput.trim()} — nümunə`,
          context: ex.context.trim() || 'Nümunə',
          source: ex.source || ('user' as const),
        }));

      const primaryEx = validExamples[0] || {
        en: `Using "${wordInput.trim()}" in real sentences makes it unforgettable.`,
        az: `«${wordInput.trim()}» (${azInput.trim()}) sözünü real cümlələrdə işlətmək onu unudulmaz edir.`,
        context: 'Əsas Nümunə',
        source: 'user' as const,
      };

      const resolvedTags =
        selectedTagsInput.length > 0
          ? normalizeTagList(selectedTagsInput)
          : inferDefaultTags({
              word: wordInput.trim(),
              level: levelInput || 'B2',
              category: categoryInput.trim() || 'Gündəlik',
            });

      const newWordObj: WordItem = {
        id: maxWordId + 1,
        word: wordInput.trim(),
        az: azInput.trim(),
        phonetic: phoneticInput.trim() || undefined,
        partOfSpeech: posInput || 'noun',
        level: levelInput || 'B2',
        category: categoryInput.trim() || resolvedTags[0] || 'Gündəlik',
        tags: resolvedTags,
        example: primaryEx.en,
        example_az: primaryEx.az,
        examples: validExamples.slice(1),
        mnemonic: mnemonicInput.trim() || undefined,
        collocations: collocationsInput
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        synonyms: synonymsInput
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        box: 1,
        next_review: getTodayDateString(),
        correct: 0,
        wrong: 0,
      };

      onAddWord(newWordObj);
      addXP(20);
      if (onXpEarned) onXpEarned(20);
      if (soundEnabled) playSound('fanfare');
      notify(`«${newWordObj.word}» (${resolvedTags.join(', ')}) proqrama əlavə edildi!`);

      // Reset form
      setWordInput('');
      setAzInput('');
      setContextHintInput('');
      setPhoneticInput('');
      setMnemonicInput('');
      setCollocationsInput('');
      setSynonymsInput('');
      setCustomStudioTagInput('');
      setDraftExamples([{ en: '', az: '', context: 'Əsas Nümunə', source: 'user' }]);
    },
    [
      wordInput,
      azInput,
      phoneticInput,
      posInput,
      levelInput,
      categoryInput,
      selectedTagsInput,
      mnemonicInput,
      collocationsInput,
      synonymsInput,
      draftExamples,
      maxWordId,
      onAddWord,
      onXpEarned,
      soundEnabled,
      notify,
    ]
  );

  // ==================== TAB 2: FREEFORM AI STUDIO & TEXT EXTRACTOR ====================
  const [studioMode, setStudioMode] = useState<'prompt' | 'extract_text'>('prompt');
  const [studioText, setStudioText] = useState('');
  const [studioLevel, setStudioLevel] = useState('B2');
  const [studioCount, setStudioCount] = useState(8);
  const [isRunningStudio, setIsRunningStudio] = useState(false);
  const [studioResults, setStudioResults] = useState<WordItem[]>([]);
  const [studioAssistantNote, setStudioAssistantNote] = useState('');

  const handleRunCustomStudio = useCallback(async () => {
    if (!studioText.trim() || isRunningStudio) return;
    setIsRunningStudio(true);
    setStudioResults([]);
    setStudioAssistantNote('');
    try {
      const res = await fetch('/api/gemini/custom-studio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: studioMode,
          inputText: studioText.trim(),
          level: studioLevel,
          count: studioCount,
          aiConfig,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        notify(data.error || 'AI sorğusu icra edilə bilmədi.', 'error');
        return;
      }

      const today = getTodayDateString();
      const mapped: WordItem[] = (Array.isArray(data.words) ? data.words : [])
        .filter((w: any) => w && w.word && w.az)
        .map((w: any, idx: number) => ({
          id: maxWordId + idx + 1,
          word: String(w.word).trim(),
          az: String(w.az).trim(),
          phonetic: w.phonetic ? String(w.phonetic) : '',
          partOfSpeech: w.partOfSpeech || 'noun',
          level: (w.level || studioLevel) as WordItem['level'],
          category: w.category ? String(w.category) : 'AI Studiya',
          mnemonic: w.mnemonic ? String(w.mnemonic) : undefined,
          collocations: Array.isArray(w.collocations) ? w.collocations.map(String) : undefined,
          synonyms: Array.isArray(w.synonyms) ? w.synonyms.map(String) : undefined,
          example: w.example ? String(w.example) : '',
          example_az: w.example_az ? String(w.example_az) : '',
          examples: Array.isArray(w.examples)
            ? w.examples.map((ex: any) => ({
                en: String(ex.en || '').trim(),
                az: String(ex.az || '').trim(),
                context: String(ex.context || 'AI Konteksti').trim(),
                source: 'ai' as const,
              }))
            : [],
          box: 1,
          next_review: today,
          correct: 0,
          wrong: 0,
        }));

      setStudioResults(mapped);
      setStudioAssistantNote(data.assistantNote || '');
      if (mapped.length > 0 && soundEnabled) playSound('correct');
    } catch (err) {
      console.error(err);
      notify('AI Studiya sorğusunda xəta baş verdi.', 'error');
    } finally {
      setIsRunningStudio(false);
    }
  }, [studioMode, studioText, studioLevel, studioCount, aiConfig, isRunningStudio, maxWordId, soundEnabled, notify]);

  const handleImportAllStudioWords = useCallback(() => {
    if (studioResults.length === 0) return;
    onAddMultipleWords(studioResults);
    addXP(studioResults.length * 5);
    if (onXpEarned) onXpEarned(studioResults.length * 5);
    if (soundEnabled) playSound('fanfare');
    notify(`${studioResults.length} zənginləşdirilmiş söz və bütün cümlələri bazaya əlavə olundu!`);
    setStudioResults([]);
  }, [studioResults, onAddMultipleWords, onXpEarned, soundEnabled, notify]);

  // ==================== TAB 3: BULK LIST + EXTERNAL JSON FEED URL ====================
  const [bulkListText, setBulkListText] = useState('');
  const [isBulkAiRunning, setIsBulkAiRunning] = useState(false);
  const [externalJsonUrl, setExternalJsonUrl] = useState('');
  const [isFetchingUrl, setIsFetchingUrl] = useState(false);

  const handleQuickLocalBulkAdd = useCallback(() => {
    const lines = bulkListText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;

    const today = getTodayDateString();
    const parsedItems: WordItem[] = [];
    lines.forEach((line, idx) => {
      const parts = line.split(/\s*(?:\||—|-|:|;|\t)\s*/);
      if (parts.length >= 2 && parts[0] && parts[1]) {
        parsedItems.push({
          id: maxWordId + idx + 1,
          word: parts[0].trim(),
          az: parts[1].trim(),
          example: parts[2]?.trim() || `We often use "${parts[0].trim()}" in professional discussions.`,
          example_az: parts[3]?.trim() || `Biz peşəkar müzakirələrdə «${parts[1].trim()}» ifadəsini tez-tez işlədirik.`,
          box: 1,
          next_review: today,
          correct: 0,
          wrong: 0,
          level: 'B1',
          category: 'Toplu Siyahı',
        });
      }
    });

    if (parsedItems.length === 0) {
      notify(
        'Yalnız İngilis sözləri yazmısınızsa, «AI ilə Bütün Siyahını Tərcümə Et & Cümlələrlə Doldur» düyməsini sıxın!',
        'info'
      );
      return;
    }

    onAddMultipleWords(parsedItems);
    setBulkListText('');
    if (soundEnabled) playSound('correct');
    notify(`${parsedItems.length} söz birbaşa lüğətə əlavə edildi!`);
  }, [bulkListText, maxWordId, onAddMultipleWords, soundEnabled, notify]);

  const handleBulkAiEnrichAndAdd = useCallback(async () => {
    if (!bulkListText.trim() || isBulkAiRunning) return;
    setIsBulkAiRunning(true);
    try {
      const res = await fetch('/api/gemini/custom-studio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'batch_list',
          inputText: bulkListText.trim(),
          level: 'B2',
          count: 15,
          aiConfig,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !Array.isArray(data.words) || data.words.length === 0) {
        notify(data.error || 'Siyahı AI ilə emal edilə bilmədi.', 'error');
        return;
      }

      const today = getTodayDateString();
      const items: WordItem[] = data.words.map((w: any, idx: number) => ({
        id: maxWordId + idx + 1,
        word: String(w.word || '').trim(),
        az: String(w.az || '').trim(),
        phonetic: w.phonetic || '',
        partOfSpeech: w.partOfSpeech || 'noun',
        level: (w.level || 'B2') as WordItem['level'],
        category: w.category || 'AI Toplu Siyahı',
        mnemonic: w.mnemonic || undefined,
        collocations: Array.isArray(w.collocations) ? w.collocations.map(String) : undefined,
        synonyms: Array.isArray(w.synonyms) ? w.synonyms.map(String) : undefined,
        example: w.example || '',
        example_az: w.example_az || '',
        examples: Array.isArray(w.examples)
          ? w.examples.map((ex: any) => ({
              en: String(ex.en || '').trim(),
              az: String(ex.az || '').trim(),
              context: String(ex.context || 'AI Nümunəsi').trim(),
              source: 'ai' as const,
            }))
          : [],
        box: 1,
        next_review: today,
        correct: 0,
        wrong: 0,
      }));

      onAddMultipleWords(items);
      setBulkListText('');
      addXP(items.length * 5);
      if (onXpEarned) onXpEarned(items.length * 5);
      if (soundEnabled) playSound('fanfare');
      notify(`${items.length} söz AI tərəfindən tərcümə olundu, çoxlu cümlələr yaradıldı və bazaya əlavə edildi!`);
    } catch {
      notify('AI toplu emal zamanı xəta baş verdi.', 'error');
    } finally {
      setIsBulkAiRunning(false);
    }
  }, [bulkListText, isBulkAiRunning, aiConfig, maxWordId, onAddMultipleWords, onXpEarned, soundEnabled, notify]);

  const handleImportFromJsonUrl = useCallback(async () => {
    const cleanUrl = externalJsonUrl.trim();
    if (!cleanUrl || isFetchingUrl) return;
    if (!/^https?:\/\//i.test(cleanUrl)) {
      notify('Düzgün http:// və ya https:// JSON ünvanı daxil edin.', 'error');
      return;
    }

    setIsFetchingUrl(true);
    try {
      const res = await fetch(cleanUrl);
      if (!res.ok) {
        notify(`URL cavab vermədi (Status: ${res.status})`, 'error');
        return;
      }
      const payload = await res.json();
      const rawList = Array.isArray(payload) ? payload : Array.isArray(payload?.words) ? payload.words : null;
      if (!rawList || rawList.length === 0) {
        notify('JSON mənbəyində uyğun söz massivi tapılmadı.', 'error');
        return;
      }

      const today = getTodayDateString();
      const imported: WordItem[] = rawList
        .filter((item: any) => item && item.word && item.az)
        .map((item: any, idx: number) => ({
          id: maxWordId + idx + 1,
          word: String(item.word).trim(),
          az: String(item.az).trim(),
          phonetic: item.phonetic ? String(item.phonetic) : undefined,
          example: item.example ? String(item.example) : `Example with ${item.word}.`,
          example_az: item.example_az ? String(item.example_az) : String(item.az),
          examples: Array.isArray(item.examples) ? item.examples : undefined,
          box: 1,
          next_review: today,
          correct: 0,
          wrong: 0,
          level: item.level || 'B1',
          category: item.category || 'Xarici JSON Kanalı',
        }));

      if (imported.length === 0) {
        notify('JSON faylında "word" və "az" sahələri olan element tapılmadı.', 'error');
        return;
      }

      onAddMultipleWords(imported);
      setExternalJsonUrl('');
      if (soundEnabled) playSound('fanfare');
      notify(`Xarici JSON kanalından ${imported.length} yeni söz uğurla yükləndi!`);
    } catch {
      notify('URL-dən JSON oxunarkən şəbəkə və ya CORS xətası baş verdi.', 'error');
    } finally {
      setIsFetchingUrl(false);
    }
  }, [externalJsonUrl, isFetchingUrl, maxWordId, onAddMultipleWords, soundEnabled, notify]);

  // ==================== TAB 4: EXPAND EXISTING LIBRARY WORDS ====================
  const [libraryQuery, setLibraryQuery] = useState('');
  const [enrichingWordId, setEnrichingWordId] = useState<number | null>(null);

  const filteredExisting = useMemo(() => {
    const q = libraryQuery.trim().toLowerCase();
    const list = q
      ? words.filter((w) => w.word.toLowerCase().includes(q) || w.az.toLowerCase().includes(q))
      : words;
    return list.slice(0, 24);
  }, [words, libraryQuery]);

  const handleQuickEnrichExisting = useCallback(
    async (target: WordItem) => {
      if (enrichingWordId !== null) return;
      setEnrichingWordId(target.id);
      try {
        const res = await fetch('/api/gemini/enrich-word', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            word: target.word,
            az: target.az,
            customContext: target.category || 'Real həyat və iş nümunələri',
            aiConfig,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.success || !data.wordData) {
          notify(data.error || 'AI nümunələri alına bilmədi.', 'error');
          return;
        }
        const wd = data.wordData;
        const incoming: WordExample[] = Array.isArray(wd.examples)
          ? wd.examples
              .filter((e: any) => e && e.en && e.az)
              .map((e: any) => ({
                en: String(e.en).trim(),
                az: String(e.az).trim(),
                context: String(e.context || 'AI Nümunəsi').trim(),
                source: 'ai' as const,
              }))
          : [];

        const prevEx = Array.isArray(target.examples) ? target.examples : [];
        const seen = new Set(prevEx.map((e) => e.en.toLowerCase()));
        const combined = [...prevEx];
        for (const item of incoming) {
          if (!seen.has(item.en.toLowerCase())) {
            seen.add(item.en.toLowerCase());
            combined.push(item);
          }
        }

        onUpdateWord({
          ...target,
          phonetic: target.phonetic || wd.phonetic,
          mnemonic: wd.mnemonic || target.mnemonic,
          collocations: Array.isArray(wd.collocations)
            ? Array.from(new Set([...(target.collocations || []), ...wd.collocations.map(String)]))
            : target.collocations,
          synonyms: Array.isArray(wd.synonyms)
            ? Array.from(new Set([...(target.synonyms || []), ...wd.synonyms.map(String)]))
            : target.synonyms,
          examples: combined,
        });

        if (soundEnabled) playSound('correct');
        notify(`«${target.word}» sözünə yeni AI cümlələri və yaddaş kodu əlavə olundu!`);
      } catch {
        notify('AI zənginləşdirmə zamanı xəta baş verdi.', 'error');
      } finally {
        setEnrichingWordId(null);
      }
    },
    [enrichingWordId, aiConfig, onUpdateWord, soundEnabled, notify]
  );

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      {toast && (
        <div className="fixed top-20 right-4 z-50 bg-slate-900 border border-amber-500/40 text-white px-4 py-3 rounded-xl shadow-2xl flex items-center gap-2.5 text-xs font-semibold">
          {toast.type === 'error' ? (
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Header */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-extrabold text-white flex items-center gap-2.5">
            <Wand2 className="w-6 h-6 text-amber-400" />
            <span>Söz Əlavə Etmə & Süni İntellekt Studiyası</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 max-w-3xl">
            Proqrama istədiyiniz vaxt yeni sözlər, şəxsi cümlələr, məqalə mətnləri və ya xarici lüğət məlumatları əlavə edin. Daxili Gemini AI mühərriki və Açıq Lüğət REST servisi birbaşa qoşulub — dərhal istifadəyə hazırdır.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 text-xs">
          <div className="px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-300 font-mono tabular-nums">
            Aktiv baza: <strong className="text-amber-400">{words.length}</strong> söz
          </div>
        </div>
      </div>

      {/* Studio Navigation Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
        <button
          onClick={() => setActiveTab('single_ai')}
          className={`flex items-center justify-center gap-2 p-3.5 rounded-xl border text-xs sm:text-sm font-bold transition-all ${
            activeTab === 'single_ai'
              ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-lg shadow-amber-500/15'
              : 'bg-slate-900/90 text-slate-300 border-slate-800 hover:text-white'
          }`}
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>Tək Söz + AI</span>
        </button>

        <button
          onClick={() => setActiveTab('ai_config')}
          className={`flex items-center justify-center gap-2 p-3.5 rounded-xl border text-xs sm:text-sm font-bold transition-all ${
            activeTab === 'ai_config'
              ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-lg shadow-amber-500/15'
              : 'bg-slate-900/90 text-amber-300 border-amber-500/30 hover:border-amber-400 hover:text-white'
          }`}
        >
          <Sliders className="w-4 h-4 shrink-0" />
          <span>AI Konfiqurasiya</span>
        </button>

        <button
          onClick={() => setActiveTab('ai_prompt_extract')}
          className={`flex items-center justify-center gap-2 p-3.5 rounded-xl border text-xs sm:text-sm font-bold transition-all ${
            activeTab === 'ai_prompt_extract'
              ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-lg shadow-amber-500/15'
              : 'bg-slate-900/90 text-slate-300 border-slate-800 hover:text-white'
          }`}
        >
          <FileText className="w-4 h-4 shrink-0" />
          <span>Mətndən & Mövzudan</span>
        </button>

        <button
          onClick={() => setActiveTab('bulk_and_feed')}
          className={`flex items-center justify-center gap-2 p-3.5 rounded-xl border text-xs sm:text-sm font-bold transition-all ${
            activeTab === 'bulk_and_feed'
              ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-lg shadow-amber-500/15'
              : 'bg-slate-900/90 text-slate-300 border-slate-800 hover:text-white'
          }`}
        >
          <ListPlus className="w-4 h-4 shrink-0" />
          <span>Toplu Siyahı & JSON</span>
        </button>

        <button
          onClick={() => setActiveTab('expand_existing')}
          className={`flex items-center justify-center gap-2 p-3.5 rounded-xl border text-xs sm:text-sm font-bold transition-all col-span-2 sm:col-span-1 ${
            activeTab === 'expand_existing'
              ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-lg shadow-amber-500/15'
              : 'bg-slate-900/90 text-slate-300 border-slate-800 hover:text-white'
          }`}
        >
          <Layers className="w-4 h-4 shrink-0" />
          <span>Sözləri Genişləndir</span>
        </button>
      </div>

      {/* ==================== TAB: AI KONFİQURASİYA & XÜSUSİ PROMPT GENERATORU ==================== */}
      {activeTab === 'ai_config' && (
        <div className="space-y-6">
          {/* Managed Gemini API Key Notice (Platform Secrets Integration) */}
          <div className="bg-slate-900/90 border border-amber-500/30 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0">
                <KeyRound className="w-5 h-5 text-amber-400" />
              </div>
              <div className="space-y-1">
                <h2 className="text-sm sm:text-base font-extrabold text-white">
                  Gemini API Açarı və Server İnteqrasiyası
                </h2>
                <p className="text-xs text-slate-300 leading-relaxed max-w-3xl">
                  Tətbiqin Gemini AI sorğuları tam-stek server mühərriki üzərindən avtomatik quraşdırılıb. Öz{' '}
                  <code className="px-1.5 py-0.5 rounded bg-slate-950 text-amber-300 font-mono">GEMINI_API_KEY</code>{' '}
                  açarınızı görmək və ya dəyişmək üçün AI Studio interfeysində{' '}
                  <strong className="text-amber-300">Settings &gt; Secrets</strong> panelinə daxil ola bilərsiniz.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleResetAiConfig}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs font-semibold"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Standarta Qaytar</span>
              </button>
              <button
                type="button"
                onClick={handlePersistAiConfig}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs shadow-md"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{configSavedBadge ? 'Yadda Saxlanıldı!' : 'Konfiqurasiyanı Saxla'}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* LEFT COLUMN: AI Behavior, Persona, Domains & Custom Prompt Template */}
            <div className="lg:col-span-5 bg-slate-900/90 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-amber-400" />
                  <span>AI Təlimçi və Parametrlər</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Buradakı tənzimləmələr bütün söz zənginləşdirmə və xüsusi cümlə generasiyalarına tətbiq edilir.
                </p>
              </div>

              {/* Persona Presets */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-300 block">1. AI Müəllim Rolu (Persona)</label>
                <div className="grid grid-cols-1 gap-2">
                  {AI_PERSONA_PRESETS.map((persona) => {
                    const isSelected = aiConfig.personaId === persona.id;
                    return (
                      <button
                        key={persona.id}
                        type="button"
                        onClick={() => handleSelectPersona(persona.id)}
                        className={`text-left p-3 rounded-xl border transition-all ${
                          isSelected
                            ? 'bg-amber-500/15 border-amber-500/50 text-white'
                            : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-amber-300">{persona.label}</span>
                          {isSelected && <Check className="w-3.5 h-3.5 text-amber-400" />}
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5">{persona.shortDesc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom System Instruction */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300 block">
                  Sistem Təlimatı (System Instruction)
                </label>
                <textarea
                  rows={3}
                  value={aiConfig.systemInstruction}
                  onChange={(e) =>
                    setAiConfig((prev) => ({ ...prev, systemInstruction: e.target.value }))
                  }
                  placeholder="AI müəllimin üslubunu və izah tərzini buradan fərdiləşdirin..."
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
                />
              </div>

              {/* Sliders: Temperature & Sentence Count */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-300">Yaradıcılıq</span>
                    <span className="font-mono text-amber-400 font-bold tabular-nums">
                      {aiConfig.temperature.toFixed(1)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.2}
                    max={1.0}
                    step={0.1}
                    value={aiConfig.temperature}
                    onChange={(e) =>
                      setAiConfig((prev) => ({ ...prev, temperature: Number(e.target.value) }))
                    }
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-slate-500">
                    <span>0.2 Dəqiq</span>
                    <span>1.0 Yaradıcı</span>
                  </div>
                </div>

                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-300">Cümlə Sayı</span>
                    <span className="font-mono text-emerald-400 font-bold tabular-nums">
                      {aiConfig.sentencesPerWord} cümlə
                    </span>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={10}
                    step={1}
                    value={aiConfig.sentencesPerWord}
                    onChange={(e) =>
                      setAiConfig((prev) => ({
                        ...prev,
                        sentencesPerWord: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-emerald-500 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-slate-500">
                    <span>4 cümlə</span>
                    <span>10 cümlə</span>
                  </div>
                </div>
              </div>

              {/* Preferred Context Domains */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-300 block">
                  2. Kontekst Sahələri (Cümlələrin mövzu istiqaməti)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {AVAILABLE_CONTEXT_DOMAINS.map((domain) => {
                    const active = aiConfig.preferredDomains.includes(domain);
                    return (
                      <button
                        key={domain}
                        type="button"
                        onClick={() => handleToggleDomain(domain)}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                          active
                            ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {active ? '✓ ' : '+ '}
                        {domain}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Mnemonics Toggle */}
              <label className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-xl p-3 cursor-pointer">
                <span className="text-xs font-semibold text-slate-300">
                  Yaddaş assosiasiyası (Mnemonika) əlavə et
                </span>
                <input
                  type="checkbox"
                  checked={aiConfig.includeMnemonics}
                  onChange={(e) =>
                    setAiConfig((prev) => ({ ...prev, includeMnemonics: e.target.checked }))
                  }
                  className="w-4 h-4 accent-amber-500 rounded"
                />
              </label>

              {/* Reusable Prompt Template Editor */}
              <div className="space-y-2 pt-2 border-t border-slate-800">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-amber-400">
                    3. Xüsusi Prompt Şablonu
                  </label>
                  <span className="text-[10px] text-slate-400">Dəyişənlərə klikləyin</span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {['{{word}}', '{{az}}', '{{level}}', '{{domains}}', '{{count}}'].map((token) => (
                    <button
                      key={token}
                      type="button"
                      onClick={() => handleInsertTemplateVar(token)}
                      className="px-2 py-1 rounded bg-slate-950 hover:bg-slate-800 border border-slate-700 text-[11px] font-mono text-amber-300"
                    >
                      {token}
                    </button>
                  ))}
                </div>

                <textarea
                  rows={4}
                  value={aiConfig.promptTemplate}
                  onChange={(e) => {
                    setAiConfig((prev) => ({ ...prev, promptTemplate: e.target.value }));
                    setIsPromptEditedManually(false);
                  }}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3 text-xs text-white leading-relaxed focus:outline-none focus:border-amber-500"
                />

                <div className="space-y-1">
                  <span className="text-[11px] font-semibold text-slate-400 block">
                    Hazır Prompt Şablonları:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {AI_PROMPT_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setAiConfig((prev) => ({ ...prev, promptTemplate: preset.template }));
                          setIsPromptEditedManually(false);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 font-medium"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: Live Contextual Prompt Studio & Sentence Generator */}
            <div className="lg:col-span-7 bg-slate-900/90 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5 flex flex-col justify-between">
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
                  <div>
                    <h3 className="text-base sm:text-lg font-extrabold text-white flex items-center gap-2">
                      <Sparkles className="w-5 h-5 text-amber-400" />
                      <span>Xüsusi Prompt ilə Kontekstual Nümunə Generatoru</span>
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Bazadakı istənilən sözü seçin və ya yeni söz yazın — öz xüsusi promptunuzla dərhal çoxlu kontekstual cümlələr yaradın.
                    </p>
                  </div>

                  <div className="flex items-center bg-slate-950 p-1 rounded-xl border border-slate-800 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setPromptSourceMode('existing');
                        setIsPromptEditedManually(false);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                        promptSourceMode === 'existing'
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Bazadakı Söz
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPromptSourceMode('new');
                        setIsPromptEditedManually(false);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                        promptSourceMode === 'new'
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Yeni Söz Yaz
                    </button>
                  </div>
                </div>

                {/* Word Selection: Existing vs New */}
                {promptSourceMode === 'existing' ? (
                  <div className="space-y-3">
                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={promptWordSearch}
                        onChange={(e) => setPromptWordSearch(e.target.value)}
                        placeholder="Lüğətinzdən söz axtarın (məs: gather, resilient, query)..."
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-10 pr-4 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-amber-500"
                      />
                    </div>

                    <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto p-1">
                      {filteredPromptWords.map((w) => {
                        const isChosen = selectedExistingWord?.id === w.id;
                        return (
                          <button
                            key={w.id}
                            type="button"
                            onClick={() => {
                              setSelectedExistingId(w.id);
                              setIsPromptEditedManually(false);
                            }}
                            className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all ${
                              isChosen
                                ? 'bg-amber-500 text-slate-950 border-amber-400'
                                : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600'
                            }`}
                          >
                            <span>{w.word}</span>
                            <span
                              className={`ml-1.5 font-normal ${
                                isChosen ? 'text-slate-900' : 'text-slate-500'
                              }`}
                            >
                              ({w.az})
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="text-xs font-bold text-slate-300 block mb-1">
                        İngilis Sözü / İfadəsi *
                      </label>
                      <input
                        type="text"
                        value={customTargetWord}
                        onChange={(e) => {
                          setCustomTargetWord(e.target.value);
                          setIsPromptEditedManually(false);
                        }}
                        placeholder="Məs: discrepancy, leverage..."
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white font-bold focus:outline-none focus:border-amber-500"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-300 block mb-1">
                        Azərbaycan Mənası (İstəyə bağlı)
                      </label>
                      <input
                        type="text"
                        value={customTargetAz}
                        onChange={(e) => {
                          setCustomTargetAz(e.target.value);
                          setIsPromptEditedManually(false);
                        }}
                        placeholder="AI avtomatik tapa bilər"
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-amber-500"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-300 block mb-1">
                        Hədəf Səviyyə
                      </label>
                      <select
                        value={customTargetLevel}
                        onChange={(e) => {
                          setCustomTargetLevel(e.target.value as WordItem['level']);
                          setIsPromptEditedManually(false);
                        }}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-amber-500"
                      >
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
                )}

                {/* Resolved / Editable Custom Prompt Box */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-300">
                      İcra Olunacaq Xüsusi Prompt (İstədiyiniz kimi dəyişə bilərsiniz)
                    </label>
                    {isPromptEditedManually && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsPromptEditedManually(false);
                          setCustomPromptOverride('');
                        }}
                        className="text-[11px] text-amber-400 hover:underline"
                      >
                        Şablondan yenilə
                      </button>
                    )}
                  </div>

                  <textarea
                    rows={4}
                    value={resolvedPromptPreview}
                    onChange={(e) => {
                      setCustomPromptOverride(e.target.value);
                      setIsPromptEditedManually(true);
                    }}
                    placeholder="Söz üçün xüsusi tələbinizi bura yazın..."
                    className="w-full bg-slate-950 border border-amber-500/40 rounded-xl p-3.5 text-xs sm:text-sm text-slate-100 leading-relaxed focus:outline-none focus:border-amber-400"
                  />

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleGenerateWithCustomPrompt}
                      disabled={isGeneratingCustom}
                      className="flex items-center gap-2 px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs sm:text-sm shadow-lg shadow-amber-500/15 disabled:opacity-50 transition-all active:scale-95"
                    >
                      <Sparkles className={`w-4 h-4 ${isGeneratingCustom ? 'animate-spin' : ''}`} />
                      <span>
                        {isGeneratingCustom
                          ? 'Gemini AI Kontekstual Cümlələri Yaradır...'
                          : 'Xüsusi Prompt ilə Cümlələr Yarat'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Generated Contextual Examples Result Card */}
                {customGenResult && (
                  <div className="pt-4 border-t border-slate-800 space-y-4">
                    <div className="bg-slate-950 border border-emerald-500/30 rounded-2xl p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="text-lg font-extrabold text-white">
                            {customGenResult.word}
                          </span>
                          {customGenResult.phonetic && (
                            <span className="text-xs font-mono text-amber-300">
                              {customGenResult.phonetic}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => speakText(customGenResult.word)}
                            className="p-1.5 rounded-lg bg-slate-900 text-slate-300 hover:text-amber-400"
                            title="Səsləndir"
                          >
                            <Volume2 className="w-4 h-4" />
                          </button>
                        </div>
                        <span className="text-sm font-bold text-emerald-400">
                          {customGenResult.az}
                        </span>
                      </div>

                      {customGenResult.usageTip && (
                        <div className="text-xs text-sky-200 bg-sky-500/10 border border-sky-500/20 rounded-xl px-3 py-2">
                          <strong className="text-sky-300">Kontekst & Qrammatika Qeydi:</strong>{' '}
                          {customGenResult.usageTip}
                        </div>
                      )}

                      {customGenResult.mnemonic && (
                        <div className="text-xs text-amber-200 bg-amber-500/10 border border-amber-500/20 rounded-xl px-3 py-2">
                          <strong className="text-amber-300">Yaddaş Kodu:</strong>{' '}
                          {customGenResult.mnemonic}
                        </div>
                      )}

                      {customGenResult.collocations.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {customGenResult.collocations.map((col, idx) => (
                            <span
                              key={idx}
                              className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-[11px] font-mono text-slate-300"
                            >
                              {col}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Editable Generated Sentences List */}
                    <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                      {customGenResult.examples.map((ex, idx) => (
                        <div
                          key={idx}
                          className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-500/15 text-amber-300">
                              {idx + 1}. {ex.context}
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => speakText(ex.en)}
                                className="p-1.5 text-slate-400 hover:text-amber-400"
                                title="Cümləni dinlə"
                              >
                                <Volume2 className="w-3.5 h-3.5" />
                              </button>
                              {customGenResult.examples.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setCustomGenResult((prev) =>
                                      prev
                                        ? {
                                            ...prev,
                                            examples: prev.examples.filter((_, i) => i !== idx),
                                          }
                                        : null
                                    )
                                  }
                                  className="p-1.5 text-slate-500 hover:text-rose-400"
                                  title="Bu cümləni sil"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          <input
                            type="text"
                            value={ex.en}
                            onChange={(e) =>
                              setCustomGenResult((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      examples: prev.examples.map((item, i) =>
                                        i === idx ? { ...item, en: e.target.value } : item
                                      ),
                                    }
                                  : null
                              )
                            }
                            className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs sm:text-sm text-white font-medium focus:outline-none focus:border-amber-500"
                          />
                          <input
                            type="text"
                            value={ex.az}
                            onChange={(e) =>
                              setCustomGenResult((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      examples: prev.examples.map((item, i) =>
                                        i === idx ? { ...item, az: e.target.value } : item
                                      ),
                                    }
                                  : null
                              )
                            }
                            className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-amber-500"
                          />
                        </div>
                      ))}
                    </div>

                    {/* Save / Practice Action Bar */}
                    <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
                      <button
                        type="button"
                        onClick={() => handleSaveCustomPromptResult(false)}
                        className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs shadow-md"
                      >
                        {promptSourceMode === 'existing'
                          ? 'Cümlələri Sözə Birləşdir & Saxla'
                          : 'Yeni Söz Kimi Lüğətə Saxla'}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSaveCustomPromptResult(true)}
                        className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 font-bold text-xs"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>Saxla və Cümlə Oyunlarında Məşq Et</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 1: SMART SINGLE WORD CREATOR ==================== */}
      {activeTab === 'single_ai' && (
        <form
          onSubmit={handleSaveSingleWord}
          className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 space-y-6"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-slate-800">
            <div>
              <h2 className="text-lg font-bold text-white">Ağıllı Söz və Çoxlu Cümlə Yaradıcısı</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Sadəcə İngilis sözünü (və ya yalnız Azərbaycanca mənasını) yazın — AI qalan bütün tərcümə, yaddaş kodu və 6 fərqli cümləni özü doldursun.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handlePublicDictionaryLookup}
                disabled={isDictFetching}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-sky-300 text-xs font-semibold disabled:opacity-50"
              >
                <Globe className={`w-4 h-4 ${isDictFetching ? 'animate-spin' : ''}`} />
                <span>{isDictFetching ? 'Axtarılır...' : 'Lüğət API-dən Çək'}</span>
              </button>

              <button
                type="button"
                onClick={handleAiAutoFillSingle}
                disabled={isAiFilling}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-md disabled:opacity-50"
              >
                <Sparkles className={`w-4 h-4 ${isAiFilling ? 'animate-spin' : ''}`} />
                <span>{isAiFilling ? 'Gemini AI Hazırlayır...' : 'AI ilə Tam Doldur (6 Cümlə + Kod)'}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="text-xs font-bold text-slate-300 block mb-1.5">İngilis Sözü və ya İfadəsi *</label>
              <input
                type="text"
                value={wordInput}
                onChange={(e) => setWordInput(e.target.value)}
                placeholder="Məs: meticulous, bottleneck..."
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white font-bold focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-300 block mb-1.5">Azərbaycan Mənası *</label>
              <input
                type="text"
                value={azInput}
                onChange={(e) => setAzInput(e.target.value)}
                placeholder="Məs: çox diqqətli, dəqiq (AI də yaza bilər)"
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white font-semibold focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-300 block mb-1.5">AI üçün Xüsusi Sahə Qeydi (İstəyə bağlı)</label>
              <input
                type="text"
                value={contextHintInput}
                onChange={(e) => setContextHintInput(e.target.value)}
                placeholder="Məs: Maliyyə, SQL, IELTS, Tibb..."
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-400 block mb-1">Transkripsiya (IPA)</label>
              <input
                type="text"
                value={phoneticInput}
                onChange={(e) => setPhoneticInput(e.target.value)}
                placeholder="/məˈtɪk.jə.ləs/"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-amber-300 font-mono focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-400 block mb-1">Nitq Hissəsi</label>
              <select
                value={posInput}
                onChange={(e) => setPosInput(e.target.value as WordItem['partOfSpeech'])}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
              >
                <option value="noun">İsim (noun)</option>
                <option value="verb">Fel (verb)</option>
                <option value="adj">Sifət (adj)</option>
                <option value="adv">Zərf (adv)</option>
                <option value="phrase">İfadə (phrase)</option>
                <option value="idiom">İdiom</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-400 block mb-1">Səviyyə</label>
              <select
                value={levelInput}
                onChange={(e) => setLevelInput(e.target.value as WordItem['level'])}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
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

            <div>
              <label className="text-xs font-semibold text-slate-400 block mb-1">Kateqoriya</label>
              <input
                type="text"
                value={categoryInput}
                onChange={(e) => setCategoryInput(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-400 block mb-1">Yaddaş Kodlaması (Mnemonika)</label>
              <input
                type="text"
                value={mnemonicInput}
                onChange={(e) => setMnemonicInput(e.target.value)}
                placeholder="Sözü xatırladan assosiasiya..."
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-400 block mb-1">Söz Birləşmələri (vergüllə)</label>
              <input
                type="text"
                value={collocationsInput}
                onChange={(e) => setCollocationsInput(e.target.value)}
                placeholder="meticulous research, meticulous planning..."
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-400 block mb-1">Sinonimlər (vergüllə)</label>
              <input
                type="text"
                value={synonymsInput}
                onChange={(e) => setSynonymsInput(e.target.value)}
                placeholder="thorough, precise, careful..."
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          {/* Category Tags Selector */}
          <div className="space-y-2 pt-2 border-t border-slate-800/80">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-amber-400" />
                <span>Kateqoriya Tag-ları (Dashboard filtri üçün)</span>
              </label>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={customStudioTagInput}
                  onChange={(e) => setCustomStudioTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const norm = normalizeTag(customStudioTagInput);
                      if (norm) {
                        setSelectedTagsInput((prev) => normalizeTagList([...prev, norm]));
                        setCustomStudioTagInput('');
                      }
                    }
                  }}
                  placeholder="Özəl tag (məs: IELTS)..."
                  className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1 text-xs text-white focus:outline-none focus:border-amber-500"
                />
                <button
                  type="button"
                  onClick={() => {
                    const norm = normalizeTag(customStudioTagInput);
                    if (norm) {
                      setSelectedTagsInput((prev) => normalizeTagList([...prev, norm]));
                      setCustomStudioTagInput('');
                    }
                  }}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-amber-300 whitespace-nowrap shrink-0"
                >
                  + Əlavə et
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {PRESET_WORD_TAGS.map((tag) => {
                const active = selectedTagsInput.some(
                  (t) => t.toLocaleLowerCase('az-AZ') === tag.toLocaleLowerCase('az-AZ')
                );
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() =>
                      setSelectedTagsInput((prev) =>
                        active
                          ? prev.filter(
                              (t) => t.toLocaleLowerCase('az-AZ') !== tag.toLocaleLowerCase('az-AZ')
                            )
                          : [...prev, tag]
                      )
                    }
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

              {selectedTagsInput
                .filter(
                  (t) =>
                    !PRESET_WORD_TAGS.some(
                      (p) => p.toLocaleLowerCase('az-AZ') === t.toLocaleLowerCase('az-AZ')
                    )
                )
                .map((customTag) => (
                  <button
                    key={customTag}
                    type="button"
                    onClick={() =>
                      setSelectedTagsInput((prev) => prev.filter((item) => item !== customTag))
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500 text-slate-950 whitespace-nowrap shrink-0"
                  >
                    <span>#{customTag}</span>
                    <X className="w-3 h-3" />
                  </button>
                ))}
            </div>
          </div>

          {/* Dynamic Multi-Example Editor */}
          <div className="space-y-3 pt-2 border-t border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
                Nümunə Cümlələr ({draftExamples.length} ədəd) — İstədiyiniz qədər cümlə əlavə edin
              </span>
              <button
                type="button"
                onClick={() =>
                  setDraftExamples((prev) => [
                    ...prev,
                    { en: '', az: '', context: `Nümunə ${prev.length + 1}`, source: 'user' },
                  ])
                }
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-amber-300"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Cümlə Sətri Əlavə Et</span>
              </button>
            </div>

            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {draftExamples.map((ex, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 md:grid-cols-12 gap-2 bg-slate-950/90 border border-slate-800 rounded-xl p-3 items-center"
                >
                  <input
                    type="text"
                    value={ex.context}
                    onChange={(e) =>
                      setDraftExamples((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, context: e.target.value } : item))
                      )
                    }
                    placeholder="Kontekst"
                    className="md:col-span-2 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2 text-xs text-amber-300 font-semibold focus:outline-none focus:border-amber-500"
                  />
                  <input
                    type="text"
                    value={ex.en}
                    onChange={(e) =>
                      setDraftExamples((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, en: e.target.value } : item))
                      )
                    }
                    placeholder="İngiliscə nümunə cümlə..."
                    className="md:col-span-5 bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                  />
                  <input
                    type="text"
                    value={ex.az}
                    onChange={(e) =>
                      setDraftExamples((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, az: e.target.value } : item))
                      )
                    }
                    placeholder="Azərbaycanca tərcüməsi..."
                    className="md:col-span-4 bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-amber-500"
                  />
                  <div className="md:col-span-1 flex items-center justify-end gap-1">
                    {ex.en && (
                      <button
                        type="button"
                        onClick={() => speakText(ex.en)}
                        className="p-1.5 text-slate-400 hover:text-amber-400"
                        title="Dinlə"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {draftExamples.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setDraftExamples((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1.5 text-slate-500 hover:text-rose-400"
                        title="Sətri sil"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              className="px-7 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm shadow-lg shadow-emerald-500/15 transition-all active:scale-95"
            >
              Sözü və Bütün Cümlələri Yadda Saxla
            </button>
          </div>
        </form>
      )}

      {/* ==================== TAB 2: AI PROMPT & TEXT EXTRACTOR ==================== */}
      {activeTab === 'ai_prompt_extract' && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 bg-slate-950 p-1 rounded-xl border border-slate-800">
              <button
                onClick={() => setStudioMode('prompt')}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors ${
                  studioMode === 'prompt' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                Sərbəst AI Tapşırığı / Mövzu
              </button>
              <button
                onClick={() => setStudioMode('extract_text')}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors ${
                  studioMode === 'extract_text' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                Məqalə / Kitab Mətnindən Söz Çıxar
              </button>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={studioLevel}
                onChange={(e) => setStudioLevel(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-semibold"
              >
                <option value="A2">Səviyyə: A2</option>
                <option value="B1">Səviyyə: B1</option>
                <option value="B2">Səviyyə: B2</option>
                <option value="C1">Səviyyə: C1</option>
                <option value="Analitika">Analitika & Data</option>
                <option value="Biznes">Biznes & İdarəetmə</option>
              </select>

              <select
                value={studioCount}
                onChange={(e) => setStudioCount(Number(e.target.value))}
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-semibold"
              >
                <option value={5}>5 söz</option>
                <option value={8}>8 söz</option>
                <option value={12}>12 söz</option>
              </select>
            </div>
          </div>

          <textarea
            rows={5}
            value={studioText}
            onChange={(e) => setStudioText(e.target.value)}
            placeholder={
              studioMode === 'prompt'
                ? 'İstədiyiniz tapşırığı yazın — məsələn: "Beynəlxalq şirkətdə Data Analitik müsahibəsində ən çox işlənən 8 mürəkkəb fel və hər birinə aid çoxlu nümunə cümlələr hazırla"'
                : 'Oxuduğunuz İngilis məqaləsini, kitab abzasını, sənədi və ya e-poçt mətnini bura yapışdırın — AI ən vacib sözləri seçib tərcümə və çoxlu nümunə cümlələrlə hazırlayacaq...'
            }
            className="w-full bg-slate-950 border border-slate-700 rounded-2xl p-4 text-sm text-white focus:outline-none focus:border-amber-500"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {[
                'Beynəlxalq komanda iclasları üçün 8 vacib ifadə',
                'SQL, ETL və Data Keyfiyyəti üzrə 8 termin',
                'IELTS Speaking 7.5+ səviyyəli bağlayıcı və sifətlər',
              ].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setStudioMode('prompt');
                    setStudioText(preset);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-300"
                >
                  {preset}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleRunCustomStudio}
              disabled={!studioText.trim() || isRunningStudio}
              className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs disabled:opacity-40"
            >
              <Sparkles className={`w-4 h-4 ${isRunningStudio ? 'animate-spin' : ''}`} />
              <span>{isRunningStudio ? 'AI Sözləri və Cümlələri Qurur...' : 'AI ilə Generasiya Et'}</span>
            </button>
          </div>

          {studioResults.length > 0 && (
            <div className="pt-4 border-t border-slate-800 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-sm font-bold text-emerald-400">
                    Hazırdır: {studioResults.length} söz (hər birində 5 kontekst cümləsi + yaddaş kodu)
                  </span>
                  {studioAssistantNote && (
                    <p className="text-xs text-slate-400 mt-0.5">{studioAssistantNote}</p>
                  )}
                </div>
                <button
                  onClick={handleImportAllStudioWords}
                  className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs"
                >
                  Hamısını Proqrama Əlavə Et ({studioResults.length})
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {studioResults.map((w, idx) => (
                  <div
                    key={idx}
                    className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2.5 flex flex-col justify-between"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-white text-base">{w.word}</span>
                          <button
                            onClick={() => speakText(w.word)}
                            className="text-slate-400 hover:text-amber-400"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <span className="text-xs font-bold text-amber-400">{w.az}</span>
                      </div>

                      {w.mnemonic && (
                        <p className="text-[11px] text-amber-200/80 bg-amber-500/10 px-2.5 py-1 rounded-lg">
                          💡 {w.mnemonic}
                        </p>
                      )}

                      <p className="text-xs text-slate-200">1. {w.example}</p>
                      {(w.examples || []).slice(0, 2).map((ex, i) => (
                        <p key={i} className="text-xs text-slate-400">
                          {i + 2}. {ex.en}
                        </p>
                      ))}
                    </div>

                    <div className="flex justify-end pt-2 border-t border-slate-900">
                      <button
                        onClick={() => {
                          onAddWord({ ...w, id: maxWordId + 1 });
                          setStudioResults((prev) => prev.filter((_, i) => i !== idx));
                          if (soundEnabled) playSound('correct');
                          notify(`«${w.word}» bazaya əlavə edildi!`);
                        }}
                        className="text-xs font-bold text-emerald-400 hover:underline"
                      >
                        + Tək əlavə et
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 3: BULK LIST & EXTERNAL JSON FEED ==================== */}
      {activeTab === 'bulk_and_feed' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-slate-900/90 border border-slate-800 rounded-2xl p-6 space-y-4">
            <div>
              <h2 className="text-base font-bold text-white">Toplu Söz Siyahısı Əlavə Et</h2>
              <p className="text-xs text-slate-400 mt-1">
                Hər sətirdə ya sadəcə İngilis sözünü (məs: <code>ubiquitous</code>), ya da <code>söz - tərcümə</code> şəklində yazın. AI bütün siyahını avtomatik tərcümə edib cümlələrlə doldura bilir!
              </p>
            </div>

            <textarea
              rows={8}
              value={bulkListText}
              onChange={(e) => setBulkListText(e.target.value)}
              placeholder={`mitigate\nconsolidate - birləşdirmək\nscrutinize\nactionable insight - tətbiq edilə bilən anlayış`}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3.5 text-xs sm:text-sm font-mono text-white focus:outline-none focus:border-amber-500"
            />

            <div className="flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={handleQuickLocalBulkAdd}
                disabled={!bulkListText.trim() || isBulkAiRunning}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold text-xs disabled:opacity-40"
              >
                Birbaşa Əlavə Et (söz - tərcümə)
              </button>

              <button
                type="button"
                onClick={handleBulkAiEnrichAndAdd}
                disabled={!bulkListText.trim() || isBulkAiRunning}
                className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs disabled:opacity-40"
              >
                <Sparkles className={`w-4 h-4 ${isBulkAiRunning ? 'animate-spin' : ''}`} />
                <span>{isBulkAiRunning ? 'AI Emal Edir...' : 'AI ilə Tərcümə Et & Cümlələr Yarat'}</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 bg-slate-900/90 border border-slate-800 rounded-2xl p-6 space-y-4 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Globe className="w-5 h-5 text-sky-400" />
                <h2 className="text-base font-bold text-white">Xarici Açıq JSON Kanalından Yüklə</h2>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Öz GitHub Gist, ictimai JSON faylınız və ya açıq lüğət endpoint-iniz varsa, linki daxil edərək söz bazasını birbaşa sinxronlaşdıra bilərsiniz.
              </p>

              <input
                type="url"
                value={externalJsonUrl}
                onChange={(e) => setExternalJsonUrl(e.target.value)}
                placeholder="https://example.com/my-words.json"
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono focus:outline-none focus:border-amber-500"
              />

              <button
                type="button"
                onClick={handleImportFromJsonUrl}
                disabled={!externalJsonUrl.trim() || isFetchingUrl}
                className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs disabled:opacity-40"
              >
                {isFetchingUrl ? 'JSON Yüklənir...' : 'JSON URL-dən Sözləri İdxal Et'}
              </button>
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-1.5">
              <span className="text-[11px] font-bold text-slate-400 block">Dəstəklənən JSON Strukturu:</span>
              <pre className="text-[10px] font-mono text-slate-400 overflow-x-auto">{`[
  {
    "word": "ubiquitous",
    "az": "hər yerdə rast gəlinən",
    "example": "Cloud tools are ubiquitous.",
    "example_az": "Bulud alətləri hər yerdədir."
  }
]`}</pre>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 4: EXPAND EXISTING WORDS ==================== */}
      {activeTab === 'expand_existing' && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-white">Bazadakı Sözlərin Nümunələrini Artırın</h2>
              <p className="text-xs text-slate-400">
                İstənilən mövcud sözə 1 kliklə yeni AI cümlələri əlavə edin və ya birbaşa Cümlə Oyunlarına keçin.
              </p>
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={libraryQuery}
                onChange={(e) => setLibraryQuery(e.target.value)}
                placeholder="Bazadakı sözü axtar..."
                className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredExisting.map((w) => {
              const exCount = getRichExamplesForWord(w).length;
              const isBusy = enrichingWordId === w.id;
              return (
                <div
                  key={w.id}
                  className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-col justify-between space-y-3"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-white text-base">{w.word}</span>
                      <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 tabular-nums">
                        {exCount} cümlə
                      </span>
                    </div>
                    <p className="text-xs text-amber-400 font-semibold mt-0.5">{w.az}</p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-900">
                    <button
                      onClick={() => handleQuickEnrichExisting(w)}
                      disabled={isBusy}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-xs font-bold disabled:opacity-40"
                    >
                      <Sparkles className={`w-3.5 h-3.5 ${isBusy ? 'animate-spin' : ''}`} />
                      <span>{isBusy ? 'Yaradılır...' : '+AI Cümlələr'}</span>
                    </button>

                    <button
                      onClick={() => onSelectModeWithWord('sentences', w)}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Cümlə Oyunları</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
});
