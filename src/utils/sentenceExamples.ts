import { WordItem, WordExample } from '../types';
import { getCollocationsForWord } from '../data/collocations';
import { wordStem } from './leitner';

/**
 * Hər bir əsas söz üçün xüsusi hazırlanmış çoxkontekstli cümlə bankı.
 * Digər bütün sözlər üçün nitq hissəsinə (verb, noun, adj, adv, phrase) uyğun
 * dinamik 6+ fərqli situasiyalı nümunə cümlələr avtomatik yaradılır və
 * istifadəçinin və ya AI-nin əlavə etdiyi cümlələrlə birləşdirilir.
 */
const CURATED_WORD_EXAMPLES: Record<string, WordExample[]> = {
  resilient: [
    {
      en: 'Even after unexpected market shocks, their business model remained remarkably resilient.',
      az: 'Gözlənilməz bazar sarsıntılarından sonra belə onların biznes modeli heyrətamiz dərəcədə dözümlü qaldı.',
      context: 'Biznes & Strategiya',
      source: 'builtin',
    },
    {
      en: 'Children are often much more resilient to sudden life changes than adults expect.',
      az: 'Uşaqlar qəfil həyat dəyişikliklərinə qarşı böyüklərin gözlədiyindən daha dözümlü olurlar.',
      context: 'Gündəlik Həyat',
      source: 'builtin',
    },
    {
      en: 'How can we design a cloud architecture that stays resilient during traffic spikes?',
      az: 'Trafik sıçrayışları zamanı dayanıqlı qalan bulud arxitekturasını necə qura bilərik?',
      context: 'Sual & İT',
      source: 'builtin',
    },
    {
      en: 'Without automated backups, our legacy database is not resilient against hardware failures.',
      az: 'Avtomatik ehtiyat nüsxələr olmadan köhnə bazamız avadanlıq nasazlıqlarına qarşı dözümlü deyil.',
      context: 'İnkar & Risk',
      source: 'builtin',
    },
    {
      en: 'Building a resilient mindset helps you recover quickly from setbacks at work.',
      az: 'Dözümlü düşüncə tərzi formalaşdırmaq işdəki uğursuzluqlardan tez bərpa olmağa kömək edir.',
      context: 'Kollokasiya',
      source: 'builtin',
    },
  ],
  gather: [
    {
      en: 'Before building the dashboard, let us gather clear requirements from every department.',
      az: 'Paneli qurmazdan əvvəl gəlin hər şöbədən dəqiq tələbləri toplayaq.',
      context: 'İş & Analitika',
      source: 'builtin',
    },
    {
      en: 'Our whole family likes to gather around the table on Sunday evenings.',
      az: 'Bütün ailəmiz bazar axşamları süfrə ətrafında toplaşmağı sevir.',
      context: 'Gündəlik Həyat',
      source: 'builtin',
    },
    {
      en: 'Did the research team gather enough survey responses to draw a reliable conclusion?',
      az: 'Tədqiqat komandası etibarlı nəticə çıxarmaq üçün kifayət qədər sorğu cavabı topladımı?',
      context: 'Sual Konteksti',
      source: 'builtin',
    },
    {
      en: 'We should not make budget cuts until we gather all relevant financial evidence.',
      az: 'Bütün müvafiq maliyyə sübutlarını toplamayana qədər büdcə ixtisarları etməməliyik.',
      context: 'Qərarvermə',
      source: 'builtin',
    },
    {
      en: 'Analysts gather actionable insights by combining user interviews with behavioral logs.',
      az: 'Analitiklər istifadəçi müsahibələrini davranış jurnalları ilə birləşdirərək faydalı anlayışlar toplayırlar.',
      context: 'Kollokasiya',
      source: 'builtin',
    },
  ],
  aggregate: [
    {
      en: 'We use a nightly SQL job to aggregate daily transactions into regional summaries.',
      az: 'Gündəlik əməliyyatları regional xülasələr halında ümumiləşdirmək üçün gecə SQL tapşırığından istifadə edirik.',
      context: 'SQL & Data',
      source: 'builtin',
    },
    {
      en: 'In the aggregate, small daily study habits produce massive career breakthroughs.',
      az: 'Ümumilikdə götürdükdə, kiçik gündəlik öyrənmə vərdişləri böyük karyera sıçrayışları yaradır.',
      context: 'Sabit İfadə',
      source: 'builtin',
    },
    {
      en: 'Can this tool aggregate customer reviews from five different platforms at once?',
      az: 'Bu alət eyni anda beş fərqli platformadan müştəri rəylərini toplayıb ümumiləşdirə bilirmi?',
      context: 'Sual Konteksti',
      source: 'builtin',
    },
    {
      en: 'Never aggregate sensitive records without anonymizing personal identifiers first.',
      az: 'Şəxsi identifikatorları əvvəlcə anonimləşdirmədən həssas qeydləri heç vaxt ümumiləşdirməyin.',
      context: 'Qayda & Təhlükəsizlik',
      source: 'builtin',
    },
    {
      en: 'Aggregate demand rose sharply during the final quarter of the fiscal year.',
      az: 'Maliyyə ilinin son rübündə məcmu tələb kəskin şəkildə artdı.',
      context: 'İqtisadiyyat',
      source: 'builtin',
    },
  ],
  pipeline: [
    {
      en: 'When a schema change broke the ingestion pipeline, the morning report was delayed.',
      az: 'Sxem dəyişikliyi məlumat qəbulu boru xəttini sıradan çıxaranda səhər hesabatı gecikdi.',
      context: 'Data Mühəndisliyi',
      source: 'builtin',
    },
    {
      en: 'We already have three exciting mobile features in the pipeline for next month.',
      az: 'Gələn ay üçün artıq hazırlıq mərhələsində (boru xəttində) üç maraqlı mobil funksiyamız var.',
      context: 'İdiomatik İfadə',
      source: 'builtin',
    },
    {
      en: 'How long does your automated CI/CD pipeline take to run all integration tests?',
      az: 'Avtomatlaşdırılmış CI/CD xəttinizin bütün inteqrasiya testlərini icra etməsi nə qədər çəkir?',
      context: 'Sual & DevOps',
      source: 'builtin',
    },
    {
      en: 'Our B2B sales pipeline looks much stronger this quarter thanks to enterprise referrals.',
      az: 'Korporativ tövsiyələr sayəsində B2B satış axınımız bu rüb daha güclü görünür.',
      context: 'Biznes & Satış',
      source: 'builtin',
    },
    {
      en: 'Monitoring every stage of the pipeline prevents silent data corruption.',
      az: 'Boru xəttinin hər mərhələsinə nəzarət etmək gizli məlumat korlanmasının qarşısını alır.',
      context: 'Keyfiyyət Nəzarəti',
      source: 'builtin',
    },
  ],
  outlier: [
    {
      en: 'A single billion-dollar transaction acted as an extreme outlier and skewed the mean.',
      az: 'Tək bir milyard dollarlıq əməliyyat kəskin kənarlaşan göstərici rolunu oynayaraq ədədi ortanı təhrif etdi.',
      context: 'Statistika',
      source: 'builtin',
    },
    {
      en: 'Among quiet suburban towns, that vibrant tech hub is a fascinating cultural outlier.',
      az: 'Sakit ətraf qəsəbələr arasında həmin canlı texnologiya mərkəzi maraqlı bir mədəni istisnadır.',
      context: 'Gündəlik & Məcazi',
      source: 'builtin',
    },
    {
      en: 'Should we investigate this outlier as a fraud signal instead of deleting it?',
      az: 'Bu kənarlaşan göstəricini silmək əvəzinə dələduzluq siqnalı kimi araşdırmalıyıqmı?',
      context: 'Sual & Analitika',
      source: 'builtin',
    },
    {
      en: 'Median values are far less sensitive to outliers than simple averages.',
      az: 'Median qiymətlər sadə ortalamalarla müqayisədə kənarlaşan göstəricilərə qarşı qat-qat az həssasdır.',
      context: 'Müqayisə',
      source: 'builtin',
    },
    {
      en: 'Automated outlier detection alerted our ops team within thirty seconds.',
      az: 'Avtomatik kənarlaşma aşkarlanması əməliyyat komandamızı otuz saniyə ərzində xəbərdar etdi.',
      context: 'Kollokasiya',
      source: 'builtin',
    },
  ],
};

