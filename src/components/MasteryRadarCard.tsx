import React, { useState, useMemo, useCallback } from 'react';
import {
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  Tooltip,
} from 'recharts';
import { Compass, Volume2, ArrowRight, BookOpen, Layers, Plus } from 'lucide-react';
import { WordItem, LearningMode } from '../types';
import { speakText } from '../utils/audio';

interface MasteryRadarCardProps {
  words: WordItem[];
  onSelectModeWithWord: (mode: LearningMode, word: WordItem) => void;
  onSelectMode: (mode: LearningMode) => void;
}

type RadarViewMode = 'both' | 'grammar' | 'themes';
type GrammarBucketKey = 'noun' | 'verb' | 'adj' | 'adv' | 'phrase' | 'idiom';
type ThemeBucketKey =
  | 'data_analytics'
  | 'it_systems'
  | 'business_finance'
  | 'leadership_comm'
  | 'academic_research'
  | 'general_daily';

export interface RadarDatum {
  key: string;
  domainType: 'grammar' | 'theme';
  axisLabel: string;
  fullTitle: string;
  proficiency: number;
  accuracy: number;
  wordCount: number;
  masteredCount: number;
  testedCount: number;
  avgBox: number;
  priorityWords: WordItem[];
}

const GRAMMAR_DEFINITIONS: Array<{
  key: GrammarBucketKey;
  axisLabel: string;
  fullTitle: string;
}> = [
  { key: 'noun', axisLabel: 'İsimlər', fullTitle: 'İsimlər (Nouns)' },
  { key: 'verb', axisLabel: 'Fellər', fullTitle: 'Fellər (Verbs)' },
  { key: 'adj', axisLabel: 'Sifətlər', fullTitle: 'Sifətlər (Adjectives)' },
  { key: 'adv', axisLabel: 'Zərflər', fullTitle: 'Zərflər (Adverbs)' },
  { key: 'phrase', axisLabel: 'İfadələr', fullTitle: 'Sabit İfadələr (Phrases)' },
  { key: 'idiom', axisLabel: 'İdiomlar', fullTitle: 'İdiomlar (Idioms)' },
];

const THEME_DEFINITIONS: Array<{
  key: ThemeBucketKey;
  axisLabel: string;
  fullTitle: string;
}> = [
  { key: 'data_analytics', axisLabel: 'Data & SQL', fullTitle: 'Data Elmi, SQL və Analitika' },
  { key: 'it_systems', axisLabel: 'İT & Sistem', fullTitle: 'İT, Proqramlaşdırma və Arxitektura' },
  { key: 'business_finance', axisLabel: 'Biznes', fullTitle: 'Biznes, Strategiya və Maliyyə' },
  { key: 'leadership_comm', axisLabel: 'Ünsiyyət', fullTitle: 'Liderlik, Təqdimat və Ünsiyyət' },
  { key: 'academic_research', axisLabel: 'Akademik', fullTitle: 'Akademik Təhlil və Elm' },
  { key: 'general_daily', axisLabel: 'Gündəlik', fullTitle: 'Gündəlik Həyat və Ümumi Lüğət' },
];

const BOX_STAGE_SCORE: Record<number, number> = {
  1: 15,
  2: 35,
  3: 60,
  4: 82,
  5: 100,
};

function resolveGrammarBucket(w: WordItem): GrammarBucketKey {
  if (
    w.partOfSpeech === 'noun' ||
    w.partOfSpeech === 'verb' ||
    w.partOfSpeech === 'adj' ||
    w.partOfSpeech === 'adv' ||
    w.partOfSpeech === 'phrase' ||
    w.partOfSpeech === 'idiom'
  ) {
    return w.partOfSpeech;
  }
  const clean = w.word.trim().toLowerCase();
  if (clean.split(/\s+/).length >= 3) return 'idiom';
  if (clean.includes(' ')) return 'phrase';
  if (clean.endsWith('ly') && clean.length > 4) return 'adv';
  return 'noun';
}

