/**
 * WordBrick API marşrutları.
 * Bu fayl həm lokal Express serveri (server.ts), həm də Netlify funksiyası
 * (netlify/functions/api.mts) tərəfindən istifadə olunur — kod bir yerdə saxlanılır.
 */
import { GoogleGenAI, Type } from '@google/genai';

// Model adlarını .env faylından dəyişmək olar (model adı səhv və ya köhnə olarsa)
const TEXT_MODEL = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
const INTERACTIONS_MODEL = process.env.GEMINI_INTERACTIONS_MODEL || 'gemini-4-hydrogen';

// Marşrutların istifadə etdiyi minimal sorğu/cavab tipləri (Express ilə də, Netlify ilə də uyğundur)
export interface ApiRequest {
  body: any;
}
export interface ApiResponse {
  status(code: number): ApiResponse;
  json(data: unknown): unknown;
}
export type RouteHandler = (req: ApiRequest, res: ApiResponse) => Promise<unknown>;

export const routes: Record<string, RouteHandler> = {};

export function healthPayload() {
  return { status: 'ok', hasGeminiKey: !!process.env.GEMINI_API_KEY };
}

// Sadə sorğu limiti: hər IP ünvanı dəqiqədə ən çox AI_RATE_LIMIT sayda AI sorğusu göndərə bilər.
// Tətbiq internetə açıq olanda Gemini kvotasını yad şəxslərin tükətməsinin qarşısını alır.
// Qeyd: Netlify-da hər funksiya nüsxəsinin öz sayğacı olur, ona görə limit təxminidir.
const AI_RATE_LIMIT = Number(process.env.AI_RATE_LIMIT) || 30;
const RATE_WINDOW_MS = 60_000;
const requestLog = new Map<string, number[]>();

export const RATE_LIMIT_MESSAGE = 'Çox sayda sorğu göndərildi. Bir dəqiqə gözləyib yenidən cəhd edin.';

/** Sorğuya icazə varsa true, limit keçilibsə false qaytarır. */
export function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  // Köhnə qeydləri təmizləyirik ki, yaddaş dolmasın
  if (requestLog.size > 5000) {
    for (const [key, times] of requestLog) {
      if (times.every((t) => now - t >= RATE_WINDOW_MS)) requestLog.delete(key);
    }
  }
  const recent = (requestLog.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (recent.length >= AI_RATE_LIMIT) return false;
  recent.push(now);
  requestLog.set(ip, recent);
  return true;
}


// Shared server-side Gemini client getter (handles runtime env injection)
let cachedAi: GoogleGenAI | null = null;
let cachedKey: string | undefined = undefined;

function getAiClient(): GoogleGenAI | null {
  const currentKey = process.env.GEMINI_API_KEY;
  if (!currentKey) return null;
  if (!cachedAi || cachedKey !== currentKey) {
    cachedKey = currentKey;
    cachedAi = new GoogleGenAI({
      apiKey: currentKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedAi;
}

function parseGeminiJson<T = Record<string, unknown>>(rawText: string | undefined, fallback: T): T {
  if (!rawText) return fallback;
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleaned) return fallback;
  return JSON.parse(cleaned) as T;
}

// API: Analyze Brick Sentences (Kərpic Cümlə Yoxlayıcı)
routes['/api/gemini/analyze-bricks'] = async (req, res) => {
  try {
    const { word, wordAz, sentences } = req.body || {};
    if (!word || !Array.isArray(sentences) || sentences.length === 0) {
      return res.status(400).json({ error: 'Söz və cümlələr tələb olunur' });
    }

    const ai = getAiClient();
    if (!ai) {
      return res.json({
        success: true,
        isFallback: true,
        summary: `⚠️ AI yoxlaması aparılmadı (Gemini açarı qurulmayıb). "${word}" (${wordAz || ''}) sözü ilə cümlələr yalnız qeydə alındı, qrammatika YOXLANILMAYIB.`,
        overallScore: 0,
        bricks: sentences.map((s: string, idx: number) => ({
          brick: idx + 1,
          original: s,
          improved: s,
          translation: 'Tərcümə üçün AI açarı lazımdır.',
          note: 'AI yoxlaması aparılmayıb.'
        }))
      });
    }

    const prompt = `Sən professional İngilis dili müəllimi və qrammatika təlimçisisən.
İstifadəçi "Kərpic cümlə metodu" (Sentence Brick Builder) ilə aşağıdakı İngilis sözünü işlədərək 3 pilləli cümlə yazıb:
Hədəf söz: "${word}" (Azərbaycanca mənası: "${wordAz || ''}")

İstifadəçinin yazdığı cümlələr:
${sentences.map((s: string, i: number) => `Kərpic ${i + 1}: "${s}"`).join('\n')}

Xahiş edirəm bu cümlələri yoxla:
1. Hər cümlədə hədəf söz təbii və düzgün kontekstdə işlənibmi?
2. Qrammatika, zaman uzlaşması və söz seçimi düzgündürmü?
3. Daha zəngin və ana dili kimi (native) səslənməsi üçün hər cümlənin təkmilləşdirilmiş versiyasını təklif et.
Cavabı yalnız və yalnız JSON formatında qaytar:
{
  "summary": "Ümumi təhlil və motivasiyaedici şərh (Azərbaycan dilində)",
  "overallScore": 90,
  "bricks": [
    {
      "brick": 1,
      "original": "cümlə",
      "improved": "təkmilləşdirilmiş ingiliscə cümlə",
      "translation": "təkmilləşdirilmiş cümlənin Azərbaycan dilində tərcüməsi",
      "note": "konkret qrammatik və ya lüğət tövsiyəsi (Azərbaycan dilində)"
    }
  ]
}`;

    const response = await ai.models.generateContent({
      model: TEXT_MODEL,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
      },
    });

    const parsed = parseGeminiJson(response.text, {});
    return res.json({ success: true, ...parsed });
  } catch (error: any) {
    console.error('Error analyzing bricks:', error);
    return res.status(500).json({ error: error.message || 'Cümlələr təhlil edilərkən xəta baş verdi' });
  }
};

// API: Generate Vocabulary Pack by Theme/Level (Yeni Mövzulu Sözlər)
routes['/api/gemini/generate-words'] = async (req, res) => {
  try {
    const { topic, level = 'B1', count = 10 } = req.body || {};
    const ai = getAiClient();

    if (!ai) {
      return res.status(400).json({ error: 'Gemini AI servisi hazırda əlçatan deyil' });
    }

    const safeCount = Math.min(Math.max(1, Number(count) || 10), 15);
    const prompt = `Sən İngilis dili və leksikologiya mütəxəssisisən.
Mövzu: "${topic || 'General Business & Daily'}"
Səviyyə: "${level}" (CEFR standartı: A1, A2, B1, B2, C1 və ya Analitika/İT/Biznes)
Söz sayı: ${safeCount}

Tələb olunan hər söz üçün yaddan çıxmaması üçün zəngin məlumat hazırla:
- İngilis sözü (word)
- Dəqiq Azərbaycan tərcüməsi (az)
- Beynəlxalq fonetik transkripsiyası (phonetic, məsələn /rɪˈzɪl.jənt/)
- Nitq hissəsi (partOfSpeech: 'noun' | 'verb' | 'adj' | 'adv' | 'phrase')
- Əsas nümunə cümlə (example) və Azərbaycan tərcüməsi (example_az)
- Kateqoriya/etiket (category)
- Yaddaş ipucu / assosiasiya (mnemonic - Azərbaycan dilində qısa, yaddaqalan kodlama)
- 4 faydalı söz birləşməsi (collocations)
- 4 fərqli kontekstdə əlavə nümunə cümlə (examples: Gündəlik, İş/Analitika, Sual, Müqayisə)`;

    const response = await ai.models.generateContent({
      model: TEXT_MODEL,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            words: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  word: { type: Type.STRING },
                  az: { type: Type.STRING },
                  phonetic: { type: Type.STRING },
                  partOfSpeech: { type: Type.STRING },
                  example: { type: Type.STRING },
                  example_az: { type: Type.STRING },
                  category: { type: Type.STRING },
                  mnemonic: { type: Type.STRING },
                  collocations: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  examples: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        en: { type: Type.STRING },
                        az: { type: Type.STRING },
                        context: { type: Type.STRING },
                      },
                      required: ['en', 'az', 'context'],
                    },
                  },
                },
                required: ['word', 'az', 'example', 'example_az'],
              },
            },
          },
          required: ['words'],
        },
      },
    });

    const parsed = parseGeminiJson<{ words?: unknown[] }>(response.text, { words: [] });
    return res.json({ success: true, words: Array.isArray(parsed.words) ? parsed.words : [] });
  } catch (error: any) {
    console.error('Error generating words:', error);
    return res.status(500).json({ error: error.message || 'Sözlər yaradılarkən xəta baş verdi' });
  }
};