const CURATED_MNEMONICS: Record<string, string> = {
  resilient: 'Yadda saxla: "Rezin" kimi elastik! Sıxıldıqca qırılmır, yenidən əvvəlki formasına qayıdır → dözümlü, elastik.',
  gather: '"Together" (birlikdə) sözü ilə eyni kökdəndir! İnsanları və ya məlumatları "bir yerə yığmaq, toplamaq".',
  aggregate: '"Aqreqat" — çoxlu xırda hissələri bir böyük kütlədə "cəmləmək, ümumiləşdirmək".',
  pipeline: '"Pipe" (boru) + "Line" (xətt): Su boru xətti ilə axdığı kimi, məlumatların da mərhələ-mərhələ axdığı zəncir.',
  outlier: '"Out" (kənarda) + "Lie" (yerləşmək): Hamıdan kənarda dayanan rəqəm və ya istisna hal.',
  benchmark: 'Ustaların masanın ("bench") üzərinə qoyduğu ölçü nişanı ("mark") → müqayisə üçün etalon göstərici!',
  latency: '"Late" (gecikmək) sözünü xatırla → sorğu göndərəndən cavab gələnə qədərki gecikmə müddəti.',
  bottleneck: '"Bottle" (şüşə) + "Neck" (boğaz): Şüşənin ən dar boğaz hissəsi suyu ləngitdiyi kimi, prosesi ləngidən dar keçid.',
  leverage: '"Lever" (ling): Kiçik güclə böyük daşı qaldıran ling kimi mövcud imkanlardan maksimum yararlanmaq.',
  discrepancy: 'İki hesabat arasında "uyğunsuzluq, fərq" çıxanda həyəcan siqnalı çalınır.',
};

