// Web Speech API + Web Audio API Pronunciation Coach & Similarity Scoring Engine

export interface CharAlignmentItem {
  targetChar: string;
  spokenChar: string;
  status: 'exact' | 'close' | 'mismatch';
}

export interface SpeechAlternativeItem {
  transcript: string;
  confidence: number; // 0..100
  similarity: number; // 0..100
}

export interface PronunciationScoreBreakdown {
  targetWord: string;
  spokenTranscript: string;
  matchedWord: string;
  similarityScore: number; // Overall 0..100
  phoneticScore: number; // 0..100
  confidenceScore: number; // 0..100
  rhythmScore: number; // 0..100
  voicedDurationMs: number;
  expectedDurationMs: number;
  verdict: 'excellent' | 'good' | 'practice';
  verdictLabel: string;
  feedbackTip: string;
  articulationHint: string;
  syllables: string[];
  charAlignment: CharAlignmentItem[];
  alternatives: SpeechAlternativeItem[];
  userEnvelope: number[]; // 24 normalized bars (0..1)
  nativeEnvelope: number[]; // 24 normalized bars (0..1)
  timestamp: string;
}

export interface StoredWordPronunciation {
  wordId: number;
  bestScore: number;
  lastScore: number;
  attempts: number;
  updatedAt: string;
}

const PRONUNCIATION_STORAGE_KEY = 'wordbrick_pronunciation_scores_v1';
const ENVELOPE_BAR_COUNT = 24;

export function isWebSpeechSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(
    (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition
  );
}

export function loadPronunciationScores(): Record<number, StoredWordPronunciation> {
  try {
    const raw = localStorage.getItem(PRONUNCIATION_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return parsed;
    }
  } catch (e) {
    console.debug('Failed to read pronunciation scores:', e);
  }
  return {};
}

export function getWordPronunciationRecord(wordId: number): StoredWordPronunciation | null {
  const all = loadPronunciationScores();
  return all[wordId] || null;
}

export function saveWordPronunciationScore(wordId: number, score: number): StoredWordPronunciation {
  const all = loadPronunciationScores();
  const prev = all[wordId];
  const rounded = Math.max(0, Math.min(100, Math.round(score)));
  const updated: StoredWordPronunciation = {
    wordId,
    bestScore: prev ? Math.max(prev.bestScore, rounded) : rounded,
    lastScore: rounded,
    attempts: (prev?.attempts || 0) + 1,
    updatedAt: new Date().toISOString(),
  };
  all[wordId] = updated;
  try {
    localStorage.setItem(PRONUNCIATION_STORAGE_KEY, JSON.stringify(all));
  } catch (e) {
    console.debug('Failed to save pronunciation score:', e);
  }
  return updated;
}

function normalizeToken(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s'-]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanAlpha(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Splits an English word or phrase into readable syllable segments
 */
export function splitIntoSyllables(word: string): string[] {
  const trimmed = word.trim();
  if (!trimmed) return [];

  // Handle multi-word expressions cleanly
  if (trimmed.includes(' ')) {
    return trimmed
      .split(/\s+/)
      .flatMap((part) => splitIntoSyllables(part));
  }

  const lower = trimmed.toLowerCase().replace(/[^a-z]/g, '');
  if (lower.length <= 3) return [trimmed];

  const regex = /[^aeiouy]*[aeiouy]+(?:[^aeiouy]+(?=[^aeiouy][aeiouy])|[^aeiouy]*(?=$))?/gi;
  const parts = lower.match(regex)?.filter(Boolean) || [lower];

  // Merge trailing silent 'e' into previous syllable
  if (parts.length > 1 && parts[parts.length - 1] === 'e') {
    const last = parts.pop()!;
    parts[parts.length - 1] += last;
  }

  return parts;
}

/**
 * Converts an English word into a simplified phonetic skeleton so near-homophones
 * and phonetic spellings from Web Speech API receive fair similarity credit.
 */
export function toPhoneticSkeleton(raw: string): string {
  let s = cleanAlpha(raw);
  if (!s) return '';

  s = s
    .replace(/^kn/, 'n')
    .replace(/^wr/, 'r')
    .replace(/^wh/, 'w')
    .replace(/^ps/, 's')
    .replace(/ph/g, 'f')
    .replace(/ght/g, 't')
    .replace(/gh/g, '')
    .replace(/tion/g, 'shn')
    .replace(/sion/g, 'zhn')
    .replace(/ture/g, 'chr')
    .replace(/cious|tious/g, 'shs')
    .replace(/ck/g, 'k')
    .replace(/qu/g, 'kw')
    .replace(/dg/g, 'j')
    .replace(/tch/g, 'ch')
    .replace(/sh/g, 'X')
    .replace(/ch/g, 'C')
    .replace(/th/g, 'T')
    .replace(/c(?=[eiy])/g, 's')
    .replace(/c/g, 'k')
    .replace(/x/g, 'ks')
    .replace(/z/g, 's')
    .replace(/v/g, 'f')
    .replace(/e$/g, ''); // trailing silent e

  // Collapse repeated adjacent letters
  s = s.replace(/(.)\1+/g, '$1');

  // Normalize non-leading vowels to canonical 'a' so subtle vowel spelling differences don't over-penalize
  if (s.length > 1) {
    s = s[0] + s.slice(1).replace(/[aeiouy]+/g, 'a');
  }

  return s.toLowerCase();
}

export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[m][n];
}

