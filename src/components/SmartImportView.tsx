import React, { useState, useMemo, useCallback, useRef } from 'react';
import {
  FileText,
  Upload,
  HardDriveDownload,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Download,
  Volume2,
} from 'lucide-react';
import { WordItem } from '../types';
import { getTodayDateString } from '../utils/leitner';
import { PRESET_WORD_TAGS, normalizeTagList } from '../utils/tags';
import { loadAiConfig } from '../utils/aiConfig';
import { addXP } from '../utils/gamification';
import {
  exportFullBackupJson,
  restoreStorageFromFullBackup,
  recordStudyActivity,
} from '../utils/activityTracker';
import { speakText, playSound } from '../utils/audio';

interface SmartImportViewProps {
  words: WordItem[];
  maxWordId: number;
  onAddMultipleWords: (words: WordItem[]) => void;
  onRestoreWords: (words: WordItem[]) => void;
  soundEnabled: boolean;
  onXpEarned?: (amount: number) => void;
}

type ImporterTab = 'analyzer' | 'csv_anki' | 'device_sync';

const COMMON_STOP_WORDS = new Set([
  'the','and','for','that','this','with','from','have','has','had','not','but','what','all','were','when',
  'your','can','said','there','use','each','which','she','how','their','will','other','about','out','many',
  'then','them','these','some','her','would','make','like','him','into','time','look','two','more','go',
  'see','no','way','could','my','than','first','been','call','who','its','now','find','long','down','day',
  'did','get','come','made','may','part','over','new','after','only','little','work','know','place','year',
  'live','back','give','most','very','our','just','name','good','man','think','say','great','where','help',
  'through','much','before','line','right','too','mean','old','any','same','tell','boy','follow','came',
  'want','show','also','around','form','three','small','set','put','end','does','another','well','large',
  'must','big','even','such','because','turn','here','why','ask','went','men','read','need','land','different',
  'home','move','try','kind','hand','picture','again','change','off','play','spell','air','away','animal',
  'house','point','page','letter','mother','answer','found','study','still','learn','should','america','world',
  'are','was','you','his','they','one','every','don','don\'t','we\'re','it\'s','that\'s','isn\'t','aren\'t',
]);

const SAMPLE_TEXTS = [
  {
    label: 'Biznes & Strategiya Məqaləsi',
    text: `Organizations that build resilient operations rarely rely on guesswork. Instead, leadership teams scrutinize quarterly benchmarks to mitigate unexpected revenue volatility. When stakeholders allocate capital toward scalable infrastructure, they foster sustainable momentum across emerging markets.`,
  },
  {
    label: 'YouTube Subtitri (.srt nümunəsi)',
    text: `1\n00:00:02,100 --> 00:00:06,400\nWelcome back! Today we're exploring how cognitive habits shape long-term retention.\n\n2\n00:00:06,800 --> 00:00:11,900\nWhen learners articulate complex ideas in authentic contexts, neural pathways consolidate rapidly.`,
  },
  {
    label: 'Data & Texnologiya Hesabatı',
    text: `High-throughput data pipelines require comprehensive anomaly detection to eliminate silent latency bottlenecks. Engineers must validate schema invariants before deploying automated aggregation workflows into production.`,
  },
];