export function getMnemonicHint(word: WordItem): string {
  if (word.mnemonic && word.mnemonic.trim()) {
    return word.mnemonic.trim();
  }
  const key = word.word.trim().toLowerCase();
  if (CURATED_MNEMONICS[key]) {
    return CURATED_MNEMONICS[key];
  }
  const firstMeaning = word.az.split(',')[0].trim();
  return `«${word.word}» sözünü eşidəndə beynində real bir səhnə canlandır və onu birbaşa «${firstMeaning}» mənası ilə əlaqələndir.`;
}

export function getCollocationsList(word: WordItem): string[] {
  if (Array.isArray(word.collocations) && word.collocations.length > 0) {
    return word.collocations;
  }
  return getCollocationsForWord(word.word);
}

/**
 * Nitq hissəsinə uyğun təbii və müxtəlif kontekstli əlavə cümlələr yaradır ki,
 * istənilən söz üçün ən azı 6 fərqli nümunə həmişə hazır olsun.
 */
function buildContextualTemplates(word: WordItem): WordExample[] {
  const w = word.word.trim();
  const wLower = w.toLowerCase();
  const azClean = word.az.split(',')[0].trim();
  const collocations = getCollocationsList(word);
  const topCollocation = collocations[0] || wLower;
  const pos = word.partOfSpeech || 'noun';

  if (pos === 'verb') {
    return [
      {
        en: `In everyday work, experienced teams ${wLower} key details before making a final promise.`,
        az: `Gündəlik işdə təcrübəli komandalar yekun söz verməzdən əvvəl əsas detalları (${azClean}) dəqiqləşdirib icra edirlər.`,
        context: 'İş & Komanda',
        source: 'builtin',
      },
      {
        en: `How effectively do you ${wLower} complex tasks when deadlines become tight?`,
        az: `Son tarixlər sıxlaşanda mürəkkəb tapşırıqları nə dərəcədə effektiv şəkildə icra edirsiniz (${azClean})?`,
        context: 'Sual Konteksti',
        source: 'builtin',
      },
      {
        en: `If we fail to ${wLower} early in the project, small mistakes will multiply later.`,
        az: `Əgər layihənin əvvəlində bunu etməsək (${azClean}), kiçik səhvlər sonradan qat-qat artacaq.`,
        context: 'Şərt & Nəticə',
        source: 'builtin',
      },
      {
        en: `To achieve faster results, our analysts always try to ${topCollocation} systematically.`,
        az: `Daha sürətli nəticə əldə etmək üçün analitiklərimiz həmişə «${topCollocation}» yanaşmasını sistemli tətbiq edirlər.`,
        context: 'Kollokasiya',
        source: 'builtin',
      },
      {
        en: `Even in casual conversations, knowing when to ${wLower} makes your message clearer.`,
        az: `Hətta gündəlik söhbətlərdə də nə vaxt hərəkətə keçməyi (${azClean}) bilmək fikrinizi daha aydın edir.`,
        context: 'Gündəlik Həyat',
        source: 'builtin',
      },
    ];
  }

  if (pos === 'adj') {
    return [
      {
        en: `Every manager appreciates a ${wLower} approach when solving unexpected client problems.`,
        az: `Gözlənilməz müştəri problemlərini həll edərkən hər bir rəhbər ${azClean} yanaşmanı yüksək qiymətləndirir.`,
        context: 'Biznes & Karyera',
        source: 'builtin',
      },
      {
        en: `Is your current strategy truly ${wLower} enough for next year's growth targets?`,
        az: `Hazırkı strategiyanız gələn ilin artım hədəfləri üçün həqiqətən kifayət qədər uyğundurmu (${azClean})?`,
        context: 'Sual Konteksti',
        source: 'builtin',
      },
      {
        en: `A plan that looks good on paper is useless if it is not ${wLower} in real life.`,
        az: `Kağız üzərində yaxşı görünən plan real həyatda ${azClean} deyilsə, faydasızdır.`,
        context: 'İnkar & Müqayisə',
        source: 'builtin',
      },
      {
        en: `Experts frequently highlight "${topCollocation}" as a standard in modern industry.`,
        az: `Mütəxəssislər müasir sənayedə «${topCollocation}» ifadəsini tez-tez əsas standart kimi vurğulayırlar.`,
        context: 'Kollokasiya',
        source: 'builtin',
      },
      {
        en: `Living a balanced life requires ${wLower} habits that you can repeat every single day.`,
        az: `Balanslı həyat sürmək hər gün təkrarlaya biləcəyiniz ${azClean} vərdişlər tələb edir.`,
        context: 'Gündəlik Həyat',
        source: 'builtin',
      },
    ];
  }

  if (pos === 'adv') {
    return [
      {
        en: `The system responded ${wLower} once we optimized the main database index.`,
        az: `Əsas verilənlər bazası indeksini optimallaşdırdıqdan sonra sistem ${azClean} şəkildə cavab verdi.`,
        context: 'Texnologiya',
        source: 'builtin',
      },
      {
        en: `Why did the metrics change so ${wLower} right after the weekend release?`,
        az: `Həftəsonu yenilənməsindən dərhal sonra göstəricilər niyə belə ${azClean} dəyişdi?`,
        context: 'Sual Konteksti',
        source: 'builtin',
      },
      {
        en: `She explained the complex chart ${wLower} so every stakeholder understood the action plan.`,
        az: `O, mürəkkəb qrafiki elə ${azClean} izah etdi ki, hər bir tərəfdaş fəaliyyət planını başa düşdü.`,
        context: 'Təqdimat & İş',
        source: 'builtin',
      },
      {
        en: `Things rarely improve ${wLower} unless you track your progress with clear numbers.`,
        az: `İrəliləyişinizi dəqiq rəqəmlərlə izləməsəniz, işlər nadir hallarda öz-özünə ${azClean} yaxşılaşır.`,
        context: 'Gündəlik & Vərdiş',
        source: 'builtin',
      },
      {
        en: `In professional writing, using "${wLower}" adds precision to your argument.`,
        az: `Peşəkar yazıda «${wLower}» (${azClean}) sözündən istifadə arqumentinizə dəqiqlik qatır.`,
        context: 'Akademik Üslub',
        source: 'builtin',
      },
    ];
  }

  if (pos === 'phrase' || pos === 'idiom') {
    return [
      {
        en: `During our weekly standup, the product lead used "${wLower}" to summarize the situation.`,
        az: `Həftəlik görüşümüz zamanı məhsul rəhbəri vəziyyəti ümumiləşdirmək üçün «${wLower}» (${azClean}) ifadəsini işlətdi.`,
        context: 'İş Görüşü',
        source: 'builtin',
      },
      {
        en: `In everyday English, native speakers naturally say "${wLower}" in conversations.`,
        az: `Gündəlik İngilis dilində ana dili daşıyıcıları söhbət zamanı təbii olaraq «${wLower}» (${azClean}) deyirlər.`,
        context: 'Canlı Danışıq',
        source: 'builtin',
      },
      {
        en: `When would you use "${wLower}" in an email to an international client?`,
        az: `Beynəlxalq müştəriyə yazılan e-poçtda «${wLower}» (${azClean}) ifadəsini nə vaxt işlədərdiniz?`,
        context: 'Sual & Yazışma',
        source: 'builtin',
      },
      {
        en: `Understanding phrases like "${wLower}" helps you follow fast podcasts effortlessly.`,
        az: `«${wLower}» (${azClean}) kimi ifadələri başa düşmək sürətli podkastları rahat izləməyə kömək edir.`,
        context: 'Dinləmə & Media',
        source: 'builtin',
      },
      {
        en: `Try replacing long explanations with "${wLower}" to sound more concise and fluent.`,
        az: `Daha yığcam və səlis səslənmək üçün uzun izahları «${wLower}» (${azClean}) ilə əvəz etməyə çalışın.`,
        context: 'Səlislik İpucu',
        source: 'builtin',
      },
    ];
  }

  // Default: noun
  return [
    {
      en: `Tracking every ${wLower} carefully helped our analytics team prevent costly surprises.`,
      az: `Hər bir ${azClean} göstəricisini diqqətlə izləmək analitika komandamıza baha başa gələn sürprizlərin qarşısını almağa kömək etdi.`,
      context: 'Analitika & İş',
      source: 'builtin',
    },
    {
      en: `What is the biggest ${wLower} your team faces during busy project sprints?`,
      az: `Gərgin layihə sprintləri zamanı komandanızın üzləşdiyi ən böyük ${azClean} nədir?`,
      context: 'Sual Konteksti',
      source: 'builtin',
    },
    {
      en: `Without a clear ${wLower}, even talented people can waste hours on low-priority tasks.`,
      az: `Aydın bir ${azClean} olmadan hətta istedadlı insanlar da ikinci dərəcəli işlərə saatlarla vaxt itirə bilərlər.`,
      context: 'İnkar & Nəticə',
      source: 'builtin',
    },
    {
      en: `In technical discussions, "${topCollocation}" is a phrase you will hear almost every week.`,
      az: `Texniki müzakirələrdə «${topCollocation}» demək olar ki, hər həftə eşidəcəyiniz bir ifadədir.`,
      context: 'Kollokasiya',
      source: 'builtin',
    },
    {
      en: `Once I understood the real meaning of ${wLower}, articles and podcasts became much clearer.`,
      az: `«${wLower}» (${azClean}) anlayışının əsl mənasını qavradıqdan sonra məqalələr və podkastlar qat-qat aydınlaşdı.`,
      context: 'Gündəlik Öyrənmə',
      source: 'builtin',
    },
  ];
}