// API: AI Pronunciation & Shadowing Guide (Tələffüz Təlimatı)
routes['/api/gemini/pronunciation-guide'] = async (req, res) => {
  try {
    const { word, sentence } = req.body || {};
    if (!word) {
      return res.status(400).json({ error: 'Söz tələb olunur' });
    }

    const ai = getAiClient();
    if (!ai) {
      return res.json({
        success: true,
        phoneticBreakdown: `/${word}/`,
        commonMistake: 'Söz vurğusunun yanlış hecaya qoyulması və saitlərin qapalı deyilməsi.',
        practiceTip: `"${word}" sözünü yavaş templə təkrar edin və nümunə səsi 3 dəfə kölgələyin.`,
        shadowingCue: 'Cümlə boyunca intonasiyanın təbii eniş-yoxuşuna diqqət yetirin.'
      });
    }

    const prompt = `Azərbaycanlı İngilis dili öyrənənlər üçün xüsusi tələffüz və kölgələmə (shadowing) təlimatı ver.
Söz: "${word}"
Cümlə: "${sentence || word}"

Azərbaycanlıların ən çox etdiyi səhvləri (məsələn: 'w' vs 'v', 'th' /θ/ və /ð/, qapalı saitlər) nəzərə alaraq, qısa və aydın praktiki məsləhət ver.
JSON formatında qaytar:
{
  "phoneticBreakdown": "Sözün hecalara bölünməsi və vurğusu (məsələn: re-ZIL-yent)",
  "commonMistake": "Azərbaycanlıların tez-tez etdiyi tipik səhv",
  "practiceTip": "Dodaq və dil mövqeyi üçün 1-2 cümləlik məsləhət",
  "shadowingCue": "Kölgə məşqi zamanı diqqət ediləcək intonasiya"
}`;

    const response = await ai.models.generateContent({
      model: TEXT_MODEL,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
      },
    });

    const parsed = parseGeminiJson(response.text, {});
    return res.json({ success: true, ...parsed });
  } catch (error: any) {
    console.error('Pronunciation guide error:', error);
    return res.status(500).json({ error: error.message || 'Tələffüz rəyi alına bilmədi' });
  }
};

