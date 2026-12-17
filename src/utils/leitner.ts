import { WordItem, BrickValidationResult } from '../types';
import { getWordTags, normalizeTagList } from './tags';

export const INTERVALS: Record<number, number> = {
  1: 1,  // 1 gün sonra
  2: 2,  // 2 gün sonra
  3: 4,  // 4 gün sonra
  4: 7,  // 7 gün sonra
  5: 14, // 14 gün sonra
};

export function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getYesterdayDateString(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysToDate(dateStr: string, days: number): string {
  const parts = dateStr ? dateStr.split('-').map(Number) : [];
  let d: Date;
  if (parts.length === 3 && !parts.some((n) => isNaN(n))) {
    // Parse YYYY-MM-DD in local timezone to prevent UTC midnight day-shift
    d = new Date(parts[0], parts[1] - 1, parts[2]);
  } else {
    d = new Date(dateStr);
  }
  if (isNaN(d.getTime())) {
    const fallback = new Date();
    fallback.setDate(fallback.getDate() + days);
    const fy = fallback.getFullYear();
    const fm = String(fallback.getMonth() + 1).padStart(2, '0');
    const fd = String(fallback.getDate()).padStart(2, '0');
    return `${fy}-${fm}-${fd}`;
  }
  d.setDate(d.getDate() + days);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Leitner Qutuları alqoritmi (Plan Hissə 5)
 * Düzgün cavab: Box + 1 (maksimum 5), correct + 1
 * Səhv cavab: Box = 1, wrong + 1
 * Növbəti təkrar tarixi INTERVALS cədvəlinə əsasən təyin olunur.
 */
export function updateCard(card: WordItem, isCorrect: boolean): WordItem {
  const today = getTodayDateString();
  let nextBox = card.box;
  let correctCount = card.correct;
  let wrongCount = card.wrong;

  if (isCorrect) {
    nextBox = Math.min(card.box + 1, 5);
    correctCount += 1;
  } else {
    nextBox = 1;
    wrongCount += 1;
  }

  const intervalDays = INTERVALS[nextBox] || 1;
  const nextReview = addDaysToDate(today, intervalDays);

  return {
    ...card,
    box: nextBox,
    correct: correctCount,
    wrong: wrongCount,
    next_review: nextReview,
  };
}

/**
 * Vaxtı çatmış sözləri seçir (due words)
 */
export function dueWords(words: WordItem[]): WordItem[] {
  const today = getTodayDateString();
  return words.filter((w) => w.next_review <= today);
}

/**
 * Kök (stem) çıxarıcı alqoritm (Plan Hissə 8)
 * def word_stem(word):
 *   last = word.split()[-1].lower()
 *   return last[: max(4, len(last) - 3)]
 */
export function wordStem(word: string): string {
  if (!word) return '';
  const parts = word.trim().split(/\s+/);
  const last = parts[parts.length - 1].toLowerCase().replace(/[^a-z]/g, '');
  if (last.length <= 4) return last;
  return last.slice(0, Math.max(4, last.length - 3));
}

/**
 * Kərpic cümlə yoxlayıcı (Plan Hissə 8)
 * Qayda: İstifadəçi 3 cümlə yazır. Hər cümlədə söz olmalıdır.
 * Hər cümlə əvvəlkindən uzun olmalıdır.
 */
export function checkBricks(word: string, sentences: string[]): BrickValidationResult {
  const stem = wordStem(word);
  const messages: string[] = [];

  sentences.forEach((sentence, idx) => {
    const s = sentence.trim().toLowerCase();
    if (!s) {
      messages.push(`Kərpic ${idx + 1}: Cümlə boşdur.`);
      return;
    }
    // Söz kökü cümlədəki hansısa sözün ƏVVƏLİNDƏ olmalıdır (məs. "go" kökü "good"-da yox, "goes"-da sayılır)
    const tokens = s.split(/[^a-z']+/).filter(Boolean);
    const isShortStem = stem.length <= 3;
    const found = tokens.some((t) => (isShortStem ? t === stem || t === stem + 's' || t === stem + 'es' || t === stem + 'ed' || t === stem + 'ing' : t.startsWith(stem)));
    if (!found) {
      messages.push(`Kərpic ${idx + 1}: '${word}' sözü və ya onun forması (kök: "${stem}") tapılmadı.`);
    }
  });

  // Uzunluq yoxlaması: 2-ci cümlə 1-dən, 3-cü cümlə 2-dən uzun olmalıdır
  for (let n = 1; n < sentences.length; n++) {
    const prevWords = sentences[n - 1].trim().split(/\s+/).filter(Boolean).length;
    const currWords = sentences[n].trim().split(/\s+/).filter(Boolean).length;

    if (currWords > 0 && prevWords > 0 && currWords <= prevWords) {
      messages.push(`Kərpic ${n + 1} (${currWords} söz) əvvəlki cümlədən (${prevWords} söz) daha uzun olmalıdır.`);
    }
  }

  return {
    valid: messages.length === 0,
    messages,
  };
}

/**
 * Test rejimi üçün 4 variant hazırlayır (Plan Hissə 7)
 * 1 düzgün + 3 unikal səhv variant
 */
export function makeOptions(words: WordItem[], correctAz: string, count: number = 4): string[] {
  const wrongCandidates = words
    .map((w) => w.az)
    .filter((az) => az && az.toLowerCase() !== correctAz.toLowerCase());

  // Unikal variantlar
  const uniqueWrongs = Array.from(new Set(wrongCandidates));

  // Təsadüfi qarışdır
  const shuffledWrongs = uniqueWrongs.map((v) => ({ v, r: Math.random() })).sort((a, b) => a.r - b.r).map(({ v }) => v);
  const selectedWrongs = shuffledWrongs.slice(0, count - 1);

  const all = [...selectedWrongs, correctAz];
  return all.map((v) => ({ v, r: Math.random() })).sort((a, b) => a.r - b.r).map(({ v }) => v);
}

/**
 * CSV İxrac (Plan Hissə 2 və 3 uyğun + tags dəstəyi)
 * id,word,az,example,example_az,box,next_review,correct,wrong,tags
 */
export function exportToCSV(words: WordItem[]): string {
  const headers = ['id', 'word', 'az', 'example', 'example_az', 'box', 'next_review', 'correct', 'wrong', 'tags'];
  
  const rows = words.map((w) => {
    const tagStr = getWordTags(w).join(';');
    return [
      w.id,
      `"${(w.word || '').replace(/"/g, '""')}"`,
      `"${(w.az || '').replace(/"/g, '""')}"`,
      `"${(w.example || '').replace(/"/g, '""')}"`,
      `"${(w.example_az || '').replace(/"/g, '""')}"`,
      w.box || 1,
      w.next_review || getTodayDateString(),
      w.correct || 0,
      w.wrong || 0,
      `"${tagStr.replace(/"/g, '""')}"`,
    ].join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}

/**
 * CSV İdxal (Plan Hissə 3 uyğun)
 * startId təyin edildikdə ID toqquşmasını önləyərək yeni artan ID-lər verir.
 */
export function parseCSV(csvText: string, startId?: number): WordItem[] {
  const lines = csvText.trim().split(/\r?\n/);
  if (lines.length <= 1) return [];

  const result: WordItem[] = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    // Match CSV fields supporting quoted strings with commas
    const pattern = /(?:^|,)(?:"([^"]*(?:""[^"]*)*)"|([^,]*))/g;
    const matches: string[] = [];
    let match: RegExpExecArray | null;

    while ((match = pattern.exec(line)) !== null) {
      let value = match[1] !== undefined ? match[1].replace(/""/g, '"') : match[2];
      matches.push((value || '').trim());
      if (pattern.lastIndex === line.length) break;
    }

    if (matches.length >= 3) {
      const assignedId = startId !== undefined ? startId + result.length : (Number(matches[0]) || i);
      const parsedTags = matches[9]
        ? normalizeTagList(matches[9].split(/[;,]/))
        : undefined;
      result.push({
        id: assignedId,
        word: matches[1] || '',
        az: matches[2] || '',
        example: matches[3] || '',
        example_az: matches[4] || '',
        box: Math.min(5, Math.max(1, Number(matches[5]) || 1)),
        next_review: matches[6] || getTodayDateString(),
        correct: Number(matches[7]) || 0,
        wrong: Number(matches[8]) || 0,
        level: 'B1',
        tags: parsedTags && parsedTags.length > 0 ? parsedTags : undefined,
      });
    }
  }

  return result;
}

/**
 * JSON Ehtiyat Nüsxə İxrac (Bütün sözlər, statistika və tərəqqi)
 */
export function exportToBackupJSON(words: WordItem[]): string {
  const backup = {
    version: 1,
    exportedAt: new Date().toISOString(),
    totalWords: words.length,
    words,
  };
  return JSON.stringify(backup, null, 2);
}

/**
 * JSON Ehtiyat Nüsxə İdxal (Səhv sahələrə qarşı qorunub)
 */
export function parseBackupJSON(jsonText: string): WordItem[] {
  const parsed = JSON.parse(jsonText);
  const rawList: unknown[] | null = Array.isArray(parsed)
    ? parsed
    : parsed && Array.isArray(parsed.words)
    ? parsed.words
    : null;

  if (!rawList) {
    throw new Error('Yanlış ehtiyat nüsxə fayl formatı');
  }

  const today = getTodayDateString();
  const items = rawList
    .filter((item): item is Record<string, any> => {
      if (!item || typeof item !== 'object') return false;
      const rec = item as Record<string, any>;
      return Boolean(rec.word && rec.az);
    })
    .map((item, idx): WordItem => ({
      id: typeof item.id === 'number' && !isNaN(item.id) ? item.id : -(idx + 1),
      word: String(item.word).trim(),
      az: String(item.az).trim(),
      example: item.example ? String(item.example) : '',
      example_az: item.example_az ? String(item.example_az) : '',
      box: Math.min(5, Math.max(1, Number(item.box) || 1)),
      next_review: typeof item.next_review === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.next_review)
        ? item.next_review
        : today,
      correct: Math.max(0, Number(item.correct) || 0),
      wrong: Math.max(0, Number(item.wrong) || 0),
      phonetic: item.phonetic ? String(item.phonetic) : undefined,
      partOfSpeech: item.partOfSpeech || undefined,
      level: item.level || 'B1',
      category: item.category ? String(item.category) : undefined,
      tags: Array.isArray(item.tags) ? normalizeTagList(item.tags.map(String)) : undefined,
      image: item.image ? String(item.image) : undefined,
      favorite: Boolean(item.favorite),
      examples: Array.isArray(item.examples)
        ? item.examples
            .filter((ex: any) => ex && ex.en && ex.az)
            .map((ex: any) => ({
              en: String(ex.en).trim(),
              az: String(ex.az).trim(),
              context: ex.context ? String(ex.context).trim() : 'Nümunə',
              source: ex.source || 'user',
            }))
        : undefined,
      collocations: Array.isArray(item.collocations)
        ? item.collocations.map((c: any) => String(c).trim()).filter(Boolean)
        : undefined,
      synonyms: Array.isArray(item.synonyms)
        ? item.synonyms.map((s: any) => String(s).trim()).filter(Boolean)
        : undefined,
      mnemonic: item.mnemonic ? String(item.mnemonic).trim() : undefined,
      wordFamily:
        item.wordFamily && typeof item.wordFamily === 'object'
          ? {
              noun: item.wordFamily.noun ? String(item.wordFamily.noun) : undefined,
              verb: item.wordFamily.verb ? String(item.wordFamily.verb) : undefined,
              adj: item.wordFamily.adj ? String(item.wordFamily.adj) : undefined,
              adv: item.wordFamily.adv ? String(item.wordFamily.adv) : undefined,
            }
          : undefined,
      grammarNote: item.grammarNote ? String(item.grammarNote).trim() : undefined,
    }));

  // Təkrarlanan və ya çatışmayan ID-lərə yeni unikal ID veririk ki, sözlər bir-birini əvəz etməsin
  const usedIds = new Set<number>();
  let nextId = items.reduce((m, w) => (w.id > m ? w.id : m), 0);
  for (const w of items) {
    if (w.id <= 0 || usedIds.has(w.id)) {
      nextId += 1;
      w.id = nextId;
    }
    usedIds.add(w.id);
  }
  return items;
}