function resolveThemeBucket(w: WordItem): ThemeBucketKey {
  if (Array.isArray(w.tags) && w.tags.length > 0) {
    const tagLower = w.tags.map((t) => String(t).toLocaleLowerCase('az-AZ'));
    if (tagLower.includes('analitika')) return 'data_analytics';
    if (tagLower.includes('i̇t') || tagLower.includes('it')) return 'it_systems';
    if (tagLower.includes('biznes')) return 'business_finance';
    if (tagLower.includes('ünsiyyət') || tagLower.includes('unsiyyet')) return 'leadership_comm';
    if (tagLower.includes('akademik')) return 'academic_research';
    if (tagLower.includes('gündəlik') || tagLower.includes('gundelik')) return 'general_daily';
  }

  const cat = (w.category || '').toLowerCase();
  const lvl = (w.level || '').toLowerCase();

  if (
    cat.includes('sql') ||
    cat.includes('data') ||
    cat.includes('məlumat') ||
    cat.includes('statistika') ||
    cat.includes('power bi') ||
    cat.includes('vizual') ||
    cat.includes('analitika') ||
    cat.includes('metrika') ||
    lvl === 'analitika'
  ) {
    return 'data_analytics';
  }

  if (
    cat.includes('proqram') ||
    cat.includes('sistem') ||
    cat.includes('arxitektura') ||
    cat.includes('performans') ||
    cat.includes('təhlükəsizlik') ||
    cat.includes('texnologiya') ||
    cat.includes('inteqrasiya') ||
    cat.includes('ux') ||
    lvl === 'i̇t' ||
    lvl === 'it'
  ) {
    return 'it_systems';
  }

  if (
    cat.includes('biznes') ||
    cat.includes('maliyyə') ||
    cat.includes('audit') ||
    cat.includes('iqtisad') ||
    cat.includes('strategiya') ||
    cat.includes('risk') ||
    cat.includes('işgüzar') ||
    cat.includes('karyera') ||
    lvl === 'biznes'
  ) {
    return 'business_finance';
  }

  if (
    cat.includes('idarəetmə') ||
    cat.includes('ünsiyyət') ||
    cat.includes('komanda') ||
    cat.includes('lider') ||
    cat.includes('təqdimat') ||
    cat.includes('məhsuldarlıq') ||
    cat.includes('motivasiya') ||
    cat.includes('bacarıq')
  ) {
    return 'leadership_comm';
  }

  if (
    cat.includes('akademik') ||
    cat.includes('elm') ||
    cat.includes('fəlsəfə') ||
    cat.includes('tədqiqat') ||
    cat.includes('təhlil') ||
    cat.includes('hüquq') ||
    cat.includes('problem') ||
    cat.includes('qayda')
  ) {
    return 'academic_research';
  }

  return 'general_daily';
}

function buildRadarDatum(
  key: string,
  domainType: 'grammar' | 'theme',
  axisLabel: string,
  fullTitle: string,
  bucketWords: WordItem[]
): RadarDatum {
  if (bucketWords.length === 0) {
    return {
      key,
      domainType,
      axisLabel,
      fullTitle,
      proficiency: 0,
      accuracy: 0,
      wordCount: 0,
      masteredCount: 0,
      testedCount: 0,
      avgBox: 0,
      priorityWords: [],
    };
  }

  let proficiencySum = 0;
  let boxSum = 0;
  let masteredCount = 0;
  let testedCount = 0;
  let totalCorrect = 0;
  let totalWrong = 0;

  for (let i = 0; i < bucketWords.length; i++) {
    const w = bucketWords[i];
    const safeBox = Math.min(5, Math.max(1, w.box || 1));
    boxSum += safeBox;
    if (safeBox >= 4) masteredCount += 1;

    const c = w.correct || 0;
    const wr = w.wrong || 0;
    const attempts = c + wr;
    totalCorrect += c;
    totalWrong += wr;

    const stageBase = BOX_STAGE_SCORE[safeBox] ?? 15;
    if (attempts > 0) {
      testedCount += 1;
      const wordAcc = (c / attempts) * 100;
      proficiencySum += stageBase * 0.72 + wordAcc * 0.28;
    } else {
      proficiencySum += stageBase;
    }
  }

  const totalAttempts = totalCorrect + totalWrong;
  const proficiency = Math.round(proficiencySum / bucketWords.length);
  const accuracy = totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 0;
  const avgBox = Number((boxSum / bucketWords.length).toFixed(1));

  const sortedPriority = [...bucketWords].sort((a, b) => {
    if (a.box !== b.box) return a.box - b.box;
    return (b.wrong || 0) - (a.wrong || 0);
  });

  return {
    key,
    domainType,
    axisLabel,
    fullTitle,
    proficiency,
    accuracy,
    wordCount: bucketWords.length,
    masteredCount,
    testedCount,
    avgBox,
    priorityWords: sortedPriority.slice(0, 3),
  };
}