// API: AI Roleplay & Conversation Simulator (Canlı Səviyyəli Dialoq Simulyatoru)
routes['/api/gemini/roleplay-chat'] = async (req, res) => {
  try {
    const {
      scenarioId,
      messages,
      userMessage,
      targetWords,
      cefrLevel = 'B2',
      categoryTag = 'Biznes',
      isVoiceTurn = false,
    } = req.body || {};

    if (!userMessage) {
      return res.status(400).json({ error: 'İstifadəçi mesajı tələb olunur' });
    }

    const ai = getAiClient();
    if (!ai) {
      const wordCount = String(userMessage).trim().split(/\s+/).filter(Boolean).length;
      return res.json({
        success: true,
        reply:
          "That's a strong point. How would you measure the long-term impact of that approach across the team?",
        feedback:
          "⚠️ AI rəyi əlçatan deyil (Gemini açarı qurulmayıb) — bu, ümumi tövsiyədir. Fikri daha səlis bağlamaq üçün 'As a result' və ya 'Consequently' əlavə edə bilərsiniz.",
        businessUpgrade: userMessage,
        fluencyScore: Math.min(96, Math.max(68, 65 + wordCount * 3)),
        grammarTip: 'Bağlayıcı sözlərdən (Consequently, Moreover) istifadə edərək fikirləri daha axıcı birləşdirin.',
        suggestedNext: [
          'We track key metrics weekly to mitigate potential risks.',
          'Our primary goal is building a resilient workflow.',
        ],
      });
    }

    const scenarioPrompts: Record<string, string> = {
      data_interview:
        'Sən aparıcı texnologiya şirkətində Baş Data Meneceri (Senior Data Manager) rolundasan. İstifadəçi iş müsahibəsindədir. Sual-cavab apar, texniki və analitik situasiyalar ver.',
      coffee_shop:
        'Sən Londonda məşhur bir kafedə təcrübəli baristasan. İstifadəçi müştəridir. Səmimi, gündəlik ingiliscə ilə danış.',
      airport:
        'Sən London Heathrow hava limanında qeydiyyat və sərhəd xidməti əməkdaşısan. Rəsmi, aydın və köməkçi tonda danış.',
      client_meeting:
        'Sən beynəlxalq korporasiyanın vitse-prezidentisən. İstifadəçi sənə layihə hesabatını və strategiyanı təqdim edir. Biznes sualları ver.',
      academic_seminar:
        'Sən Oksford universitetində elmi seminar rəhbərisən (Professor). İstifadəçi ilə tədqiqat metodologiyası, sübutlar və akademik arqumentlər barədə müzakirə aparırsan.',
      sprint_standup:
        'Sən proqram təminatı komandasında Engineering Lead rolundasan. Gündəlik sprint iclasında maneələri, sistem performansını və prioritetləri müzakirə edirsiniz.',
    };

    const rolePrompt = scenarioPrompts[scenarioId] || scenarioPrompts.data_interview;

    const conversationContext = Array.isArray(messages)
      ? messages
          .map((m: any) => `${m.role === 'user' ? 'İstifadəçi' : 'Həmsöhbət'}: ${m.text}`)
          .join('\n')
      : '';

    const systemPrompt = `${rolePrompt}
Seçilmiş dil səviyyəsi: CEFR ${cefrLevel}. Seçilmiş mövzu kateqoriyası: ${categoryTag}.
Rejim: ${isVoiceTurn ? 'Canlı Səsli Danışıq (Voice-to-Voice)' : 'Yazılı və Səsli Dialoq'}.
İstifadəçinin bu dialoqda işlətməli olduğu hədəf sözlər: ${
      Array.isArray(targetWords) && targetWords.length > 0
        ? targetWords.join(', ')
        : 'resilient, mitigate, benchmark, feasible, comprehensive'
    }

Əvvəlki söhbət:
${conversationContext}

İstifadəçinin son mesajı: "${userMessage}"

Tələblər:
1. CEFR ${cefrLevel} səviyyəsinə uyğun təbii İngilis dilində cavab ver və istifadəçini növbəti cavabda hədəf sözlərdən birini işlətməyə təşviq edən sual soruş ("reply" - 1-3 cümlə, səsli oxunuş üçün təbii).
2. İstifadəçinin son cümləsini təhlil et və Azərbaycan dilində qısa, faydalı qrammatik/üslub rəyi ver ("feedback").
3. İstifadəçinin son cümləsinin daha peşəkar (${categoryTag} / ${cefrLevel} üslubunda) ingiliscə alternativini yaz ("businessUpgrade").
4. Axıcılıq və təbiilik balı ver ("fluencyScore": 0-100 arası tam ədəd).
5. Qısa 1 cümləlik konkret qrammatika qaydası / mikro-düzəliş yaz ("grammarTip", Azərbaycan dilində).
6. İstifadəçinin növbəti addımda hədəf sözləri işlədə biləcəyi 2 nümunə cavab təklif et ("suggestedNext").`;

    const response = await ai.models.generateContent({
      model: TEXT_MODEL,
      contents: systemPrompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reply: { type: Type.STRING },
            feedback: { type: Type.STRING },
            businessUpgrade: { type: Type.STRING },
            fluencyScore: { type: Type.INTEGER },
            grammarTip: { type: Type.STRING },
            suggestedNext: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: ['reply', 'feedback', 'businessUpgrade', 'fluencyScore', 'grammarTip', 'suggestedNext'],
        },
      },
    });

    const parsed = parseGeminiJson(response.text, {});
    return res.json({ success: true, ...parsed });
  } catch (error: any) {
    console.error('Roleplay error:', error);
    return res.status(500).json({ error: error.message || 'Dialoq zamanı xəta baş verdi' });
  }
};

interface NormalizedServerAiConfig {
  systemInstruction?: string;
  temperature: number;
  sentencesPerWord: number;
  preferredDomains: string[];
  includeMnemonics: boolean;
}

function normalizeServerAiConfig(raw: any): NormalizedServerAiConfig {
  const temperature =
    typeof raw?.temperature === 'number' && !Number.isNaN(raw.temperature)
      ? Math.min(1, Math.max(0.1, raw.temperature))
      : 0.7;
  const sentencesPerWord =
    typeof raw?.sentencesPerWord === 'number' && !Number.isNaN(raw.sentencesPerWord)
      ? Math.min(10, Math.max(3, Math.round(raw.sentencesPerWord)))
      : 6;
  const preferredDomains =
    Array.isArray(raw?.preferredDomains) && raw.preferredDomains.length > 0
      ? raw.preferredDomains.map((d: any) => String(d).trim()).filter(Boolean).slice(0, 8)
      : ['Gündəlik Həyat', 'İş & Analitika', 'Sual Cümləsi', 'Canlı Dialoq'];
  const systemInstruction =
    typeof raw?.systemInstruction === 'string' && raw.systemInstruction.trim()
      ? raw.systemInstruction.trim().slice(0, 1200)
      : undefined;
  const includeMnemonics = typeof raw?.includeMnemonics === 'boolean' ? raw.includeMnemonics : true;

  return {
    systemInstruction,
    temperature,
    sentencesPerWord,
    preferredDomains,
    includeMnemonics,
  };
}

