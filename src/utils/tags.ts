import { WordItem } from '../types';

export const PRESET_WORD_TAGS = [
  'Biznes',
  'Akademik',
  'Gündəlik',
  'Analitika',
  'İT',
  'Ünsiyyət',
] as const;

export type PresetWordTag = (typeof PRESET_WORD_TAGS)[number];

const CANONICAL_TAG_ALIASES: Record<string, PresetWordTag> = {
  biznes: 'Biznes',
  business: 'Biznes',
  maliyyə: 'Biznes',
  maliyye: 'Biznes',
  akademik: 'Akademik',
  academic: 'Akademik',
  elm: 'Akademik',
  gündəlik: 'Gündəlik',
  gundelik: 'Gündəlik',
  daily: 'Gündəlik',
  ümumi: 'Gündəlik',
  umumi: 'Gündəlik',
  analitika: 'Analitika',
  data: 'Analitika',
  sql: 'Analitika',
  it: 'İT',
  'i̇t': 'İT',
  texnologiya: 'İT',
  ünsiyyət: 'Ünsiyyət',
  unsiyyet: 'Ünsiyyət',
  liderlik: 'Ünsiyyət',
};

/**
 * Tək bir tag adını standart formata salır.
 */
export function normalizeTag(raw: string): string {
  const cleaned = String(raw || '')
    .replace(/^#+/, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return '';

  const lower = cleaned.toLocaleLowerCase('az-AZ');
  if (CANONICAL_TAG_ALIASES[lower]) {
    return CANONICAL_TAG_ALIASES[lower];
  }

  const asciiLower = cleaned.toLowerCase();
  if (CANONICAL_TAG_ALIASES[asciiLower]) {
    return CANONICAL_TAG_ALIASES[asciiLower];
  }

  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

/**
 * Tag siyahısını təmizləyir və təkrarları aradan qaldırır.
 */
export function normalizeTagList(tags?: readonly string[] | null): string[] {
  if (!Array.isArray(tags) || tags.length === 0) return [];
  const seen = new Set<string>();
  const result: string[] = [];

  for (let i = 0; i < tags.length; i++) {
    const normalized = normalizeTag(tags[i]);
    if (!normalized) continue;
    const key = normalized.toLocaleLowerCase('az-AZ');
    if (!seen.has(key)) {
      seen.add(key);
      result.push(normalized);
    }
  }

  return result;
}

/**
 * Mövcud sözün category və level sahələrinə əsasən uyğun standart tag-ları müəyyən edir.
 */
export function inferDefaultTags(
  word: Pick<WordItem, 'category' | 'level' | 'word'>
): string[] {
  const cat = String(word.category || '').toLocaleLowerCase('az-AZ');
  const lvl = String(word.level || '').toLocaleLowerCase('az-AZ');
  const inferred: PresetWordTag[] = [];

  const pushUnique = (tag: PresetWordTag) => {
    if (!inferred.includes(tag)) {
      inferred.push(tag);
    }
  };

  if (
    cat.includes('biznes') ||
    cat.includes('strategiya') ||
    cat.includes('maliyyə') ||
    cat.includes('audit') ||
    cat.includes('iqtisad') ||
    cat.includes('risk') ||
    cat.includes('işgüzar') ||
    cat.includes('karyera') ||
    lvl === 'biznes'
  ) {
    pushUnique('Biznes');
  }

  if (
    cat.includes('akademik') ||
    cat.includes('elm') ||
    cat.includes('fəlsəfə') ||
    cat.includes('tədqiqat') ||
    cat.includes('təhlil') ||
    cat.includes('analiz') ||
    cat.includes('hüquq') ||
    cat.includes('problem') ||
    cat.includes('qayda') ||
    lvl === 'c1'
  ) {
    pushUnique('Akademik');
  }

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
    pushUnique('Analitika');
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
    pushUnique('İT');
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
    pushUnique('Ünsiyyət');
  }

  if (
    cat.includes('gündəlik') ||
    cat.includes('psixologiya') ||
    cat.includes('həyat') ||
    cat.includes('ümumi') ||
    cat.includes('şəxsi') ||
    lvl === 'a1' ||
    lvl === 'a2' ||
    lvl === 'b1'
  ) {
    pushUnique('Gündəlik');
  }

  if (inferred.length === 0) {
    pushUnique('Gündəlik');
  }

  return inferred.slice(0, 3);
}

/**
 * Sözün aktiv tag siyahısını qaytarır (əgər boşdursa, avtomatik çıxarır).
 */
export function getWordTags(word: WordItem): string[] {
  const explicit = normalizeTagList(word.tags);
  if (explicit.length > 0) return explicit;
  return inferDefaultTags(word);
}

/**
 * Sözə tag siyahısını əlavə edərək normallaşdırılmış WordItem qaytarır.
 */
export function ensureWordHasTags(word: WordItem): WordItem {
  const resolved = getWordTags(word);
  if (
    Array.isArray(word.tags) &&
    word.tags.length === resolved.length &&
    word.tags.every((t, idx) => t === resolved[idx])
  ) {
    return word;
  }
  return {
    ...word,
    tags: resolved,
  };
}

/**
 * Seçilmiş tag filtrinə uyğunluğu yoxlayır (seçilmiş tag-lardan ən azı birinə malikdirsə true).
 */
export function wordMatchesSelectedTags(word: WordItem, selectedTags: readonly string[]): boolean {
  if (!selectedTags || selectedTags.length === 0) return true;
  const wordTags = getWordTags(word).map((t) => t.toLocaleLowerCase('az-AZ'));
  for (let i = 0; i < selectedTags.length; i++) {
    if (wordTags.includes(selectedTags[i].toLocaleLowerCase('az-AZ'))) {
      return true;
    }
  }
  return false;
}

export interface TagSummaryItem {
  tag: string;
  count: number;
  dueCount: number;
  masteredCount: number;
  accuracy: number;
  isPreset: boolean;
}

/**
 * Bütün söz bazası üzrə hər bir kateqoriya tag-ının statistikasını hesablayır.
 */
export function computeTagSummaries(words: WordItem[], todayStr: string): TagSummaryItem[] {
  const presetSet = new Set<string>(PRESET_WORD_TAGS);
  const accMap = new Map<
    string,
    {
      tag: string;
      count: number;
      dueCount: number;
      masteredCount: number;
      correct: number;
      wrong: number;
      isPreset: boolean;
    }
  >();

  for (const preset of PRESET_WORD_TAGS) {
    accMap.set(preset.toLocaleLowerCase('az-AZ'), {
      tag: preset,
      count: 0,
      dueCount: 0,
      masteredCount: 0,
      correct: 0,
      wrong: 0,
      isPreset: true,
    });
  }

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const tags = getWordTags(w);
    const isDue = w.next_review <= todayStr;
    const isMastered = (w.box || 1) >= 4;
    const c = w.correct || 0;
    const wr = w.wrong || 0;

    for (let j = 0; j < tags.length; j++) {
      const t = tags[j];
      const key = t.toLocaleLowerCase('az-AZ');
      let entry = accMap.get(key);
      if (!entry) {
        entry = {
          tag: t,
          count: 0,
          dueCount: 0,
          masteredCount: 0,
          correct: 0,
          wrong: 0,
          isPreset: presetSet.has(t),
        };
        accMap.set(key, entry);
      }
      entry.count += 1;
      if (isDue) entry.dueCount += 1;
      if (isMastered) entry.masteredCount += 1;
      entry.correct += c;
      entry.wrong += wr;
    }
  }

  const presetItems: TagSummaryItem[] = [];
  const customItems: TagSummaryItem[] = [];

  for (const entry of accMap.values()) {
    const attempts = entry.correct + entry.wrong;
    const item: TagSummaryItem = {
      tag: entry.tag,
      count: entry.count,
      dueCount: entry.dueCount,
      masteredCount: entry.masteredCount,
      accuracy: attempts > 0 ? Math.round((entry.correct / attempts) * 100) : 0,
      isPreset: entry.isPreset,
    };

    if (entry.isPreset) {
      presetItems.push(item);
    } else if (entry.count > 0) {
      customItems.push(item);
    }
  }

  customItems.sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, 'az'));

  return [...presetItems, ...customItems];
}