function cleanSubtitleText(raw: string): string {
  return raw
    .replace(/^\d+\s*$/gm, '')
    .replace(/\d{2}:\d{2}:\d{2}[.,]\d{3}\s*-->\s*\d{2}:\d{2}:\d{2}[.,]\d{3}/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const SmartImportView: React.FC<SmartImportViewProps> = React.memo(({
  words,
  maxWordId,
  onAddMultipleWords,
  onRestoreWords,
  soundEnabled,
  onXpEarned,
}) => {
  const [activeTab, setActiveTab] = useState<ImporterTab>('analyzer');
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const showNotice = useCallback((text: string, type: 'success' | 'error' = 'success') => {
    setStatusBanner({ text, type });
  }, []);

  const existingByLower = useMemo(() => {
    const map = new Map<string, WordItem>();
    for (let i = 0; i < words.length; i++) {
      map.set(words[i].word.toLowerCase().trim(), words[i]);
    }
    return map;
  }, [words]);

  // ============================================================================
  // TAB 1: SMART TEXT & SUBTITLE ANALYZER
  // ============================================================================
  const [rawArticleText, setRawArticleText] = useState(SAMPLE_TEXTS[0].text);
  const [selectedUnknowns, setSelectedUnknowns] = useState<string[]>([]);
  const [manualAzMap, setManualAzMap] = useState<Record<string, string>>({});
  const [targetImportTag, setTargetImportTag] = useState<string>('Akademik');
  const [isAiExtracting, setIsAiExtracting] = useState(false);

  const cleanedArticle = useMemo(() => cleanSubtitleText(rawArticleText), [rawArticleText]);

  const { tokenizedSegments, unknownCandidates, knownCount, masteredInTextCount } = useMemo(() => {
    if (!cleanedArticle) {
      return {
        tokenizedSegments: [] as Array<{ raw: string; clean: string; status: 'plain' | 'mastered' | 'learning' | 'unknown' }>,
        unknownCandidates: [] as Array<{ word: string; count: number; sampleSentence: string }>,
        knownCount: 0,
        masteredInTextCount: 0,
      };
    }

    const parts = cleanedArticle.split(/([A-Za-z'-]+)/);
    const freqMap = new Map<string, number>();
    const sentenceList = cleanedArticle.split(/(?<=[.!?])\s+/);

    let knownHits = 0;
    let masteredHits = 0;

    const segments = parts.map((part) => {
      if (!/^[A-Za-z'-]+$/.test(part)) {
        return { raw: part, clean: '', status: 'plain' as const };
      }
      const lower = part.toLowerCase().replace(/^'+|'+$/g, '');
      const known = existingByLower.get(lower);
      if (known) {
        knownHits++;
        if (known.box >= 4) {
          masteredHits++;
          return { raw: part, clean: lower, status: 'mastered' as const };
        }
        return { raw: part, clean: lower, status: 'learning' as const };
      }

      if (lower.length >= 4 && !COMMON_STOP_WORDS.has(lower)) {
        freqMap.set(lower, (freqMap.get(lower) || 0) + 1);
        return { raw: part, clean: lower, status: 'unknown' as const };
      }
      return { raw: part, clean: lower, status: 'plain' as const };
    });

    const candidates = Array.from(freqMap.entries())
      .map(([word, count]) => {
        const sample =
          sentenceList.find((s) => new RegExp(`\\b${word}\\b`, 'i').test(s)) ||
          `Contextual usage of ${word}.`;
        return { word, count, sampleSentence: sample.trim() };
      })
      .sort((a, b) => b.count - a.count || b.word.length - a.word.length)
      .slice(0, 30);

    return {
      tokenizedSegments: segments,
      unknownCandidates: candidates,
      knownCount: knownHits,
      masteredInTextCount: masteredHits,
    };
  }, [cleanedArticle, existingByLower]);

  const toggleCandidate = useCallback((wordStr: string) => {
    setSelectedUnknowns((prev) =>
      prev.includes(wordStr) ? prev.filter((x) => x !== wordStr) : [...prev, wordStr]
    );
  }, []);

  const handleAiImportSelected = useCallback(async () => {
    if (selectedUnknowns.length === 0 || isAiExtracting) return;
    setIsAiExtracting(true);
    try {
      const aiConfig = loadAiConfig();
      const res = await fetch('/api/gemini/custom-studio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'batch_list',
          inputText: selectedUnknowns.slice(0, 15).join('\n'),
          level: 'B2',
          count: Math.min(15, selectedUnknowns.length),
          aiConfig,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success && Array.isArray(data.words) && data.words.length > 0) {
        const today = getTodayDateString();
        const created: WordItem[] = data.words.map((w: any, idx: number) => ({
          id: maxWordId + idx + 1,
          word: String(w.word || '').trim(),
          az: String(w.az || '').trim(),
          phonetic: w.phonetic || '',
          partOfSpeech: w.partOfSpeech || 'noun',
          level: w.level || 'B2',
          category: targetImportTag,
          tags: normalizeTagList([targetImportTag, w.category || '']),
          mnemonic: w.mnemonic || undefined,
          collocations: Array.isArray(w.collocations) ? w.collocations.map(String) : undefined,
          synonyms: Array.isArray(w.synonyms) ? w.synonyms.map(String) : undefined,
          example: w.example || '',
          example_az: w.example_az || '',
          examples: Array.isArray(w.examples) ? w.examples : [],
          box: 1,
          next_review: today,
          correct: 0,
          wrong: 0,
        }));

        onAddMultipleWords(created);
        setSelectedUnknowns([]);
        const xp = created.length * 5;
        addXP(xp);
        recordStudyActivity({ wordsStudied: created.length, xpEarned: xp });
        if (onXpEarned) onXpEarned(xp);
        if (soundEnabled) playSound('fanfare');
        showNotice(`${created.length} yeni söz AI ilə tərcümə edilib lüğətinizə əlavə olundu!`);
      } else {
        showNotice(
          data.error || 'AI servisi cavab vermədi — aşağıdakı "Oflayn Sürətli Əlavə Et" düyməsini istifadə edə bilərsiniz.',
          'error'
        );
      }
    } catch {
      showNotice('Şəbəkə xətası — oflayn əlavə rejimindən istifadə edin.', 'error');
    } finally {
      setIsAiExtracting(false);
    }
  }, [
    selectedUnknowns,
    isAiExtracting,
    maxWordId,
    targetImportTag,
    onAddMultipleWords,
    onXpEarned,
    soundEnabled,
    showNotice,
  ]);

  const handleOfflineQuickImport = useCallback(() => {
    if (selectedUnknowns.length === 0) return;
    const today = getTodayDateString();
    const created: WordItem[] = selectedUnknowns.map((wStr, idx) => {
      const cand = unknownCandidates.find((c) => c.word === wStr);
      const userAz = (manualAzMap[wStr] || '').trim() || 'Tərcümə əlavə edin';
      return {
        id: maxWordId + idx + 1,
        word: wStr,
        az: userAz,
        example: cand?.sampleSentence || `Contextual sentence with ${wStr}.`,
        example_az: userAz,
        category: targetImportTag,
        tags: [targetImportTag],
        level: 'B2',
        box: 1,
        next_review: today,
        correct: 0,
        wrong: 0,
      };
    });

    onAddMultipleWords(created);
    setSelectedUnknowns([]);
    const xp = created.length * 3;
    addXP(xp);
    recordStudyActivity({ wordsStudied: created.length, xpEarned: xp });
    if (onXpEarned) onXpEarned(xp);
    if (soundEnabled) playSound('correct');
    showNotice(`${created.length} söz birbaşa lüğət bazasına əlavə olundu!`);
  }, [
    selectedUnknowns,
    unknownCandidates,
    manualAzMap,
    maxWordId,
    targetImportTag,
    onAddMultipleWords,
    onXpEarned,
    soundEnabled,
    showNotice,
  ]);

  // ============================================================================
  // TAB 2: BULK CSV / TSV / ANKI (.TXT) IMPORTER
  // ============================================================================
  const [csvRawText, setCsvRawText] = useState(
    'scrutinize;diqqətlə araşdırmaq;Analysts scrutinize every metric.;Analitiklər hər metrikanı araşdırır.\nfeasible;mümkün, icra edilə bilən;Is this timeline feasible?;Bu vaxt cədvəli mümkündürmü?'
  );
  const [csvTag, setCsvTag] = useState<string>('Biznes');
  const csvFileInputRef = useRef<HTMLInputElement | null>(null);

  const parsedCsvRows = useMemo(() => {
    const lines = csvRawText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#'));

    const rows: Array<{
      word: string;
      az: string;
      example: string;
      example_az: string;
      isDuplicate: boolean;
    }> = [];

    for (const line of lines) {
      const delimiter = line.includes('\t')
        ? '\t'
        : line.includes(';')
        ? ';'
        : line.includes(',')
        ? ','
        : ' - ';
      const cols = line
        .split(delimiter)
        .map((c) => c.replace(/^"|"$/g, '').trim());

      if (cols.length >= 2 && cols[0] && cols[1]) {
        if (cols[0].toLowerCase() === 'word' && cols[1].toLowerCase().includes('az')) {
          continue; // skip CSV header row
        }
        const w = cols[0];
        const az = cols[1];
        const ex = cols[2] || `Practical usage of ${w}.`;
        const exAz = cols[3] || az;
        rows.push({
          word: w,
          az,
          example: ex,
          example_az: exAz,
          isDuplicate: existingByLower.has(w.toLowerCase()),
        });
      }
    }
    return rows;
  }, [csvRawText, existingByLower]);

  const handleUploadCsvFile = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCsvRawText(reader.result);
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  }, []);

  const handleImportParsedCsv = useCallback(() => {
    const freshRows = parsedCsvRows.filter((r) => !r.isDuplicate);
    if (freshRows.length === 0) {
      showNotice('Əlavə ediləcək yeni (təkrar olmayan) sətir tapılmadı.', 'error');
      return;
    }

    const today = getTodayDateString();
    const items: WordItem[] = freshRows.map((r, idx) => ({
      id: maxWordId + idx + 1,
      word: r.word,
      az: r.az,
      example: r.example,
      example_az: r.example_az,
      category: csvTag,
      tags: [csvTag],
      level: 'B2',
      box: 1,
      next_review: today,
      correct: 0,
      wrong: 0,
    }));

    onAddMultipleWords(items);
    const xp = items.length * 4;
    addXP(xp);
    recordStudyActivity({ wordsStudied: items.length, xpEarned: xp });
    if (onXpEarned) onXpEarned(xp);
    if (soundEnabled) playSound('fanfare');
    showNotice(`${items.length} söz CSV / Anki cədvəlindən uğurla idxal olundu!`);
  }, [parsedCsvRows, maxWordId, csvTag, onAddMultipleWords, onXpEarned, soundEnabled, showNotice]);

  // ============================================================================
  // TAB 3: FULL CROSS-DEVICE BACKUP SYNC (JSON Export & Import)
  // ============================================================================
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  const handleRestoreFullBackupFile = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || '{}'));
          const restoredWords = restoreStorageFromFullBackup(parsed);
          if (!restoredWords) {
            showNotice('Yedək faylının formatı düzgün deyil.', 'error');
            return;
          }
          onRestoreWords(restoredWords);
          if (soundEnabled) playSound('fanfare');
          showNotice(
            `Tam yedək bərpa olundu (${restoredWords.length} söz, XP və aktivlik tarixçəsi sinxronlaşdırıldı)!`
          );
        } catch {
          showNotice('JSON faylı oxunarkən xəta baş verdi.', 'error');
        }
      };
      reader.readAsText(file, 'utf-8');
      e.target.value = '';
    },
    [onRestoreWords, soundEnabled, showNotice]
  );

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-800">
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            Mətn Analizatoru, CSV / Anki İdxalı və Yedəkləmə
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            İstənilən məqalə və ya YouTube subtitrindən bilmədiyiniz sözləri çıxarın, hazır cədvəlləri yükləyin və ya cihazlararası tam nüsxə köçürün.
          </p>
        </div>

        <div
          role="tablist"
          className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-xl self-start"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'analyzer'}
            onClick={() => setActiveTab('analyzer')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'analyzer'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Məqalə & Subtitr</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'csv_anki'}
            onClick={() => setActiveTab('csv_anki')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'csv_anki'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>CSV / Excel / Anki</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'device_sync'}
            onClick={() => setActiveTab('device_sync')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'device_sync'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <HardDriveDownload className="w-3.5 h-3.5" />
            <span>Cihaz Sinxronizasiyası</span>
          </button>
        </div>
      </div>

      {statusBanner && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-slate-900 border border-slate-800 text-xs">
          <div className="flex items-center gap-2">
            {statusBanner.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            )}
            <span className="text-slate-100 font-medium">{statusBanner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            className="text-slate-400 hover:text-white"
          >
            Bağla
          </button>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 1: ARTICLE & SUBTITLE ANALYZER                                  */}
      {/* =================================================================== */}
      {activeTab === 'analyzer' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Input + Interactive Color-Coded Reader */}
          <div className="lg:col-span-7 bg-slate-900/90 border border-slate-800 rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-white">1. Məqalə və ya .SRT Subtitr Yapışdırın</h2>
              <div className="flex flex-wrap items-center gap-1.5">
                {SAMPLE_TEXTS.map((sample) => (
                  <button
                    key={sample.label}
                    type="button"
                    onClick={() => {
                      setRawArticleText(sample.text);
                      setSelectedUnknowns([]);
                    }}
                    className="px-2.5 py-1 rounded-md bg-slate-950 hover:bg-slate-800 border border-slate-800 text-[11px] font-medium text-slate-300 transition-colors whitespace-nowrap shrink-0"
                  >
                    {sample.label}
                  </button>
                ))}
              </div>
            </div>

            <textarea
              rows={5}
              value={rawArticleText}
              onChange={(e) => setRawArticleText(e.target.value)}
              placeholder="İngiliscə məqaləni, kitab abzasını və ya YouTube .srt subtitr mətnini bura yapışdırın..."
              className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl p-4 text-xs sm:text-sm text-slate-100 leading-relaxed focus:outline-none"
            />

            {/* Highlighted Reader */}
            <div className="space-y-2 pt-3 border-t border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                <span>Rənglənmiş Analiz Oxuyucusu (Yeni sözə klikləyib seçin):</span>
                <span className="font-mono tabular-nums">
                  Bazada var: {knownCount} (Qutu 4–5: {masteredInTextCount}) · Yeni namizəd:{' '}
                  {unknownCandidates.length}
                </span>
              </div>

              <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 text-xs sm:text-sm leading-7 text-slate-300 max-h-64 overflow-y-auto">
                {tokenizedSegments.map((seg, idx) => {
                  if (seg.status === 'plain') return <span key={idx}>{seg.raw}</span>;
                  if (seg.status === 'mastered') {
                    return (
                      <span
                        key={idx}
                        title="Tam mənimsənilmiş söz (Qutu 4–5)"
                        className="text-emerald-400 font-medium"
                      >
                        {seg.raw}
                      </span>
                    );
                  }
                  if (seg.status === 'learning') {
                    return (
                      <span
                        key={idx}
                        title="Hazırda öyrənilir (Qutu 1–3)"
                        className="text-sky-400 font-medium"
                      >
                        {seg.raw}
                      </span>
                    );
                  }

                  const isPicked = selectedUnknowns.includes(seg.clean);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => toggleCandidate(seg.clean)}
                      className={`px-1 rounded transition-colors font-medium ${
                        isPicked
                          ? 'bg-amber-500 text-slate-950 font-bold'
                          : 'text-amber-300 underline decoration-amber-500/50 hover:bg-amber-500/20'
                      }`}
                    >
                      {seg.raw}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Extracted Unknown Words Selection & Import */}
          <div className="lg:col-span-5 bg-slate-900/90 border border-slate-800 rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800">
              <div>
                <h2 className="text-base font-bold text-white">
                  2. Aşkarlanan Yeni Sözlər ({unknownCandidates.length})
                </h2>
                <p className="text-xs text-slate-400">
                  Seçilmiş: <span className="font-mono tabular-nums text-amber-400">{selectedUnknowns.length}</span> söz
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  setSelectedUnknowns(
                    selectedUnknowns.length === unknownCandidates.length
                      ? []
                      : unknownCandidates.slice(0, 12).map((c) => c.word)
                  )
                }
                className="text-xs font-medium text-sky-400 hover:text-sky-300 whitespace-nowrap shrink-0"
              >
                {selectedUnknowns.length > 0 ? 'Seçimi təmizlə' : 'İlk 12-ni seç'}
              </button>
            </div>

            <div className="max-h-72 overflow-y-auto divide-y divide-slate-800/80 pr-1">
              {unknownCandidates.map((cand) => {
                const checked = selectedUnknowns.includes(cand.word);
                return (
                  <div key={cand.word} className="py-2.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="flex items-center gap-2.5 cursor-pointer min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCandidate(cand.word)}
                          className="rounded border-slate-700 bg-slate-950 text-amber-500 focus:ring-0"
                        />
                        <span className="text-sm font-semibold text-white truncate">
                          {cand.word}
                        </span>
                        <span className="text-xs font-mono tabular-nums text-slate-500">
                          ×{cand.count}
                        </span>
                      </label>

                      <button
                        type="button"
                        onClick={() => speakText(cand.word)}
                        className="text-slate-400 hover:text-sky-400 p-1"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {checked && (
                      <input
                        type="text"
                        value={manualAzMap[cand.word] || ''}
                        onChange={(e) =>
                          setManualAzMap((prev) => ({ ...prev, [cand.word]: e.target.value }))
                        }
                        placeholder="İstəyə bağlı: Öz tərcümənizi yazın (AI avtomatik də tapır)"
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
                      />
                    )}
                  </div>
                );
              })}

              {unknownCandidates.length === 0 && (
                <p className="py-8 text-center text-xs text-slate-400">
                  Bu mətndəki bütün əsas sözlər artıq lüğət bazanızda mövcuddur!
                </p>
              )}
            </div>

            <div className="space-y-3 pt-3 border-t border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-slate-400">Kateqoriya etiketi:</span>
                <select
                  value={targetImportTag}
                  onChange={(e) => setTargetImportTag(e.target.value)}
                  className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none"
                >
                  {PRESET_WORD_TAGS.map((tag) => (
                    <option key={tag} value={tag}>
                      {tag}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  disabled={selectedUnknowns.length === 0 || isAiExtracting}
                  onClick={handleAiImportSelected}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 text-xs font-bold transition-colors"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>
                    {isAiExtracting
                      ? 'AI tərcümə və cümlələr hazırlayır...'
                      : `AI ilə Tərcümə & Nümunə Yarat (${selectedUnknowns.length})`}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={selectedUnknowns.length === 0}
                  onClick={handleOfflineQuickImport}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 text-xs font-semibold border border-slate-700 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Sürətli Oflayn Əlavə Et</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: BULK CSV / EXCEL / ANKI IMPORTER                             */}
      {/* =================================================================== */}
      {activeTab === 'csv_anki' && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800">
            <div className="space-y-0.5">
              <h2 className="text-base sm:text-lg font-bold text-white">
                Toplu CSV, Excel (TSV) və Anki (.txt) Siyahı İdxalı
              </h2>
              <p className="text-xs text-slate-400">
                Hər sətirdə <code className="font-mono text-amber-400">söz ; tərcümə ; nümunə cümlə ; tərcüməsi</code> formatında yapışdırın və ya fayl seçin.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <input
                ref={csvFileInputRef}
                type="file"
                accept=".csv,.tsv,.txt"
                onChange={handleUploadCsvFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => csvFileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white border border-slate-700 transition-colors whitespace-nowrap shrink-0"
              >
                <Upload className="w-3.5 h-3.5 text-sky-400" />
                <span>.CSV / .TXT Fayl Seç</span>
              </button>

              <select
                value={csvTag}
                onChange={(e) => setCsvTag(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none"
              >
                {PRESET_WORD_TAGS.map((tag) => (
                  <option key={tag} value={tag}>
                    Etiket: {tag}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <textarea
            rows={5}
            value={csvRawText}
            onChange={(e) => setCsvRawText(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl p-4 text-xs font-mono text-slate-200 focus:outline-none"
          />

          {/* Parsed Table Preview */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-400 font-mono tabular-nums">
              <span>Önizləmə Cədvəli ({parsedCsvRows.length} sətir oxundu)</span>
              <span>
                Yeni: {parsedCsvRows.filter((r) => !r.isDuplicate).length} · Təkrar keçiləcək:{' '}
                {parsedCsvRows.filter((r) => r.isDuplicate).length}
              </span>
            </div>

            <div className="border border-slate-800 rounded-xl overflow-hidden max-h-60 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">Söz</th>
                    <th className="py-2.5 px-3 font-semibold">Azərbaycanca</th>
                    <th className="py-2.5 px-3 font-semibold hidden sm:table-cell">Nümunə</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {parsedCsvRows.slice(0, 30).map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-800/30">
                      <td className="py-2.5 px-3 font-semibold text-white">{row.word}</td>
                      <td className="py-2.5 px-3 text-slate-300">{row.az}</td>
                      <td className="py-2.5 px-3 text-slate-400 hidden sm:table-cell truncate max-w-xs">
                        {row.example}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {row.isDuplicate ? (
                          <span className="text-slate-500">Mövcuddur</span>
                        ) : (
                          <span className="text-emerald-400">Yeni</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleImportParsedCsv}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>
                Yeni Sözləri Bazaya Yüklə ({parsedCsvRows.filter((r) => !r.isDuplicate).length})
              </span>
            </button>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 3: FULL DEVICE SYNC BACKUP (JSON Export & Import)               */}
      {/* =================================================================== */}
      {activeTab === 'device_sync' && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 space-y-6">
          <div className="space-y-1 pb-4 border-b border-slate-800">
            <h2 className="text-base sm:text-lg font-bold text-white">
              Cihazlararası Tam Yedəkləmə və Köçürmə (Hesabsız & Oflayn)
            </h2>
            <p className="text-xs sm:text-sm text-slate-400">
              Bütün lüğət bazanızı ({words.length} söz), Leitner qutu səviyyələrini, XP xallarını, gündəlik zənciri, Pomodoro və aktivlik xəritəsini tək JSON faylı kimi endirib digər cihazda bərpa edin.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-1.5">
                <h3 className="text-sm font-bold text-white">1. Tam Nüsxəni Endir (Export)</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Kompüter və ya telefonunuzdakı cari irəliləyişi tam qorumaq üçün ehtiyat faylı yadda saxlayın.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  exportFullBackupJson(words);
                  showNotice('Tam yedək faylı cihazınıza endirildi!');
                }}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-4 h-4" />
                <span>Tam Yedək (.JSON) Endir</span>
              </button>
            </div>

            <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-1.5">
                <h3 className="text-sm font-bold text-white">2. Tam Nüsxəni Bərpa Et (Import)</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Digər cihazdan endirdiyiniz <code className="font-mono text-slate-300">.json</code> yedək faylını seçərək bütün sözləri və statistikaları sinxronlaşdırın.
                </p>
              </div>
              <input
                ref={backupInputRef}
                type="file"
                accept=".json"
                onChange={handleRestoreFullBackupFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => backupInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold border border-slate-700 transition-colors whitespace-nowrap shrink-0"
              >
                <Upload className="w-4 h-4 text-amber-400" />
                <span>Yedək Faylını Yüklə və Bərpa Et</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});

SmartImportView.displayName = 'SmartImportView';