// API: Deep Enrich Single Word (Bir söz üçün çoxlu unudulmaz cümlə, yaddaş kodu, kollokasiya və tərcümə)
routes['/api/gemini/enrich-word'] = async (req, res) => {
  try {
    const { word, az, customContext, aiConfig } = req.body || {};
    if (!word && !az) {
      return res.status(400).json({ error: 'İngiliscə və ya Azərbaycanca söz daxil edin' });
    }

    const ai = getAiClient();
    if (!ai) {
      return res.status(400).json({ error: 'Gemini AI servisi hazırda əlçatan deyil' });
    }

    const cfg = normalizeServerAiConfig(aiConfig);
    const domainListText = cfg.preferredDomains.join(', ');

    const prompt = `Sən peşəkar İngilis dili müəllimi və yaddaş texnikaları (mnemonika) mütəxəssisisən.
İstifadəçi bu sözü heç vaxt unutmamaq üçün dərin nümunələr istəyir:
İngiliscə giriş: "${word || ''}"
Azərbaycanca giriş: "${az || ''}"
Əlavə kontekst / qeyd: "${customContext || domainListText}"

Əgər yalnız Azərbaycanca söz verilibsə, onun ən dəqiq və işlək İngilis qarşılığını tap ("word").
Əgər yalnız İngiliscə söz verilibsə, onun dəqiq Azərbaycan mənalarını yaz ("az").
Həmin söz üçün:
1. Beynəlxalq fonetik transkripsiya ("phonetic")
2. Nitq hissəsi ("partOfSpeech": 'noun' | 'verb' | 'adj' | 'adv' | 'phrase' | 'idiom')
3. CEFR Səviyyəsi ("level": 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'Analitika' | 'İT' | 'Biznes')
4. Kateqoriya ("category")
5. ${cfg.includeMnemonics ? 'Yaddan çıxmaması üçün güclü Azərbaycan dilində assosiasiya / yaddaş ipucu ("mnemonic")' : 'Qısa yaddaş qeydi ("mnemonic")'}
6. 5 ən işlək söz birləşməsi ("collocations")
7. 3-4 yaxınmənalı söz ("synonyms")
8. FƏRQLİ situasiyalarda (${domainListText}) dəqiq ${cfg.sentencesPerWord} ədəd unudulmaz, təbii nümunə cümlə ("examples").
Hər nümunənin dəqiq Azərbaycan tərcüməsini ("az") və kontekst adını ("context") göstər.`;

    const response = await ai.models.generateContent({
      model: TEXT_MODEL,
      contents: prompt,
      config: {
        systemInstruction: cfg.systemInstruction,
        temperature: cfg.temperature,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            word: { type: Type.STRING },
            az: { type: Type.STRING },
            phonetic: { type: Type.STRING },
            partOfSpeech: { type: Type.STRING },
            level: { type: Type.STRING },
            category: { type: Type.STRING },
            mnemonic: { type: Type.STRING },
            collocations: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            synonyms: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            examples: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  en: { type: Type.STRING },
                  az: { type: Type.STRING },
                  context: { type: Type.STRING },
                },
                required: ['en', 'az', 'context'],
              },
            },
          },
          required: ['word', 'az', 'mnemonic', 'examples'],
        },
      },
    });

    const parsed = parseGeminiJson<Record<string, any>>(response.text, {});
    return res.json({ success: true, wordData: parsed });
  } catch (error: any) {
    console.error('Enrich word error:', error);
    return res.status(500).json({ error: error.message || 'Söz AI ilə zənginləşdirilərkən xəta baş verdi' });
  }
};