/**
 * Hər bir söz üçün bütün mövcud cümlələri (əsas cümlə + istifadəçi/AI cümlələri + çoxkontekstli baza)
 * təkrarsız şəkildə birləşdirir (ən azı 6 zəngin nümunə qaytarır).
 */
export function getRichExamplesForWord(word: WordItem): WordExample[] {
  const seen = new Set<string>();
  const combined: WordExample[] = [];

  const pushUnique = (ex: WordExample) => {
    const cleanEn = ex.en?.trim();
    if (!cleanEn) return;
    const key = cleanEn.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    combined.push({
      en: cleanEn,
      az: ex.az?.trim() || '',
      context: ex.context?.trim() || 'Kontekst',
      source: ex.source || 'builtin',
    });
  };

  // 1. Primary example on WordItem
  if (word.example && word.example.trim()) {
    pushUnique({
      en: word.example,
      az: word.example_az || '',
      context: word.category || 'Əsas Nümunə',
      source: 'builtin',
    });
  }

  // 2. Saved AI or User custom examples persisted on WordItem
  if (Array.isArray(word.examples)) {
    for (const ex of word.examples) {
      pushUnique(ex);
    }
  }

  // 3. Curated multi-context examples if available
  const cleanWordKey = word.word.trim().toLowerCase();
  if (CURATED_WORD_EXAMPLES[cleanWordKey]) {
    for (const ex of CURATED_WORD_EXAMPLES[cleanWordKey]) {
      pushUnique(ex);
    }
  }

  // 4. Fill up with contextual POS templates so every word has >= 6 rich examples
  if (combined.length < 6) {
    const generated = buildContextualTemplates(word);
    for (const ex of generated) {
      pushUnique(ex);
      if (combined.length >= 7) break;
    }
  }

  return combined;
}