function normalizedStringSimilarity(a: string, b: string): number {
  if (!a && !b) return 100;
  if (!a || !b) return 0;
  if (a === b) return 100;
  const maxLen = Math.max(a.length, b.length);
  const dist = levenshteinDistance(a, b);
  return Math.max(0, Math.round(((maxLen - dist) / maxLen) * 100));
}

const PHONETIC_CLOSE_PAIRS: ReadonlyArray<readonly [string, string]> = [
  ['a', 'e'],
  ['e', 'i'],
  ['i', 'y'],
  ['o', 'u'],
  ['a', 'o'],
  ['s', 'z'],
  ['s', 'c'],
  ['f', 'v'],
  ['p', 'b'],
  ['t', 'd'],
  ['k', 'g'],
  ['k', 'c'],
  ['m', 'n'],
  ['r', 'l'],
  ['w', 'v'],
];

function areCharsPhoneticallyClose(c1: string, c2: string): boolean {
  const a = c1.toLowerCase();
  const b = c2.toLowerCase();
  if (a === b) return true;
  return PHONETIC_CLOSE_PAIRS.some(
    ([x, y]) => (a === x && b === y) || (a === y && b === x)
  );
}

/**
 * Aligns each character in targetWord against spokenWord for UI visualization
 */
export function buildCharacterAlignment(targetWord: string, spokenWord: string): CharAlignmentItem[] {
  const targetClean = targetWord.trim();
  const t = targetClean.toLowerCase();
  const s = spokenWord.trim().toLowerCase();

  if (!t) return [];
  if (!s) {
    return targetClean.split('').map((ch) => ({
      targetChar: ch,
      spokenChar: '—',
      status: 'mismatch',
    }));
  }

  const m = t.length;
  const n = s.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));

  for (let i = 0; i <= m; i++) dp[i][0] = i * 2;
  for (let j = 0; j <= n; j++) dp[0][j] = j * 2;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const subCost =
        t[i - 1] === s[j - 1]
          ? 0
          : areCharsPhoneticallyClose(t[i - 1], s[j - 1])
          ? 1
          : 2;
      dp[i][j] = Math.min(
        dp[i - 1][j - 1] + subCost,
        dp[i - 1][j] + 2,
        dp[i][j - 1] + 2
      );
    }
  }

  // Backtrack to assign status per target character
  const result: CharAlignmentItem[] = [];
  let i = m;
  let j = n;

  while (i > 0) {
    if (j > 0) {
      const subCost =
        t[i - 1] === s[j - 1]
          ? 0
          : areCharsPhoneticallyClose(t[i - 1], s[j - 1])
          ? 1
          : 2;
      if (dp[i][j] === dp[i - 1][j - 1] + subCost) {
        result.unshift({
          targetChar: targetClean[i - 1],
          spokenChar: s[j - 1],
          status: subCost === 0 ? 'exact' : subCost === 1 ? 'close' : 'mismatch',
        });
        i--;
        j--;
        continue;
      }
      if (dp[i][j] === dp[i][j - 1] + 2) {
        j--;
        continue;
      }
    }
    result.unshift({
      targetChar: targetClean[i - 1],
      spokenChar: '—',
      status: 'mismatch',
    });
    i--;
  }

  return result;
}

/**
 * Generates a synthetic 24-bar native cadence envelope modeled on the word's syllables
 */