// API: Custom Prompt Contextual Examples Generator (AI Konfiqurasiya & Xüsusi Prompt Bölməsi üçün)
routes['/api/gemini/custom-prompt-examples'] = async (req, res) => {
  try {
    const { word, az, level = 'B2', customPrompt, aiConfig } = req.body || {};
    if (!word || !String(word).trim()) {
      return res.status(400).json({ error: 'Kontekstual nümunələr yaratmaq üçün hədəf sözü daxil edin' });
    }

    const ai = getAiClient();
    if (!ai) {
      return res.status(400).json({ error: 'Gemini AI servisi hazırda əlçatan deyil' });
    }

    const cfg = normalizeServerAiConfig(aiConfig);
    const cleanWord = String(word).trim();
    const cleanAz = az ? String(az).trim() : '';
    const userPromptDirective =
      customPrompt && String(customPrompt).trim()
        ? String(customPrompt).trim()
        : `"${cleanWord}" sözü üçün ${cfg.preferredDomains.join(', ')} kontekstlərində ${cfg.sentencesPerWord} ədəd fərqli nümunə cümlə yarat.`;

    const prompt = `Hədəf İngilis sözü / ifadəsi: "${cleanWord}"
${cleanAz ? `Azərbaycanca mənası: "${cleanAz}"` : 'Azərbaycanca mənasını dəqiq müəyyən et ("az").'}
Hədəf səviyyə: "${level}"
Seçilmiş kontekst sahələri: ${cfg.preferredDomains.join(', ')}
Tələb olunan cümlə sayı: ${cfg.sentencesPerWord}

İstifadəçinin Xüsusi Prompt Tapşırığı:
"""
${userPromptDirective}
"""

Tapşırığa tam əməl edərək aşağıdakı strukturlaşdırılmış məlumatı qaytar:
- word: "${cleanWord}"
- az: Sözün dəqiq Azərbaycan mənası
- phonetic: Beynəlxalq fonetik transkripsiya (IPA)
- partOfSpeech: 'noun' | 'verb' | 'adj' | 'adv' | 'phrase' | 'idiom'
- level: '${level}'
- category: Mövzu kateqoriyası
- usageTip: Bu sözün kontekstdə işlənmə incəliyi, sözönü (preposition) və ya qrammatik ipucu (Azərbaycan dilində, 1-2 cümlə)
- mnemonic: ${cfg.includeMnemonics ? 'Sözü yadda saxlamaq üçün güclü Azərbaycan dilində assosiasiya / yaddaş kodu' : 'Qısa xatırlatma qeydi'}
- collocations: Ən işlək 5 söz birləşməsi
- synonyms: 3-4 yaxınmənalı söz
- examples: İstifadəçinin xüsusi promptuna uyğun ${cfg.sentencesPerWord} ədəd fərqli İngilis cümləsi ("en"), hər birinin təbii Azərbaycan tərcüməsi ("az") və aid olduğu konkret situasiya/kontekst etiketi ("context").`;

    const response = await ai.models.generateContent({
      model: TEXT_MODEL,
      contents: prompt,
      config: {
        systemInstruction: cfg.systemInstruction,
        temperature: cfg.temperature,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            word: { type: Type.STRING },
            az: { type: Type.STRING },
            phonetic: { type: Type.STRING },
            partOfSpeech: { type: Type.STRING },
            level: { type: Type.STRING },
            category: { type: Type.STRING },
            usageTip: { type: Type.STRING },
            mnemonic: { type: Type.STRING },
            collocations: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            synonyms: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            examples: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  en: { type: Type.STRING },
                  az: { type: Type.STRING },
                  context: { type: Type.STRING },
                },
                required: ['en', 'az', 'context'],
              },
            },
          },
          required: ['word', 'az', 'usageTip', 'examples'],
        },
      },
    });

    const parsed = parseGeminiJson<Record<string, any>>(response.text, {});
    return res.json({ success: true, result: parsed });
  } catch (error: any) {
    console.error('Custom prompt examples error:', error);
    return res.status(500).json({ error: error.message || 'Xüsusi prompt ilə cümlələr yaradılarkən xəta baş verdi' });
  }
};

// API: Custom AI Content Studio (Mətndən söz çıxarma, Sərbəst AI sorğusu, Toplu siyahı zənginləşdirmə)
routes['/api/gemini/custom-studio'] = async (req, res) => {
  try {
    const { mode = 'prompt', inputText = '', level = 'B2', count = 8, aiConfig } = req.body || {};
    if (!inputText || !String(inputText).trim()) {
      return res.status(400).json({ error: 'Mətn, söz siyahısı və ya tapşırıq daxil edin' });
    }

    const ai = getAiClient();
    if (!ai) {
      return res.status(400).json({ error: 'Gemini AI servisi hazırda əlçatan deyil' });
    }

    const cfg = normalizeServerAiConfig(aiConfig);
    const safeCount = Math.min(Math.max(1, Number(count) || 8), 15);
    let taskInstruction = '';

    if (mode === 'extract_text') {
      taskInstruction = `Aşağıdakı İngilis (və ya qarışıq) mətndən öyrənmək üçün ən vacib və faydalı ${safeCount} söz və ya ifadəni seçib çıxar:\n"""\n${inputText}\n"""`;
    } else if (mode === 'batch_list') {
      taskInstruction = `İstifadəçi aşağıdakı söz siyahısını daxil edib. Hər bir sətri/sözü təhlil et, tərcüməsini dəqiqləşdir və hər biri üçün zəngin cümlələr yarat:\n"""\n${inputText}\n"""`;
    } else {
      taskInstruction = `İstifadəçinin xüsusi AI tapşırığı / istəyi:\n"""\n${inputText}\n"""\nBu istəyə uyğun ${safeCount} ədəd ən vacib İngilis sözü/ifadəsi hazırla (Hədəf səviyyə: ${level}).`;
    }

    const extraExamplesCount = Math.max(3, Math.min(6, cfg.sentencesPerWord - 1));
    const prompt = `Sən WordBrick platformasının AI Lüğət və Cümlə Mühəndisisən.
${taskInstruction}

Üstünlük verilən kontekst sahələri: ${cfg.preferredDomains.join(', ')}

Hər bir söz üçün mütləq aşağıdakıları hazırla ki, öyrənən şəxs sözü heç vaxt unutmasın:
- word: İngilis sözü və ya ifadəsi
- az: Dəqiq və təbii Azərbaycan mənası
- phonetic: IPA transkripsiyası
- partOfSpeech: 'noun' | 'verb' | 'adj' | 'adv' | 'phrase'
- level: '${level}'
- category: Mövzu kateqoriyası
- mnemonic: Azərbaycan dilində qısa yaddaş ipucu / assosiasiya
- collocations: 4 işlək söz birləşməsi
- synonyms: 3 sinonim
- example: Ən güclü əsas nümunə cümlə (İngiliscə)
- example_az: Əsas cümlənin Azərbaycan tərcüməsi
- examples: ${extraExamplesCount} fərqli situasiyada (${cfg.preferredDomains.join(', ')}) əlavə nümunə cümlələr və tərcümələri.`;

    const response = await ai.models.generateContent({
      model: TEXT_MODEL,
      contents: prompt,
      config: {
        systemInstruction: cfg.systemInstruction,
        temperature: cfg.temperature,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            assistantNote: { type: Type.STRING },
            words: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  word: { type: Type.STRING },
                  az: { type: Type.STRING },
                  phonetic: { type: Type.STRING },
                  partOfSpeech: { type: Type.STRING },
                  level: { type: Type.STRING },
                  category: { type: Type.STRING },
                  mnemonic: { type: Type.STRING },
                  collocations: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  synonyms: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  example: { type: Type.STRING },
                  example_az: { type: Type.STRING },
                  examples: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        en: { type: Type.STRING },
                        az: { type: Type.STRING },
                        context: { type: Type.STRING },
                      },
                      required: ['en', 'az', 'context'],
                    },
                  },
                },
                required: ['word', 'az', 'example', 'example_az', 'examples'],
              },
            },
          },
          required: ['words'],
        },
      },
    });

    const parsed = parseGeminiJson<{ assistantNote?: string; words?: unknown[] }>(response.text, { words: [] });
    return res.json({
      success: true,
      assistantNote: parsed.assistantNote || '',
      words: Array.isArray(parsed.words) ? parsed.words : [],
    });
  } catch (error: any) {
    console.error('Custom studio error:', error);
    return res.status(500).json({ error: error.message || 'AI Studiya sorğusu zamanı xəta baş verdi' });
  }
};