interface RadarTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: RadarDatum }>;
}

const RadarTooltip: React.FC<RadarTooltipProps> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const d = payload[0].payload;

  return (
    <div className="bg-slate-950/95 border border-slate-700 p-3.5 rounded-xl shadow-2xl text-xs space-y-1.5 min-w-[200px] pointer-events-none">
      <div className="font-bold text-white pb-1.5 border-b border-slate-800">{d.fullTitle}</div>
      <div className="flex items-center justify-between">
        <span className="text-slate-400">Səriştə Səviyyəsi:</span>
        <span className="font-mono font-bold text-amber-400 tabular-nums">%{d.proficiency}</span>
      </div>
      <div className="flex items-center justify-between">
        <span className="text-slate-400">Cavab Dəqiqliyi:</span>
        <span className="font-mono font-bold text-emerald-400 tabular-nums">
          {d.testedCount > 0 ? `%${d.accuracy}` : 'Test edilməyib'}
        </span>
      </div>
      <div className="pt-1 border-t border-slate-800/80 text-[11px] text-slate-400 font-mono tabular-nums">
        {d.wordCount} söz · {d.masteredCount} dərin yaddaş · Qutu {d.avgBox}
      </div>
    </div>
  );
};

export const MasteryRadarCard: React.FC<MasteryRadarCardProps> = React.memo(({
  words,
  onSelectModeWithWord,
  onSelectMode,
}) => {
  const [viewMode, setViewMode] = useState<RadarViewMode>('both');
  const [selectedKey, setSelectedKey] = useState<string>('noun');

  const { grammarData, themeData, allItemsMap, strongestItem, weakestItem, overallProficiency } =
    useMemo(() => {
      const grammarBuckets: Record<GrammarBucketKey, WordItem[]> = {
        noun: [],
        verb: [],
        adj: [],
        adv: [],
        phrase: [],
        idiom: [],
      };

      const themeBuckets: Record<ThemeBucketKey, WordItem[]> = {
        data_analytics: [],
        it_systems: [],
        business_finance: [],
        leadership_comm: [],
        academic_research: [],
        general_daily: [],
      };

      for (let i = 0; i < words.length; i++) {
        const w = words[i];
        grammarBuckets[resolveGrammarBucket(w)].push(w);
        themeBuckets[resolveThemeBucket(w)].push(w);
      }

      const gData = GRAMMAR_DEFINITIONS.map((def) =>
        buildRadarDatum(def.key, 'grammar', def.axisLabel, def.fullTitle, grammarBuckets[def.key])
      );

      const tData = THEME_DEFINITIONS.map((def) =>
        buildRadarDatum(def.key, 'theme', def.axisLabel, def.fullTitle, themeBuckets[def.key])
      );

      const map = new Map<string, RadarDatum>();
      const populated: RadarDatum[] = [];

      for (const item of [...gData, ...tData]) {
        map.set(item.key, item);
        if (item.wordCount > 0) populated.push(item);
      }

      let strongest: RadarDatum | null = null;
      let weakest: RadarDatum | null = null;
      let profTotal = 0;

      for (const item of populated) {
        profTotal += item.proficiency;
        if (!strongest || item.proficiency > strongest.proficiency) strongest = item;
        if (!weakest || item.proficiency < weakest.proficiency) weakest = item;
      }

      const avgProf = populated.length > 0 ? Math.round(profTotal / populated.length) : 0;

      return {
        grammarData: gData,
        themeData: tData,
        allItemsMap: map,
        strongestItem: strongest,
        weakestItem: weakest,
        overallProficiency: avgProf,
      };
    }, [words]);

  const selectedDatum = useMemo(() => {
    const direct = allItemsMap.get(selectedKey);
    if (direct) return direct;
    return grammarData[0];
  }, [allItemsMap, selectedKey, grammarData]);

  const handleGrammarChartClick = useCallback(
    (state: any) => {
      if (state && typeof state.activeLabel === 'string') {
        const match = grammarData.find((d) => d.axisLabel === state.activeLabel);
        if (match) setSelectedKey(match.key);
      }
    },
    [grammarData]
  );

  const handleThemeChartClick = useCallback(
    (state: any) => {
      if (state && typeof state.activeLabel === 'string') {
        const match = themeData.find((d) => d.axisLabel === state.activeLabel);
        if (match) setSelectedKey(match.key);
      }
    },
    [themeData]
  );

  const handleSwitchMode = useCallback(
    (nextMode: RadarViewMode) => {
      setViewMode(nextMode);
      if (nextMode === 'grammar' && selectedDatum.domainType !== 'grammar') {
        setSelectedKey(grammarData[0].key);
      } else if (nextMode === 'themes' && selectedDatum.domainType !== 'theme') {
        setSelectedKey(themeData[0].key);
      }
    },
    [selectedDatum.domainType, grammarData, themeData]
  );

  const visibleSelectorItems = useMemo(() => {
    if (viewMode === 'grammar') return grammarData;
    if (viewMode === 'themes') return themeData;
    return [...grammarData, ...themeData];
  }, [viewMode, grammarData, themeData]);

  return (
    <section className="bg-slate-900/90 rounded-2xl p-6 sm:p-7 border border-slate-800 space-y-6">
      {/* Header & Interactive View Mode Control */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-800">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <Compass className="w-5 h-5 text-amber-400 shrink-0" />
            <h3 className="text-lg sm:text-xl font-bold text-white">
              Mastery Radar — Qrammatika və Mövzu Səriştəsi
            </h3>
          </div>
          <p className="text-xs text-slate-400 max-w-2xl">
            Qrammatik nitq hissələri və lüğət mövzuları üzrə Leitner yaddaş dərinliyiniz və cavab dəqiqliyiniz.
          </p>
        </div>

        {/* Segmented Control */}
        <div className="flex items-center bg-slate-950 p-1 rounded-xl border border-slate-800 self-start md:self-auto">
          <button
            type="button"
            onClick={() => handleSwitchMode('both')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              viewMode === 'both'
                ? 'bg-amber-500 text-slate-950 font-bold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            İkili Görünüş
          </button>
          <button
            type="button"
            onClick={() => handleSwitchMode('grammar')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              viewMode === 'grammar'
                ? 'bg-amber-500 text-slate-950 font-bold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Qrammatika
          </button>
          <button
            type="button"
            onClick={() => handleSwitchMode('themes')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              viewMode === 'themes'
                ? 'bg-amber-500 text-slate-950 font-bold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Mövzular
          </button>
        </div>
      </div>

      {/* Unboxed Key Proficiency Summary Line */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-5 border-b border-slate-800/80">
        <div>
          <span className="text-xs text-slate-400 block">Orta Səriştə İndeksi</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-amber-400 font-mono tabular-nums">
              %{overallProficiency}
            </span>
            <span className="text-xs text-slate-500">12 kateqoriya üzrə</span>
          </div>
        </div>

        <div>
          <span className="text-xs text-slate-400 block">Ən Güclü İstiqamət</span>
          <div className="mt-1 text-sm font-bold text-emerald-400 truncate">
            {strongestItem ? (
              <>
                <span>{strongestItem.fullTitle}</span>
                <span className="text-slate-500 mx-1.5" aria-hidden="true">
                  ·
                </span>
                <span className="font-mono tabular-nums">%{strongestItem.proficiency}</span>
              </>
            ) : (
              'Məlumat yoxdur'
            )}
          </div>
        </div>

        <div>
          <span className="text-xs text-slate-400 block">Prioritet İnkişaf Sahəsi</span>
          <div className="mt-1 text-sm font-bold text-amber-300 truncate">
            {weakestItem ? (
              <>
                <span>{weakestItem.fullTitle}</span>
                <span className="text-slate-500 mx-1.5" aria-hidden="true">
                  ·
                </span>
                <span className="font-mono tabular-nums">%{weakestItem.proficiency}</span>
              </>
            ) : (
              'Məlumat yoxdur'
            )}
          </div>
        </div>
      </div>

      {/* Recharts Radar Visualization Area */}
      <div
        className={`grid grid-cols-1 ${
          viewMode === 'both' ? 'lg:grid-cols-2' : 'lg:grid-cols-12'
        } gap-6 items-center`}
      >
        {/* Radar 1: Grammatical Categories */}
        {(viewMode === 'both' || viewMode === 'grammar') && (
          <div className={viewMode === 'grammar' ? 'lg:col-span-7' : ''}>
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-sm font-bold text-slate-200">
                Qrammatik Kateqoriyalar (Nitq Hissələri)
              </h4>
              <span className="text-xs text-slate-500 font-mono tabular-nums">6 ox · 0–100%</span>
            </div>

            <div className="h-[290px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart
                  cx="50%"
                  cy="50%"
                  outerRadius="74%"
                  data={grammarData}
                  onClick={handleGrammarChartClick}
                >
                  <PolarGrid stroke="#334155" strokeDasharray="3 3" />
                  <PolarAngleAxis
                    dataKey="axisLabel"
                    tick={{ fill: '#cbd5e1', fontSize: 11, fontWeight: 600 }}
                  />
                  <PolarRadiusAxis
                    angle={30}
                    domain={[0, 100]}
                    tickCount={5}
                    tick={{ fill: '#64748b', fontSize: 10 }}
                    axisLine={false}
                  />
                  <Tooltip content={<RadarTooltip />} />
                  <Radar
                    name="Səriştə (%)"
                    dataKey="proficiency"
                    stroke="#f59e0b"
                    strokeWidth={2.2}
                    fill="#f59e0b"
                    fillOpacity={0.26}
                  />
                  <Radar
                    name="Dəqiqlik (%)"
                    dataKey="accuracy"
                    stroke="#10b981"
                    strokeWidth={1.6}
                    strokeDasharray="4 3"
                    fill="#10b981"
                    fillOpacity={0.1}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Radar 2: Vocabulary Themes */}
        {(viewMode === 'both' || viewMode === 'themes') && (
          <div className={viewMode === 'themes' ? 'lg:col-span-7' : ''}>
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-sm font-bold text-slate-200">
                Lüğət Mövzuları (İxtisas və Kontekst)
              </h4>
              <span className="text-xs text-slate-500 font-mono tabular-nums">6 mövzu · 0–100%</span>
            </div>

            <div className="h-[290px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart
                  cx="50%"
                  cy="50%"
                  outerRadius="74%"
                  data={themeData}
                  onClick={handleThemeChartClick}
                >
                  <PolarGrid stroke="#334155" strokeDasharray="3 3" />
                  <PolarAngleAxis
                    dataKey="axisLabel"
                    tick={{ fill: '#cbd5e1', fontSize: 11, fontWeight: 600 }}
                  />
                  <PolarRadiusAxis
                    angle={30}
                    domain={[0, 100]}
                    tickCount={5}
                    tick={{ fill: '#64748b', fontSize: 10 }}
                    axisLine={false}
                  />
                  <Tooltip content={<RadarTooltip />} />
                  <Radar
                    name="Səriştə (%)"
                    dataKey="proficiency"
                    stroke="#38bdf8"
                    strokeWidth={2.2}
                    fill="#38bdf8"
                    fillOpacity={0.24}
                  />
                  <Radar
                    name="Dəqiqlik (%)"
                    dataKey="accuracy"
                    stroke="#10b981"
                    strokeWidth={1.6}
                    strokeDasharray="4 3"
                    fill="#10b981"
                    fillOpacity={0.1}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Side Table when viewing Single Focused Radar ('grammar' or 'themes') */}
        {viewMode !== 'both' && (
          <div className="lg:col-span-5 divide-y divide-slate-800">
            {(viewMode === 'grammar' ? grammarData : themeData).map((item) => {
              const isSelected = selectedDatum.key === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setSelectedKey(item.key)}
                  className={`w-full py-2.5 px-3 flex items-center justify-between text-left transition-colors rounded-lg ${
                    isSelected ? 'bg-slate-800/90 text-white' : 'hover:bg-slate-800/40 text-slate-300'
                  }`}
                >
                  <div>
                    <div className="text-xs font-bold">{item.fullTitle}</div>
                    <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                      {item.wordCount} söz · {item.masteredCount} dərin yaddaş
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <div className="text-xs font-extrabold text-amber-400">%{item.proficiency}</div>
                    <div className="text-[10px] text-emerald-400">
                      {item.testedCount > 0 ? `%${item.accuracy} dəq.` : 'Yeni'}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Legend + Interactive Category Filter Buttons */}
      <div className="pt-4 border-t border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
          <div className="flex flex-wrap items-center gap-4">
            <span>Səriştə Səviyyəsi (bütöv sahə: Leitner qutusu + dəqiqlik)</span>
            <span aria-hidden="true">·</span>
            <span>Cavab Dəqiqliyi (qırıq xətt: düzgün cavab nisbəti)</span>
          </div>
          <span className="text-slate-500">Təfərrüat və məşq üçün kateqoriyanı seçin:</span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {visibleSelectorItems.map((item) => {
            const active = selectedDatum.key === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setSelectedKey(item.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors font-mono tabular-nums ${
                  active
                    ? 'bg-amber-500 text-slate-950 font-bold'
                    : 'bg-slate-950 text-slate-300 hover:bg-slate-800 border border-slate-800'
                }`}
              >
                {item.axisLabel} (%{item.proficiency})
              </button>
            );
          })}
        </div>

        {/* Selected Category Action & Priority Words Drill */}
        {selectedDatum && (
          <div className="pt-4 border-t border-slate-800/80 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="text-sm font-bold text-white">{selectedDatum.fullTitle}</div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 font-mono tabular-nums">
                <span>Səriştə: %{selectedDatum.proficiency}</span>
                <span aria-hidden="true">·</span>
                <span>
                  Dəqiqlik:{' '}
                  {selectedDatum.testedCount > 0 ? `%${selectedDatum.accuracy}` : 'Test edilməyib'}
                </span>
                <span aria-hidden="true">·</span>
                <span>{selectedDatum.wordCount} söz</span>
                <span aria-hidden="true">·</span>
                <span>{selectedDatum.masteredCount} dərin yaddaş</span>
                <span aria-hidden="true">·</span>
                <span>Orta Qutu: {selectedDatum.avgBox}</span>
              </div>

              {selectedDatum.priorityWords.length > 0 && (
                <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                  <span className="text-slate-500">Təkrar üçün tövsiyə:</span>
                  {selectedDatum.priorityWords.map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => speakText(w.word)}
                      className="inline-flex items-center gap-1 text-slate-200 hover:text-amber-400 font-semibold transition-colors"
                      title={`${w.word} — ${w.az}`}
                    >
                      <span>{w.word}</span>
                      <Volume2 className="w-3.5 h-3.5 text-slate-500" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {selectedDatum.priorityWords.length > 0 ? (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      onSelectModeWithWord('cards', selectedDatum.priorityWords[0])
                    }
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-colors"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>Kartlarla Məşq Et</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onSelectModeWithWord('sentences', selectedDatum.priorityWords[0])
                    }
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold text-xs transition-colors"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Cümlə Oyunları</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => onSelectMode('studio')}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>AI Studiya ilə Bu Sahəyə Söz Əlavə Et</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
});