/**
 * Cümlə daxilində hədəf sözü (və onun şəkilçili formalarını) vurğulamaq üçün hissələrə bölür.
 */
export function splitSentenceWithHighlight(
  sentence: string,
  targetWord: string
): Array<{ text: string; isMatch: boolean }> {
  if (!sentence || !targetWord) {
    return [{ text: sentence || '', isMatch: false }];
  }

  const trimmedTarget = targetWord.trim();
  const escapedExact = trimmedTarget.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const stem = wordStem(trimmedTarget);
  const escapedStem = stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  const pattern =
    stem.length >= 4
      ? new RegExp(`(\\b${escapedExact}[a-z]*\\b|\\b${escapedStem}[a-z]*\\b)`, 'gi')
      : new RegExp(`(\\b${escapedExact}[a-z]*\\b)`, 'gi');

  const parts = sentence.split(pattern);
  if (parts.length <= 1) {
    return [{ text: sentence, isMatch: false }];
  }

  return parts
    .filter((p) => p.length > 0)
    .map((part, idx) => ({
      text: part,
      // String.prototype.split with 1 capturing group places matched tokens at odd indices
      isMatch: idx % 2 === 1,
    }));
}

/**
 * Boşluğu Doldur (Cloze) oyunu üçün cümlədəki hədəf sözü "_______" ilə əvəzləyir.
 */
export function maskWordInSentence(
  sentence: string,
  targetWord: string
): { masked: string; matchedToken: string } {
  const segments = splitSentenceWithHighlight(sentence, targetWord);
  let matchedToken = targetWord;
  let replacedOnce = false;

  const masked = segments
    .map((seg) => {
      if (seg.isMatch && !replacedOnce) {
        matchedToken = seg.text;
        replacedOnce = true;
        return '_______';
      }
      return seg.text;
    })
    .join('');

  if (!replacedOnce) {
    return {
      masked: `${sentence} (_______)`,
      matchedToken: targetWord,
    };
  }

  return { masked, matchedToken };
}

/**
 * Cümlə Qur (Scramble) oyunu üçün cümləni söz plitələrinə ayırır.
 */
export function tokenizeSentenceForScramble(sentence: string): string[] {
  return sentence
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .filter(Boolean);
}