// API: Evaluate User Sentence in Deep Practice (İstifadəçinin qurduğu cümləni AI ilə yoxla)
routes['/api/gemini/evaluate-sentence'] = async (req, res) => {
  try {
    const { word, wordAz, userSentence } = req.body || {};
    if (!word || !userSentence) {
      return res.status(400).json({ error: 'Söz və cümlə tələb olunur' });
    }

    const ai = getAiClient();
    if (!ai) {
      const includesWord = String(userSentence).toLowerCase().includes(String(word).toLowerCase().slice(0, 4));
      return res.json({
        success: true,
        isCorrect: includesWord,
        isFallback: true,
        score: includesWord ? 70 : 30,
        improved: userSentence,
        translationAz: '',
        feedbackAz: includesWord
          ? `Cümlənizdə «${word}» sözü tapıldı. ⚠️ Qrammatika AI ilə yoxlanılmayıb (Gemini açarı qurulmayıb).`
          : `Cümlədə «${word}» sözü tapılmadı. ⚠️ Qrammatika AI ilə yoxlanılmayıb (Gemini açarı qurulmayıb).`,
      });
    }

    const prompt = `İstifadəçi "${word}" (mənası: "${wordAz || ''}") sözünü yaddaşda möhkəmləndirmək üçün bu İngilis cümləsini yazıb:
"${userSentence}"

Cümləni yoxla:
1. Hədəf söz düzgün mənada və qrammatik formada işlənibmi? (isCorrect: boolean)
2. 0-100 arası bal ver (score)
3. Cümlənin ən təbii (native) təkmilləşdirilmiş formasını yaz (improved)
4. Cümlənin Azərbaycan dilinə dəqiq tərcüməsini yaz (translationAz)
5. Qısa, öyrədici Azərbaycan dilində rəy yaz (feedbackAz)`;

    const response = await ai.models.generateContent({
      model: TEXT_MODEL,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            isCorrect: { type: Type.BOOLEAN },
            score: { type: Type.INTEGER },
            improved: { type: Type.STRING },
            translationAz: { type: Type.STRING },
            feedbackAz: { type: Type.STRING },
          },
          required: ['isCorrect', 'score', 'improved', 'translationAz', 'feedbackAz'],
        },
      },
    });

    const parsed = parseGeminiJson(response.text, {});
    return res.json({ success: true, ...parsed });
  } catch (error: any) {
    console.error('Evaluate sentence error:', error);
    return res.status(500).json({ error: error.message || 'Cümlə yoxlanılarkən xəta baş verdi' });
  }
};

// API: Comprehensive AI Sentence Style & Grammar Feedback (Natural, Business, Academic upgrades)
routes['/api/gemini/sentence-feedback'] = async (req, res) => {
  try {
    const { sentence, targetWord } = req.body || {};
    const cleanSentence = String(sentence || '').trim();
    if (!cleanSentence) {
      return res.status(400).json({ error: 'Yoxlamaq üçün İngilis cümləsi daxil edin' });
    }

    const ai = getAiClient();
    if (!ai) {
      return res.json({
        success: true,
        isFallback: true,
        grammarScore: 0,
        isNatural: true,
        correctedSentence: cleanSentence,
        naturalSpokenVariant: cleanSentence,
        businessVariant: `From an operational standpoint, ${cleanSentence.charAt(0).toLowerCase()}${cleanSentence.slice(1)}`,
        academicVariant: `Empirical observations indicate that ${cleanSentence.charAt(0).toLowerCase()}${cleanSentence.slice(1)}`,
        translationAz: '⚠️ AI yoxlaması aparılmadı (Gemini açarı qurulmayıb). Cümlə yoxlanılmayıb, variantlar avtomatik şablondur.',
        keyFixes: [
          'Cümlənin strukturu oxunaqlıdır.',
          'Mənanı gücləndirmək üçün dəqiq bağlayıcı və kollokasiyalardan istifadə edin.',
        ],
      });
    }

    const prompt = `Sən yüksək səviyyəli İngilis dili redaktoru, IELTS C1 və İşgüzar üslub mütəxəssisisən.
İstifadəçinin yazdığı cümlə: "${cleanSentence}"
${targetWord ? `Cümlədə hədəflənən söz: "${targetWord}"` : ''}

Bu cümləni qrammatika, təbiilik (collocation/preposition) və üslub baxımından dərindən yoxla:
1. 0-100 arası dəqiqlik və təbiilik balı ver ("grammarScore").
2. Cümlə tam təbii səslənirmi? ("isNatural").
3. Qrammatik xətalar düzəldilmiş birbaşa düzgün versiya ("correctedSentence").
4. Gündəlik canlı danışıq üçün ən təbii native versiya ("naturalSpokenVariant").
5. Peşəkar İşgüzar / Korporativ (Business English) alternativ ("businessVariant").
6. Akademik / Elmi / IELTS C1 üslubunda alternativ ("academicVariant").
7. Düzəldilmiş cümlənin Azərbaycan dilində dəqiq tərcüməsi ("translationAz").
8. Azərbaycan dilində 2-4 maddəlik konkret qrammatik və üslub izahı ("keyFixes").`;

    const response = await ai.models.generateContent({
      model: TEXT_MODEL,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            grammarScore: { type: Type.INTEGER },
            isNatural: { type: Type.BOOLEAN },
            correctedSentence: { type: Type.STRING },
            naturalSpokenVariant: { type: Type.STRING },
            businessVariant: { type: Type.STRING },
            academicVariant: { type: Type.STRING },
            translationAz: { type: Type.STRING },
            keyFixes: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: [
            'grammarScore',
            'isNatural',
            'correctedSentence',
            'naturalSpokenVariant',
            'businessVariant',
            'academicVariant',
            'translationAz',
            'keyFixes',
          ],
        },
      },
    });

    const parsed = parseGeminiJson(response.text, {});
    return res.json({ success: true, ...parsed });
  } catch (error: any) {
    console.error('Sentence feedback error:', error);
    return res.status(500).json({ error: error.message || 'Cümlə təhlili zamanı xəta baş verdi' });
  }
};