export function generateNativeEnvelope(word: string): number[] {
  const syllables = splitIntoSyllables(word);
  const count = Math.max(1, syllables.length);
  const bars: number[] = [];

  for (let i = 0; i < ENVELOPE_BAR_COUNT; i++) {
    const pos = i / (ENVELOPE_BAR_COUNT - 1); // 0..1
    let energy = 0.14;

    for (let sIdx = 0; sIdx < count; sIdx++) {
      const center = count === 1 ? 0.48 : 0.16 + (sIdx / (count - 1)) * 0.68;
      const spread = Math.max(0.08, 0.36 / count);
      const peakWeight = sIdx === 0 ? 0.95 : 0.72 - (sIdx % 2) * 0.1;
      const dist = (pos - center) / spread;
      energy += peakWeight * Math.exp(-0.5 * dist * dist);
    }

    bars.push(Math.max(0.12, Math.min(1, Number(energy.toFixed(2)))));
  }

  return bars;
}

export function resampleEnvelope(samples: number[], targetBars: number = ENVELOPE_BAR_COUNT): number[] {
  if (samples.length === 0) {
    return new Array(targetBars).fill(0.1);
  }
  const maxVal = Math.max(...samples, 0.05);
  const resampled: number[] = [];

  for (let i = 0; i < targetBars; i++) {
    const start = Math.floor((i / targetBars) * samples.length);
    const end = Math.max(start + 1, Math.floor(((i + 1) / targetBars) * samples.length));
    let sum = 0;
    for (let k = start; k < Math.min(end, samples.length); k++) {
      sum += samples[k];
    }
    const avg = sum / Math.max(1, end - start);
    resampled.push(Math.max(0.1, Math.min(1, Number((avg / maxVal).toFixed(2)))));
  }

  return resampled;
}

function getArticulationCoaching(word: string): string {
  const lower = word.toLowerCase();
  if (lower.includes('th')) {
    return '«th» birləşməsində dilin ucunu üst ön dişlərin arasına yüngülcə toxundurub hava axını verin («t» və ya «s» kimi deməyin).';
  }
  if (lower.startsWith('w') || lower.includes('w')) {
    return '«w» səsi üçün dodaqları «u» deyirmiş kimi irəli yuvarlaqlaşdırın, alt dodağı dişlərə vurmayın («v» səsindən fərqləndirin).';
  }
  if (lower.includes('r')) {
    return 'İngilis «r» səsində dil damağa toxunmur — dilin ucunu bir qədər geriyə əyərək yumşaq rezonans yaradın.';
  }
  if (lower.endsWith('ed')) {
    return 'Sonluqdakı «-ed» hissəsini tam «ed» kimi deyil, əvvəlki samitdən asılı olaraq qısa /t/, /d/ və ya /ɪd/ kimi tələffüz edin.';
  }
  if (lower.includes('tion') || lower.includes('sion')) {
    return '«-tion / -sion» sonluğundan bir əvvəlki hecanı daha güclü vurğu ilə tələffüz edin.';
  }
  return 'Əsas vurğulu hecanı bir qədər uca və aydın, vurğusuz saitləri isə qısa (şva /ə/) səslə deyin.';
}

