import { WordFamilyForms, WordItem } from '../types';

export interface MicroGrammarRule {
  title: string;
  ruleAz: string;
  pattern: string;
  commonMistake: string;
}

const KNOWN_WORD_FAMILIES: Record<string, WordFamilyForms> = {
  resilient: { noun: 'resilience', verb: '—', adj: 'resilient', adv: 'resiliently' },
  gather: { noun: 'gathering', verb: 'gather', adj: 'gathered', adv: '—' },
  aggregate: { noun: 'aggregation', verb: 'aggregate', adj: 'aggregate', adv: 'aggregately' },
  pipeline: { noun: 'pipeline', verb: 'pipeline', adj: 'pipelined', adv: '—' },
  variance: { noun: 'variance / variation', verb: 'vary', adj: 'variable / varied', adv: 'variably' },
  mitigate: { noun: 'mitigation', verb: 'mitigate', adj: 'mitigating', adv: '—' },
  feasible: { noun: 'feasibility', verb: '—', adj: 'feasible', adv: 'feasibly' },
  comprehensive: { noun: 'comprehension', verb: 'comprehend', adj: 'comprehensive', adv: 'comprehensively' },
  acquire: { noun: 'acquisition', verb: 'acquire', adj: 'acquired', adv: '—' },
  clarify: { noun: 'clarification', verb: 'clarify', adj: 'clarified', adv: '—' },
  persuasive: { noun: 'persuasion', verb: 'persuade', adj: 'persuasive', adv: 'persuasively' },
  consistent: { noun: 'consistency', verb: 'consist', adj: 'consistent', adv: 'consistently' },
  prioritize: { noun: 'priority', verb: 'prioritize', adj: 'prioritized', adv: '—' },
  analyze: { noun: 'analysis', verb: 'analyze', adj: 'analytical', adv: 'analytically' },
  benchmark: { noun: 'benchmark', verb: 'benchmark', adj: 'benchmarked', adv: '—' },
  stakeholder: { noun: 'stakeholder', verb: '—', adj: '—', adv: '—' },
  compliance: { noun: 'compliance', verb: 'comply', adj: 'compliant', adv: 'compliantly' },
  diversification: { noun: 'diversification', verb: 'diversify', adj: 'diverse', adv: 'diversely' },
  granularity: { noun: 'granularity', verb: '—', adj: 'granular', adv: 'granularly' },
  latency: { noun: 'latency', verb: '—', adj: 'latent', adv: '—' },
  concurrency: { noun: 'concurrency', verb: 'concur', adj: 'concurrent', adv: 'concurrently' },
  attribution: { noun: 'attribution', verb: 'attribute', adj: 'attributable', adv: '—' },
  anomaly: { noun: 'anomaly', verb: '—', adj: 'anomalous', adv: 'anomalously' },
  implement: { noun: 'implementation', verb: 'implement', adj: 'implemented', adv: '—' },
  optimize: { noun: 'optimization', verb: 'optimize', adj: 'optimal', adv: 'optimally' },
  collaborate: { noun: 'collaboration', verb: 'collaborate', adj: 'collaborative', adv: 'collaboratively' },
  sustainable: { noun: 'sustainability', verb: 'sustain', adj: 'sustainable', adv: 'sustainably' },
  escalate: { noun: 'escalation', verb: 'escalate', adj: 'escalating', adv: '—' },
  streamline: { noun: 'streamlining', verb: 'streamline', adj: 'streamlined', adv: '—' },
  validate: { noun: 'validation', verb: 'validate', adj: 'valid', adv: 'validly' },
};