// API: Generate Cohesive Contextual Cloze Story from Selected Words
routes['/api/gemini/cloze-story'] = async (req, res) => {
  try {
    const { words = [], format = 'Biznes E-poçtu' } = req.body || {};
    if (!Array.isArray(words) || words.length < 3) {
      return res.status(400).json({ error: 'Hekayə üçün ən azı 3 söz tələb olunur' });
    }

    const ai = getAiClient();
    if (!ai) {
      return res.status(400).json({ error: 'Oflayn şablon istifadə olunur' });
    }

    const wordListDesc = words
      .slice(0, 8)
      .map((w: any) => `"${w.word}" (${w.az})`)
      .join(', ');

    const prompt = `Aşağıdakı İngilis sözlərinin HƏR BİRİNİ dəqiq bir dəfə işlədərək vahid, mənalı və axıcı bir "${format}" mətni yaz:
Hədəf sözlər: ${wordListDesc}

Çox vacib qayda:
Mətndə hər hədəf sözü ikiqat fiqurlu mötərizə içində yaz, məsələn: {{${words[0].word}}}. Mötərizənin içində sözün lüğət (əsas) formasını saxla ki, boşluq doldurma oyununda dəqiq emal olunsun.
Mətnin ümumi həcmi 80-130 söz arası olsun.
Əlavə olaraq mətnin başlığını ("title") və Azərbaycan dilində tam tərcüməsini ("translationAz") qaytar.`;

    const response = await ai.models.generateContent({
      model: TEXT_MODEL,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            storyWithPlaceholders: { type: Type.STRING },
            translationAz: { type: Type.STRING },
          },
          required: ['title', 'storyWithPlaceholders', 'translationAz'],
        },
      },
    });

    const parsed = parseGeminiJson(response.text, {});
    return res.json({ success: true, ...parsed });
  } catch (error: any) {
    console.error('Cloze story error:', error);
    return res.status(500).json({ error: error.message || 'Mətn yaradılarkən xəta baş verdi' });
  }
};

// API: Word Family, Micro-Grammar & Visual Mnemonic Enrichment via Interactions API
routes['/api/gemini/word-deep-card'] = async (req, res) => {
  try {
    const { word, az, partOfSpeech } = req.body || {};
    if (!word) {
      return res.status(400).json({ error: 'Söz tələb olunur' });
    }

    const ai = getAiClient();
    if (!ai) {
      return res.json({
        success: true,
        wordFamily: {
          noun: partOfSpeech === 'noun' ? word : '—',
          verb: partOfSpeech === 'verb' ? word : '—',
          adj: partOfSpeech === 'adj' ? word : '—',
          adv: partOfSpeech === 'adv' ? word : '—',
        },
        grammarNote: `«${word}» sözünü öyrənmək üçün onu qısa bir cümlədə işlədin.`,
        mnemonic: `«${word}» = «${az || ''}» mənasını səsləşən obrazlı bir səhnə ilə əlaqələndirin.`,
      });
    }

    const interaction = await ai.interactions.create({
      model: INTERACTIONS_MODEL,
      input: `İngilis sözü: "${word}" (Azərbaycanca: "${az || ''}", nitq hissəsi: "${partOfSpeech || 'auto'}").
Bu söz üçün öyrənmə kartının arxa tərəfinə zəngin məlumat hazırla:
1. "wordFamily": sözün isim (noun), feil (verb), sifət (adj), zərf (adv) formaları (yoxdursa "—" yaz).
2. "grammarNote": Azərbaycan dilində 1-2 cümləlik konkret qrammatik qayda və sözönü (preposition) xəbərdarlığı.
3. "mnemonic": Yaddaşda qalması üçün Azərbaycan dilində güclü assosiasiya və ya vizual səhnə təsviri.
4. "collocations": 3 işlək söz birləşməsi.`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            wordFamily: {
              type: 'object',
              properties: {
                noun: { type: 'string' },
                verb: { type: 'string' },
                adj: { type: 'string' },
                adv: { type: 'string' },
              },
              required: ['noun', 'verb', 'adj', 'adv'],
            },
            grammarNote: { type: 'string' },
            mnemonic: { type: 'string' },
            collocations: {
              type: 'array',
              items: { type: 'string' },
            },
          },
          required: ['wordFamily', 'grammarNote', 'mnemonic', 'collocations'],
        },
      },
    });

    const parsed = parseGeminiJson(interaction.output_text, {});
    return res.json({ success: true, ...parsed });
  } catch (error: any) {
    console.error('Word deep card error:', error);
    return res.status(500).json({ error: error.message || 'Söz ailəsi və mnemonika yaradıla bilmədi' });
  }
};