export function evaluateWordPronunciation(params: {
  targetWord: string;
  rawAlternatives: { transcript: string; confidence: number }[];
  voicedDurationMs?: number;
  energySamples?: number[];
}): PronunciationScoreBreakdown {
  const { targetWord, rawAlternatives, voicedDurationMs = 0, energySamples = [] } = params;
  const syllables = splitIntoSyllables(targetWord);
  const expectedDurationMs = Math.max(380, syllables.length * 230 + 140);
  const nativeEnvelope = generateNativeEnvelope(targetWord);
  const userEnvelope = resampleEnvelope(energySamples, ENVELOPE_BAR_COUNT);

  const cleanTargetFull = cleanAlpha(targetWord);
  const targetPhonetic = toPhoneticSkeleton(targetWord);
  const isMultiWord = targetWord.trim().includes(' ');

  let bestCandidateWord = '';
  let bestTranscript = rawAlternatives[0]?.transcript?.trim() || '';
  let bestPhoneticScore = 0;
  let bestConfidencePct = 0;

  const evaluatedAlternatives: SpeechAlternativeItem[] = rawAlternatives
    .filter((alt) => alt.transcript && alt.transcript.trim().length > 0)
    .map((alt, idx) => {
      const normalizedTranscript = normalizeToken(alt.transcript);
      // Extract best matching word if target is single word, else compare full phrase
      let candidate = normalizedTranscript;
      if (!isMultiWord) {
        const tokens = normalizedTranscript.split(/\s+/).filter(Boolean);
        let topToken = tokens[0] || normalizedTranscript;
        let topTokenSim = -1;
        for (const tok of tokens) {
          const orthoSim = normalizedStringSimilarity(cleanTargetFull, cleanAlpha(tok));
          const phonSim = normalizedStringSimilarity(targetPhonetic, toPhoneticSkeleton(tok));
          const combined = Math.round(orthoSim * 0.55 + phonSim * 0.45);
          if (combined > topTokenSim) {
            topTokenSim = combined;
            topToken = tok;
          }
        }
        candidate = topToken;
      }

      const candidateAlpha = cleanAlpha(candidate);
      const orthoSim = normalizedStringSimilarity(cleanTargetFull, candidateAlpha);
      const phonSim = normalizedStringSimilarity(targetPhonetic, toPhoneticSkeleton(candidate));
      const candidateSim =
        candidateAlpha === cleanTargetFull
          ? 100
          : Math.min(99, Math.round(orthoSim * 0.52 + phonSim * 0.48));

      // Browser confidence fallback when Web Speech returns 0
      const rawConf =
        alt.confidence && alt.confidence > 0
          ? Math.round(alt.confidence * 100)
          : Math.max(62, 92 - idx * 6);

      // Slight rank penalty for lower-ranked alternatives unless exact match
      const rankAdjustedSim =
        candidateAlpha === cleanTargetFull
          ? Math.max(92, 100 - idx * 2)
          : Math.max(0, candidateSim - idx * 2);

      if (rankAdjustedSim > bestPhoneticScore) {
        bestPhoneticScore = rankAdjustedSim;
        bestCandidateWord = candidate;
        bestTranscript = alt.transcript.trim();
        bestConfidencePct = rawConf;
      }

      return {
        transcript: alt.transcript.trim(),
        confidence: rawConf,
        similarity: rankAdjustedSim,
      };
    });

  // Compute rhythm/cadence alignment from voiced audio duration
  let rhythmScore = 82;
  if (voicedDurationMs > 80) {
    const ratio = voicedDurationMs / expectedDurationMs;
    if (ratio >= 0.65 && ratio <= 1.45) {
      const deviation = Math.abs(1 - ratio);
      rhythmScore = Math.round(100 - deviation * 32);
    } else if (ratio < 0.65) {
      rhythmScore = Math.max(45, Math.round(ratio * 115));
    } else {
      rhythmScore = Math.max(48, Math.round(100 - Math.min(50, (ratio - 1.45) * 38)));
    }
  } else if (bestPhoneticScore === 0) {
    rhythmScore = 0;
  }

  let similarityScore = 0;
  if (evaluatedAlternatives.length > 0) {
    similarityScore = Math.round(
      bestPhoneticScore * 0.64 + bestConfidencePct * 0.21 + rhythmScore * 0.15
    );
    if (cleanAlpha(bestCandidateWord) === cleanTargetFull && bestConfidencePct >= 85) {
      similarityScore = Math.max(similarityScore, 93);
    }
    similarityScore = Math.max(5, Math.min(100, similarityScore));
  }

  const charAlignment = buildCharacterAlignment(targetWord, bestCandidateWord);

  let verdict: PronunciationScoreBreakdown['verdict'] = 'practice';
  let verdictLabel = 'Təkrar Tövsiyə Olunur';
  let feedbackTip =
    'Tələffüz hədəf sözdən fərqlənir. Əvvəlcə 0.7x yavaş sürətlə native səsi dinləyin, sonra hecalara diqqət edərək yenidən deyin.';

  if (similarityScore >= 85) {
    verdict = 'excellent';
    verdictLabel = 'Əla Oxşarlıq (Native Səviyyə)';
    feedbackTip =
      'Tələffüzünüz, sait-samit keçidləri və heca ritmi native nümunə ilə yüksək səviyyədə üst-üstə düşür.';
  } else if (similarityScore >= 62) {
    verdict = 'good';
    verdictLabel = 'Yaxın Tələffüz';
    feedbackTip =
      'Sözün əsas kökü tanındı, lakin vurğulu heca və fərqlənən hərfləri daha aydın artikulyasiya etməklə 90%+ nəticəyə çata bilərsiniz.';
  }

  return {
    targetWord,
    spokenTranscript: bestTranscript,
    matchedWord: bestCandidateWord,
    similarityScore,
    phoneticScore: bestPhoneticScore,
    confidenceScore: bestConfidencePct,
    rhythmScore,
    voicedDurationMs: Math.round(voicedDurationMs),
    expectedDurationMs: Math.round(expectedDurationMs),
    verdict,
    verdictLabel,
    feedbackTip,
    articulationHint: getArticulationCoaching(targetWord),
    syllables,
    charAlignment,
    alternatives: evaluatedAlternatives.slice(0, 4),
    userEnvelope,
    nativeEnvelope,
    timestamp: new Date().toISOString(),
  };
}