const KNOWN_GRAMMAR_RULES: Record<string, MicroGrammarRule> = {
  resilient: {
    title: 'Sifət + "to" Sözönü Qaydası',
    ruleAz: '«Resilient» sifəti adətən «to» sözönü ilə işlənir (nəyə qarşı dözümlü).',
    pattern: 'resilient + to + [noun] (e.g. resilient to market shocks)',
    commonMistake: '❌ resilient against/from → ✅ resilient to',
  },
  mitigate: {
    title: 'Birbaşa Tamamlıq (Preposition Yoxdur)',
    ruleAz: '«Mitigate» təsirli feildir — ardınca «against» və ya «of» işlətməyin, birbaşa isim gəlir.',
    pattern: 'mitigate + [the risk / impact / delay]',
    commonMistake: '❌ mitigate against the risk → ✅ mitigate the risk',
  },
  compliance: {
    title: 'İsim + "with" Uzlaşması',
    ruleAz: '«Compliance» və «comply» standartlara uyğunluğu bildirəndə həmişə «with» ilə işlənir.',
    pattern: 'in compliance with + [rules / GDPR / policy]',
    commonMistake: '❌ compliance to rules → ✅ compliance with rules',
  },
  variance: {
    title: 'Sayılan vs Sayılmayan & Sözönü',
    ruleAz: 'İki göstərici arasındakı fərq üçün «variance between», sahə üzrə dəyişiklik üçün «variance in» işlənir.',
    pattern: 'variance in [revenue] · variance between [actual and budget]',
    commonMistake: '❌ variance of X and Y → ✅ variance between X and Y',
  },
  acquire: {
    title: 'Rəsmi Feil & Cümlə Quruluşu',
    ruleAz: '«Acquire» birbaşa obyekt alır və davamlı vərdişdə «get/buy» yerinə rəsmi işlənir.',
    pattern: 'acquire + [skills / knowledge / assets]',
    commonMistake: '❌ acquire to skills → ✅ acquire new skills',
  },
  clarify: {
    title: 'Dolayı Sual & Tamamlıq Qaydası',
    ruleAz: '«Clarify» feilindən sonra birbaşa isim və ya «whether/why» cümləsi gəlir, «about» əlavə olunmur.',
    pattern: 'clarify + [the requirement] / clarify + whether...',
    commonMistake: '❌ clarify about the issue → ✅ clarify the issue',
  },
  prioritize: {
    title: 'Fəal Feil + "over" Müqayisəsi',
    ruleAz: 'Bir işi digərindən üstün tutmaq üçün «prioritize A over B» qəlibindən istifadə edin.',
    pattern: 'prioritize + [A] + over + [B]',
    commonMistake: '❌ prioritize A than B → ✅ prioritize A over B',
  },
  feasible: {
    title: 'Şəxssiz Quruluş ("It is feasible to...")',
    ruleAz: '«Feasible» sifəti əsasən «It is feasible to + V1» və ya «economically/technically feasible» formasında işlənir.',
    pattern: 'It is [technically] feasible to + [verb]',
    commonMistake: '❌ feasible for doing → ✅ feasible to do',
  },
  consistent: {
    title: '«Consistent with» vs «Consistent in»',
    ruleAz: 'Məlumatla uyğunluğu bildirəndə «with», davranışda sabitliyi bildirəndə «in» işlədilir.',
    pattern: 'consistent with + [data/report] · consistent in + [effort]',
    commonMistake: '❌ consistent to the report → ✅ consistent with the report',
  },
  attribution: {
    title: '«Attribute A to B» İstiqaməti',
    ruleAz: 'Nəticəni səbəbə bağlayanda «attribute [nəticə] to [səbəb]» sırası qorunmalıdır.',
    pattern: 'attribute + [success/sales] + to + [campaign]',
    commonMistake: '❌ attribute campaign to sales → ✅ attribute sales to campaign',
  },
};

/**
 * Hər söz üçün Söz Ailəsi (Noun/Verb/Adj/Adv) formalarını qaytarır.
 */
export function getWordFamily(wordItem: WordItem): WordFamilyForms {
  if (
    wordItem.wordFamily &&
    (wordItem.wordFamily.noun || wordItem.wordFamily.verb || wordItem.wordFamily.adj || wordItem.wordFamily.adv)
  ) {
    return wordItem.wordFamily;
  }

  const clean = wordItem.word.trim().toLowerCase();
  if (KNOWN_WORD_FAMILIES[clean]) {
    return KNOWN_WORD_FAMILIES[clean];
  }

  // Smart rule-based morphological fallback for unseen words
  const pos = wordItem.partOfSpeech || 'noun';
  const base = clean.split(/\s+/)[0];
  if (clean.includes(' ')) {
    return {
      noun: pos === 'noun' ? clean : '—',
      verb: pos === 'verb' ? clean : '—',
      adj: pos === 'adj' ? clean : '—',
      adv: pos === 'adv' ? clean : '—',
    };
  }

  const family: WordFamilyForms = {
    noun: pos === 'noun' ? base : undefined,
    verb: pos === 'verb' ? base : undefined,
    adj: pos === 'adj' ? base : undefined,
    adv: pos === 'adv' ? base : undefined,
  };

  if (pos === 'verb') {
    if (base.endsWith('ize')) {
      family.noun = base.slice(0, -3) + 'ization';
      family.adj = base.slice(0, -1) + 'ed';
    } else if (base.endsWith('ate')) {
      family.noun = base.slice(0, -1) + 'ion';
      family.adj = base + 'd';
    } else if (base.endsWith('ify')) {
      family.noun = base.slice(0, -1) + 'ication';
    } else {
      family.noun = base + 'ing';
    }
  } else if (pos === 'adj') {
    if (base.endsWith('ble')) {
      family.noun = base.slice(0, -2) + 'ility';
      family.adv = base.slice(0, -1) + 'y';
    } else if (base.endsWith('ive')) {
      family.noun = base + 'ness';
      family.adv = base + 'ly';
    } else if (base.endsWith('ent') || base.endsWith('ant')) {
      family.noun = base.slice(0, -1) + 'ce';
      family.adv = base + 'ly';
    } else {
      family.adv = base.endsWith('y') ? base.slice(0, -1) + 'ily' : base + 'ly';
    }
  } else if (pos === 'noun') {
    if (base.endsWith('tion')) {
      family.verb = base.slice(0, -3) + 'e';
      family.adj = base.slice(0, -3) + 'al';
    } else if (base.endsWith('ity')) {
      family.adj = base.slice(0, -3) + 'e';
    }
  }

  return {
    noun: family.noun || '—',
    verb: family.verb || '—',
    adj: family.adj || '—',
    adv: family.adv || '—',
  };
}