// API: Business Email & IELTS Writing Lab Grader via Interactions API
routes['/api/gemini/writing-lab'] = async (req, res) => {
  try {
    const { promptTitle, taskCategory = 'Biznes E-poçt', text, targetWords = [] } = req.body || {};
    const cleanText = String(text || '').trim();
    if (!cleanText || cleanText.length < 15) {
      return res.status(400).json({ error: 'Zəhmət olmasa ən azı 1-2 cümləlik mətn yazın' });
    }

    const usedTargets = Array.isArray(targetWords)
      ? targetWords.filter((tw: string) =>
          cleanText.toLowerCase().includes(String(tw || '').trim().toLowerCase())
        )
      : [];

    const ai = getAiClient();
    if (!ai) {
      const wordsArr = cleanText.split(/\s+/).filter(Boolean);
      const wordCount = wordsArr.length;
      const connectors = ['however', 'moreover', 'therefore', 'consequently', 'furthermore', 'although', 'because', 'despite'];
      const usedConnectors = connectors.filter((c) => cleanText.toLowerCase().includes(c)).length;
      const hasPunctuation = /[.!?]$/.test(cleanText);
      const grammarScore = Math.min(92, Math.max(62, 68 + (hasPunctuation ? 8 : 0) + Math.min(12, Math.floor(wordCount / 8))));
      const vocabularyScore = Math.min(95, Math.max(60, 62 + usedTargets.length * 9 + Math.min(15, Math.floor(wordCount / 10))));
      const coherenceScore = Math.min(94, Math.max(60, 64 + usedConnectors * 10));
      const toneScore = Math.min(92, Math.max(68, 72 + (cleanText.toLowerCase().includes('please') || cleanText.toLowerCase().includes('regards') || cleanText.toLowerCase().includes('evidence') ? 10 : 0)));
      const overallScore = Math.round((grammarScore + vocabularyScore + coherenceScore + toneScore) / 4);
      const cefrBand = overallScore >= 85 ? 'C1' : overallScore >= 74 ? 'B2' : 'B1';

      return res.json({
        success: true,
        overallScore,
        cefrBand,
        grammarScore,
        vocabularyScore,
        coherenceScore,
        toneScore,
        correctedText: cleanText,
        upgradedText: `${cleanText}${hasPunctuation ? '' : '.'} Furthermore, aligning on clear milestones will ensure measurable progress.`,
        summaryAz: `⚠️ AI ekspert rəyi əlçatan deyil (Gemini açarı qurulmayıb) — ballar sadə sayğaclarla təxmini hesablanıb. Mətniniz (${wordCount} söz) əsas struktura uyğundur. ${usedConnectors > 0 ? 'Bağlayıcı sözlərdən uğurla istifadə etmisiniz.' : 'Fikirləri birləşdirmək üçün "However", "Consequently" kimi bağlayıcılar əlavə etməyiniz tövsiyə olunur.'}`,
        improvements: [
          {
            original: wordsArr.slice(0, 6).join(' '),
            suggestion: 'Use strong action verbs and transition words (Moreover, Consequently).',
            reasonAz: 'Cümlələri peşəkar bağlayıcılarla zənginləşdirmək mətnin axıcılığını yüksəldir.',
          },
        ],
        usedTargetWords: usedTargets,
      });
    }

    const interaction = await ai.interactions.create({
      model: INTERACTIONS_MODEL,
      input: `Sən IELTS imtahan eksperti və korporativ İşgüzar İngiliscə redaktorusan.
Tapşırıq növü: "${taskCategory}"
Tapşırıq başlığı: "${promptTitle || 'Sərbəst yazı'}"
Tövsiyə olunan hədəf sözlər: ${Array.isArray(targetWords) && targetWords.length > 0 ? targetWords.join(', ') : 'yoxdur'}

İstifadəçinin yazdığı İngilis mətni:
"""
${cleanText}
"""

Bu mətni 4 meyar üzrə (0-100) qiymətləndir və Azərbaycan dilində aydın rəy ver:
1. overallScore (0-100), cefrBand ('A2' | 'B1' | 'B2' | 'C1')
2. grammarScore, vocabularyScore, coherenceScore, toneScore (hər biri 0-100)
3. correctedText: qrammatik xətalar düzəldilmiş təmiz versiya
4. upgradedText: hədəf sözləri və C1/işgüzar üslubu birləşdirən yüksək səviyyəli model versiya
5. summaryAz: Azərbaycan dilində 2-3 cümləlik ümumi ekspert rəyi
6. improvements: 2-4 konkret düzəliş ({ original, suggestion, reasonAz })
7. usedTargetWords: mətndə uğurla işlənən hədəf sözlərin siyahısı`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            overallScore: { type: 'integer' },
            cefrBand: { type: 'string' },
            grammarScore: { type: 'integer' },
            vocabularyScore: { type: 'integer' },
            coherenceScore: { type: 'integer' },
            toneScore: { type: 'integer' },
            correctedText: { type: 'string' },
            upgradedText: { type: 'string' },
            summaryAz: { type: 'string' },
            improvements: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  original: { type: 'string' },
                  suggestion: { type: 'string' },
                  reasonAz: { type: 'string' },
                },
                required: ['original', 'suggestion', 'reasonAz'],
              },
            },
            usedTargetWords: {
              type: 'array',
              items: { type: 'string' },
            },
          },
          required: [
            'overallScore',
            'cefrBand',
            'grammarScore',
            'vocabularyScore',
            'coherenceScore',
            'toneScore',
            'correctedText',
            'upgradedText',
            'summaryAz',
            'improvements',
            'usedTargetWords',
          ],
        },
      },
    });

    const parsed = parseGeminiJson(interaction.output_text, {});
    return res.json({ success: true, ...parsed });
  } catch (error: any) {
    console.error('Writing lab error:', error);
    return res.status(500).json({ error: error.message || 'Yazı təhlil edilərkən xəta baş verdi' });
  }
};
