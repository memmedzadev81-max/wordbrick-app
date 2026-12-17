export interface ArticleSentence {
  en: string;
  az: string;
}

export interface GlossaryEntry {
  word: string;
  az: string;
  phonetic: string;
  partOfSpeech: 'noun' | 'verb' | 'adj' | 'adv' | 'phrase';
  category: string;
}

export interface BilingualArticle {
  id: string;
  title: string;
  titleAz: string;
  level: 'A2' | 'B1' | 'B2' | 'C1';
  category: string;
  readMinutes: number;
  summaryAz: string;
  sentences: ArticleSentence[];
  glossary: GlossaryEntry[];
}

export const BILINGUAL_ARTICLES: BilingualArticle[] = [
  {
    id: 'morning-habit-a2',
    title: 'Why Five Minutes a Day Beats Two Hours on Sunday',
    titleAz: 'Niyə Gündə 5 Dəqiqə Bazar Günü 2 Saatdan Üstündür?',
    level: 'A2',
    category: 'Gündəlik',
    readMinutes: 2,
    summaryAz: 'Kiçik, lakin ardıcıl gündəlik vərdişlərin yaddaşda necə böyük fərq yaratdığı haqqında.',
    sentences: [
      {
        en: 'Many learners try to memorize fifty new words on Sunday evening.',
        az: 'Bir çox öyrənən bazar günü axşam əlli yeni söz əzbərləməyə çalışır.',
      },
      {
        en: 'By Tuesday morning, almost half of those words vanish from memory.',
        az: 'Çərşənbə axşamı səhərə qədər həmin sözlərin demək olar ki, yarısı yaddaşdan silinir.',
      },
      {
        en: 'A consistent five-minute daily habit works far better than stressful cramming.',
        az: 'Ardıcıl beş dəqiqəlik gündəlik vərdiş stresli əzbərləmədən qat-qat yaxşı işləyir.',
      },
      {
        en: 'When you hear a word in a real sentence and speak it aloud, your brain keeps it longer.',
        az: 'Bir sözü real cümlədə eşidib ucadan dedikdə beyniniz onu daha uzun müddət saxlayır.',
      },
    ],
    glossary: [
      { word: 'memorize', az: 'əzbərləmək, yadda saxlamaq', phonetic: '/ˈmem.ə.raɪz/', partOfSpeech: 'verb', category: 'Öyrənmə' },
      { word: 'vanish', az: 'yox olmaq, silinmək', phonetic: '/ˈvæn.ɪʃ/', partOfSpeech: 'verb', category: 'Gündəlik' },
      { word: 'consistent', az: 'ardıcıl, sabit', phonetic: '/kənˈsɪs.tənt/', partOfSpeech: 'adj', category: 'Məhsuldarlıq' },
      { word: 'cramming', az: 'tələsik əzbərləmə', phonetic: '/ˈkræm.ɪŋ/', partOfSpeech: 'noun', category: 'Öyrənmə' },
      { word: 'aloud', az: 'ucadan, səsli şəkildə', phonetic: '/əˈlaʊd/', partOfSpeech: 'adv', category: 'Ünsiyyət' },
    ],
  },
  {
    id: 'remote-standup-b1',
    title: 'Running Clear Remote Stand-Up Meetings',
    titleAz: 'Uzaqdan İşləyən Komandalarda Aydın İclaslar',
    level: 'B1',
    category: 'Biznes',
    readMinutes: 3,
    summaryAz: 'Məhsuldar onlayn görüşlərdə vaxtı qorumaq və hər kəsi həmfikir saxlamaq üsulları.',
    sentences: [
      {
        en: 'Remote teams rely on short daily meetings to stay on the same page.',
        az: 'Uzaqdan işləyən komandalar həmfikir qalmaq üçün qısa gündəlik görüşlərə güvənir.',
      },
      {
        en: 'Instead of reading long status lists, each engineer highlights one key milestone and any blocker.',
        az: 'Uzun status siyahıları oxumaq əvəzinə, hər mühəndis bir əsas mərhələni və maneəni qeyd edir.',
      },
      {
        en: 'If a technical topic requires deep discussion, two people schedule a brief follow-up call afterwards.',
        az: 'Əgər texniki mövzu dərin müzakirə tələb edirsə, iki nəfər sonradan qısa əlavə zəng təyin edir.',
      },
      {
        en: 'This concise approach respects everyone’s focus time and speeds up product delivery.',
        az: 'Bu yığcam yanaşma hər kəsin fokus vaxtına hörmət edir və məhsulun çatdırılmasını sürətləndirir.',
      },
    ],
    glossary: [
      { word: 'rely', az: 'güvənmək, arxalanmaq', phonetic: '/rɪˈlaɪ/', partOfSpeech: 'verb', category: 'Biznes' },
      { word: 'highlight', az: 'vurğulamaq, önə çəkmək', phonetic: '/ˈhaɪ.laɪt/', partOfSpeech: 'verb', category: 'Ünsiyyət' },
      { word: 'blocker', az: 'işi dayandıran maneə', phonetic: '/ˈblɒk.ər/', partOfSpeech: 'noun', category: 'İT' },
      { word: 'concise', az: 'yığcam, qısa və məzmunlu', phonetic: '/kənˈsaɪs/', partOfSpeech: 'adj', category: 'Ünsiyyət' },
      { word: 'delivery', az: 'təhvil vermə, çatdırılma', phonetic: '/dɪˈlɪv.ər.i/', partOfSpeech: 'noun', category: 'Biznes' },
    ],
  },
  {
    id: 'clean-data-b2',
    title: 'Why Data Hygiene Matters Before AI',
    titleAz: 'Süni İntellektdən Əvvəl Məlumat Təmizliyi Niyə Vacibdir?',
    level: 'B2',
    category: 'Analitika',
    readMinutes: 3,
    summaryAz: 'Səhv və natamam məlumatların analitik hesabatları və ML modellərini necə yanılda biləcəyi barədə.',
    sentences: [
      {
        en: 'Organizations often rush to deploy machine learning before auditing their underlying tables.',
        az: 'Təşkilatlar tez-tez əsas cədvəlləri audit etməzdən əvvəl maşın öyrənməsini tətbiq etməyə tələsir.',
      },
      {
        en: 'However, duplicate rows, inconsistent timestamps, and hidden outliers quickly undermine predictive accuracy.',
        az: 'Lakin təkrarlanan sətirlər, uyğunsuz vaxt damğaları və gizli kənar qiymətlər proqnoz dəqiqliyini tez sarsıdır.',
      },
      {
        en: 'Experienced analysts spend substantial effort validating schema rules and tracking data lineage.',
        az: 'Təcrübəli analitiklər sxem qaydalarını yoxlamağa və məlumat mənşəyini izləməyə əhəmiyyətli səy göstərirlər.',
      },
      {
        en: 'Once a robust pipeline removes noise automatically, dashboards deliver trustworthy, actionable insights.',
        az: 'Möhkəm boru xətti küyü avtomatik təmizlədikdən sonra panellər etibarlı və tətbiq edilə bilən nəticələr verir.',
      },
    ],
    glossary: [
      { word: 'deploy', az: 'istifadəyə vermək, yerləşdirmək', phonetic: '/dɪˈplɔɪ/', partOfSpeech: 'verb', category: 'İT' },
      { word: 'underlying', az: 'təməldə duran, əsas', phonetic: '/ˌʌn.dəˈlaɪ.ɪŋ/', partOfSpeech: 'adj', category: 'Analitika' },
      { word: 'undermine', az: 'zəiflətmək, sarsıtmaq', phonetic: '/ˌʌn.dəˈmaɪn/', partOfSpeech: 'verb', category: 'Analitika' },
      { word: 'substantial', az: 'əhəmiyyətli, böyük', phonetic: '/səbˈstæn.ʃəl/', partOfSpeech: 'adj', category: 'Akademik' },
      { word: 'trustworthy', az: 'etibarlı, güvənilən', phonetic: '/ˈtrʌstˌwɜː.ði/', partOfSpeech: 'adj', category: 'Biznes' },
    ],
  },
  {
    id: 'urban-transit-c1',
    title: 'Designing Resilient Cities for Extreme Weather',
    titleAz: 'Ekstremal Hava Şəraitinə Dözümlü Şəhərlərin Dizaynı',
    level: 'C1',
    category: 'Akademik',
    readMinutes: 4,
    summaryAz: 'İqlim dəyişikliyi fonunda müasir şəhər infrastrukturunu qoruyan mühəndislik yanaşmaları.',
    sentences: [
      {
        en: 'Rapid urbanization has exacerbated heat retention across densely populated metropolitan corridors.',
        az: 'Sürətli urbanizasiya sıx məskunlaşmış böyük şəhər dəhlizlərində istilik toplanmasını daha da kəskinləşdirib.',
      },
      {
        en: 'Empirical studies corroborate that permeable pavements and urban tree canopies substantially mitigate flood risks.',
        az: 'Empirik tədqiqatlar təsdiqləyir ki, sukeçirən səkilər və şəhər ağac örtüyü daşqın risklərini xeyli azaldır.',
      },
      {
        en: 'Rather than viewing green spaces as ornamental luxuries, pragmatic planners treat them as vital infrastructure.',
        az: 'Praqmatik planlaşdırıcılar yaşıllıq sahələrinə bəzək lüksü kimi baxmaq əvəzinə, onlara həyati infrastruktur kimi yanaşırlar.',
      },
      {
        en: 'Consequently, resilient cities balance immediate fiscal constraints with long-term environmental sustainability.',
        az: 'Nəticə etibarilə, dözümlü şəhərlər cari maliyyə məhdudiyyətlərini uzunmüddətli ekoloji dayanıqlılıqla tarazlaşdırır.',
      },
    ],
    glossary: [
      { word: 'exacerbate', az: 'vəziyyəti kəskinləşdirmək, pisləşdirmək', phonetic: '/ɪɡˈzæs.ə.beɪt/', partOfSpeech: 'verb', category: 'Akademik' },
      { word: 'empirical', az: 'təcrübəyə və müşahidəyə əsaslanan', phonetic: '/ɪmˈpɪr.ɪ.kəl/', partOfSpeech: 'adj', category: 'Akademik' },
      { word: 'corroborate', az: 'sübutla təsdiqləmək', phonetic: '/kəˈrɒb.ə.reɪt/', partOfSpeech: 'verb', category: 'Akademik' },
      { word: 'mitigate', az: 'yumşaltmaq, azaltmaq', phonetic: '/ˈmɪt.ɪ.ɡeɪt/', partOfSpeech: 'verb', category: 'Akademik' },
      { word: 'pragmatic', az: 'realist, əməli, praqmatik', phonetic: '/præɡˈmæt.ɪk/', partOfSpeech: 'adj', category: 'Akademik' },
    ],
  },
  {
    id: 'travel-airport-b1',
    title: 'Navigating International Layovers Smoothly',
    titleAz: 'Beynəlxalq Tranzit Uçuşları Rahat Keçməyin Yolları',
    level: 'B1',
    category: 'Səyahət',
    readMinutes: 2,
    summaryAz: 'Hava limanında tranzit vaxtı baqaj, gömrük və qapı dəyişikliklərini stressiz idarə etmək.',
    sentences: [
      {
        en: 'When booking connecting flights, verify how much transit time you have between terminals.',
        az: 'Tranzit uçuşlar bron edərkən terminallar arasında nə qədər keçid vaxtınız olduğunu yoxlayın.',
      },
      {
        en: 'Keep your digital boarding pass downloaded offline in case airport Wi-Fi drops unexpectedly.',
        az: 'Hava limanı Wi-Fi şəbəkəsi qəfil kəsilərsə deyə rəqəmsal minik talonunuzu oflayn yüklənmiş saxlayın.',
      },
      {
        en: 'If luggage is delayed, report the issue at the airline counter before leaving the customs zone.',
        az: 'Baqaj gecikərsə, gömrük zonasını tərk etməzdən əvvəl aviaşirkət masasında bildiriş edin.',
      },
    ],
    glossary: [
      { word: 'transit', az: 'tranzit, keçid', phonetic: '/ˈtræn.zɪt/', partOfSpeech: 'noun', category: 'Səyahət' },
      { word: 'verify', az: 'yoxlamaq, təsdiqləmək', phonetic: '/ˈver.ɪ.faɪ/', partOfSpeech: 'verb', category: 'Səyahət' },
      { word: 'luggage', az: 'baqaj, yük', phonetic: '/ˈlʌɡ.ɪdʒ/', partOfSpeech: 'noun', category: 'Səyahət' },
      { word: 'customs', az: 'gömrük', phonetic: '/ˈkʌs.təmz/', partOfSpeech: 'noun', category: 'Səyahət' },
    ],
  },
];
