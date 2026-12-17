export type AiPersonaId =
  | 'balanced'
  | 'data_analytics'
  | 'ielts_academic'
  | 'spoken_native'
  | 'story_mnemonic';

export interface AiConfiguration {
  personaId: AiPersonaId;
  systemInstruction: string;
  promptTemplate: string;
  temperature: number;
  sentencesPerWord: number;
  preferredDomains: string[];
  includeMnemonics: boolean;
}

export interface AiPersonaPreset {
  id: AiPersonaId;
  label: string;
  shortDesc: string;
  systemInstruction: string;
}

export interface AiPromptPreset {
  id: string;
  label: string;
  template: string;
}

export const AVAILABLE_CONTEXT_DOMAINS: string[] = [
  'Gündəlik Danışıq',
  'Data & SQL Analitika',
  'Biznes & İclaslar',
  'İş Müsahibəsi',
  'Akademik & IELTS',
  'Canlı Dialoq',
  'Sual & Müqayisə',
  'İT & Mühəndislik',
];

export const AI_PERSONA_PRESETS: AiPersonaPreset[] = [
  {
    id: 'balanced',
    label: 'Universal Lüğət Ustası',
    shortDesc: 'Həm gündəlik danışıq, həm də peşəkar iş mühiti üçün balanslı nümunələr',
    systemInstruction:
      'Sən peşəkar İngilis dili müəllimi və koqnitiv yaddaş mütəxəssisisən. Hər söz üçün təbii, yaddaqalan və fərqli qrammatik strukturlarda cümlələr qur, dəqiq Azərbaycan tərcüməsi ver.',
  },
  {
    id: 'data_analytics',
    label: 'Data, SQL & Texnologiya',
    shortDesc: 'Analitika, BI hesabatları, məlumat emalı və texniki komanda dilinə fokuslanır',
    systemInstruction:
      'Sən beynəlxalq texnologiya şirkətində Senior Data Lead və İngilis dili mentorusan. Sözləri SQL sorğuları, KPI təhlili, dashboard təqdimatı, komanda sprintləri və biznes qərarları kontekstində izah et.',
  },
  {
    id: 'ielts_academic',
    label: 'IELTS 8.0+ & Akademik',
    shortDesc: 'Akademik məqalələr, esse arqumentləri və yüksək səviyyəli kollokasiyalar',
    systemInstruction:
      'Sən rəsmi IELTS və Akademik İngilis dili təlimçisisən. Cümlələrdə C1 səviyyəli bağlayıcılar, güclü akademik kollokasiyalar və rəsmi üslub istifadə et.',
  },
  {
    id: 'spoken_native',
    label: 'Canlı Danışıq & Dialoq',
    shortDesc: 'Real həyatda amerikalı və britaniyalıların gündəlik işlətdiyi təbii ifadələr',
    systemInstruction:
      'Sən ana dili İngilis dili olan danışıq məşqçisisən. Kitab cümlələri əvəzinə real həyatda eşidilən qısa, axıcı, emosional və dialoq tipli nümunələr yarat.',
  },
  {
    id: 'story_mnemonic',
    label: 'Assosiasiya & Yaddaş Kodçusu',
    shortDesc: 'Unudulmaz vizual səhnələr, ziddiyyətlər və güclü səs assosiasiyaları qurur',
    systemInstruction:
      'Sən neyro-linqvistika və mnemonika ustasısan. Hər söz üçün insan beynində dərhal şəkil yaradan qeyri-adi, parlaq və bir-biri ilə əlaqəli situasiya cümlələri yaz.',
  },
];

export const AI_PROMPT_PRESETS: AiPromptPreset[] = [
  {
    id: 'multi_context',
    label: 'Çoxşaxəli Kontekst (Standart)',
    template:
      '"{{word}}" (Azərbaycanca: {{az}}) sözü üçün {{domains}} sahələrini əhatə edən {{count}} ədəd fərqli və təbii nümunə cümlə yarat. Cümlələrdən ən azı biri sual, biri isə müqayisə və ya səbəb-nəticə strukturunda olsun (Səviyyə: {{level}}).',
  },
  {
    id: 'mini_dialogue',
    label: 'Canlı Dialoq & Cavablar',
    template:
      '"{{word}}" ({{az}}) sözünü real iş və gündəlik söhbətlərdə göstərən {{count}} cümlə hazırla. Hər nümunə qısa sual-cavab və ya komanda yoldaşları arasında təbii replika kimi səslənsin.',
  },
  {
    id: 'tense_variations',
    label: 'Zamanlar & Qrammatik Formalar',
    template:
      '"{{word}}" ({{az}}) sözünün həm indiki, həm keçmiş, həm də bitmiş (Present Perfect / Modal) zamanlarda və fərqli sözönülərlə (prepositions) necə işləndiyini göstərən {{count}} aydın nümunə cümlə yaz.',
  },
  {
    id: 'analytics_business',
    label: 'Analitika, Hesabat & Müsahibə',
    template:
      '"{{word}}" ({{az}}) sözünü Data Analitika, layihə idarəetməsi, müştəri təqdimatı və beynəlxalq iş müsahibəsi situasiyalarında işlədən {{count}} peşəkar cümlə qur.',
  },
  {
    id: 'nuance_contrast',
    label: 'İncə Məna Fərqləri & Kollokasiya',
    template:
      '"{{word}}" ({{az}}) sözünün ən güclü söz birləşmələrini (collocations) daxil edərək {{count}} cümlə yarat və istifadə qeydində bu sözün yaxın sinonimlərindən nə ilə fərqləndiyini izah et.',
  },
];