/**
 * Səhv edildikdə və ya kartın arxasında göstəriləcək qısa 2-sətirlik Mikro-Qrammatika qaydasını qaytarır.
 */
export function getMicroGrammarRule(wordItem: WordItem): MicroGrammarRule {
  const clean = wordItem.word.trim().toLowerCase();
  if (KNOWN_GRAMMAR_RULES[clean]) {
    return KNOWN_GRAMMAR_RULES[clean];
  }

  if (wordItem.grammarNote) {
    return {
      title: `Mikro-Qrammatika: "${wordItem.word}"`,
      ruleAz: wordItem.grammarNote,
      pattern: wordItem.collocations?.[0] || wordItem.example,
      commonMistake: `İpucu: Sözü "${wordItem.partOfSpeech || 'noun'}" rolunda işlədin.`,
    };
  }

  const pos = wordItem.partOfSpeech || 'noun';
  const collocation = wordItem.collocations?.[0];

  if (pos === 'verb') {
    return {
      title: 'Feil Zamanı və Obyekt Uyğunluğu',
      ruleAz: `«${wordItem.word}» feili fəal cümlədə özündən sonra birbaşa tamamlıq və ya «to + məsdər» qəbul edir. Keçmiş və 3-cü şəxs şəkilçilərini unutmayın.`,
      pattern: collocation || `Subject + ${wordItem.word}(s/ed) + Object`,
      commonMistake: `❌ to ${wordItem.word}ing → ✅ to ${wordItem.word}`,
    };
  }

  if (pos === 'adj') {
    return {
      title: 'Sifət + İsim / "Be" Bağlayıcısı',
      ruleAz: `«${wordItem.word}» sifəti isimdən əvvəl və ya «is / becomes / remains» feillərindən sonra işlənir; zərf tələb edən yerdə -ly formasına diqqət edin.`,
      pattern: collocation || `a ${wordItem.word} approach · remains ${wordItem.word}`,
      commonMistake: `❌ very ${wordItem.word}ly (isim qarşısında) → ✅ a ${wordItem.word} ...`,
    };
  }

  if (pos === 'adv') {
    return {
      title: 'Zərfin Cümlədə Yeri',
      ruleAz: `«${wordItem.word}» zərfi feili və ya sifəti gücləndirir; əsas feildən əvvəl və ya cümlənin əvvəlində/sonunda vergüllə işlənə bilər.`,
      pattern: collocation || `${wordItem.word}, [clause] · [verb] ${wordItem.word}`,
      commonMistake: `❌ Sifət yerinə zərf qoymaq → ✅ Yalnız hərəkət/dərəcə bildirəndə işlədin`,
    };
  }

  if (pos === 'phrase' || pos === 'idiom') {
    return {
      title: 'Sabit İfadə — Söz Sırasını Dəyişməyin',
      ruleAz: `«${wordItem.word}» sabit ifadədir; daxilindəki artikl və ya sözönünü başqası ilə əvəz etmək mənanı poza bilər.`,
      pattern: wordItem.example || `"${wordItem.word}"`,
      commonMistake: '❌ Sözönünü dəyişmək → ✅ İfadəni bütöv blok kimi əzbərləyin',
    };
  }

  return {
    title: 'İsim Artiklı (a/an/the) və Cəm Qaydası',
    ruleAz: `«${wordItem.word}» ismi cümlədə sayılan tək haldadırsa qarşısında artikl (a/an/the) və ya əvəzlik (this/our) işlənməlidir.`,
    pattern: collocation || `a / the ${wordItem.word}`,
    commonMistake: `❌ ${wordItem.word} is important → ✅ This ${wordItem.word} is important`,
  };
}