export const DEFAULT_AI_CONFIG: AiConfiguration = {
  personaId: 'balanced',
  systemInstruction: AI_PERSONA_PRESETS[0].systemInstruction,
  promptTemplate: AI_PROMPT_PRESETS[0].template,
  temperature: 0.7,
  sentencesPerWord: 6,
  preferredDomains: ['Gündəlik Danışıq', 'Data & SQL Analitika', 'Biznes & İclaslar', 'Canlı Dialoq'],
  includeMnemonics: true,
};

const AI_CONFIG_STORAGE_KEY = 'wordbrick_ai_config_v1';

export function loadAiConfig(): AiConfiguration {
  try {
    const raw = localStorage.getItem(AI_CONFIG_STORAGE_KEY);
    if (!raw) return DEFAULT_AI_CONFIG;
    const parsed = JSON.parse(raw) as Partial<AiConfiguration>;
    return {
      personaId: parsed.personaId || DEFAULT_AI_CONFIG.personaId,
      systemInstruction:
        typeof parsed.systemInstruction === 'string' && parsed.systemInstruction.trim()
          ? parsed.systemInstruction
          : DEFAULT_AI_CONFIG.systemInstruction,
      promptTemplate:
        typeof parsed.promptTemplate === 'string' && parsed.promptTemplate.trim()
          ? parsed.promptTemplate
          : DEFAULT_AI_CONFIG.promptTemplate,
      temperature:
        typeof parsed.temperature === 'number' && !Number.isNaN(parsed.temperature)
          ? Math.min(1, Math.max(0.1, parsed.temperature))
          : DEFAULT_AI_CONFIG.temperature,
      sentencesPerWord:
        typeof parsed.sentencesPerWord === 'number' && !Number.isNaN(parsed.sentencesPerWord)
          ? Math.min(10, Math.max(3, Math.round(parsed.sentencesPerWord)))
          : DEFAULT_AI_CONFIG.sentencesPerWord,
      preferredDomains:
        Array.isArray(parsed.preferredDomains) && parsed.preferredDomains.length > 0
          ? parsed.preferredDomains.map(String)
          : DEFAULT_AI_CONFIG.preferredDomains,
      includeMnemonics:
        typeof parsed.includeMnemonics === 'boolean'
          ? parsed.includeMnemonics
          : DEFAULT_AI_CONFIG.includeMnemonics,
    };
  } catch {
    return DEFAULT_AI_CONFIG;
  }
}

export function saveAiConfig(config: AiConfiguration): void {
  try {
    localStorage.setItem(AI_CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch (err) {
    console.error('AI konfiqurasiyası saxlanılarkən xəta:', err);
  }
}

export function interpolatePromptTemplate(
  template: string,
  vars: {
    word: string;
    az?: string;
    level?: string;
    domains?: string[];
    count?: number;
  }
): string {
  const safeWord = vars.word.trim() || 'resilient';
  const safeAz = (vars.az || '').trim() || 'dözümlü, çevik';
  const safeLevel = (vars.level || 'B2').trim();
  const safeDomains =
    vars.domains && vars.domains.length > 0
      ? vars.domains.join(', ')
      : DEFAULT_AI_CONFIG.preferredDomains.join(', ');
  const safeCount = String(vars.count || DEFAULT_AI_CONFIG.sentencesPerWord);

  return template
    .replace(/\{\{\s*word\s*\}\}/gi, safeWord)
    .replace(/\{\{\s*az\s*\}\}/gi, safeAz)
    .replace(/\{\{\s*level\s*\}\}/gi, safeLevel)
    .replace(/\{\{\s*domains\s*\}\}/gi, safeDomains)
    .replace(/\{\{\s*count\s*\}\}/gi, safeCount);
}
