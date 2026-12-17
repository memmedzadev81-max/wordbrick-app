export interface ConfusablePair {
  id: string;
  wordA: string;
  meaningA: string;
  exampleA: string;
  wordB: string;
  meaningB: string;
  exampleB: string;
  tipAz: string;
  quizSentence: string;
  quizAnswer: string;
  quizTranslationAz: string;
}

export const CONFUSABLE_PAIRS: ConfusablePair[] = [
  {
    id: 'affect-effect',
    wordA: 'affect',
    meaningA: 'təsir etmək (feil)',
    exampleA: 'Sleep quality directly affects memory retention.',
    wordB: 'effect',
    meaningB: 'təsir, nəticə (isim)',
    exampleB: 'The positive effect of daily review is undeniable.',
    tipAz: '«Affect» əsasən feildir (Action → Affect). «Effect» isə isimdir (nəticə).',
    quizSentence: 'Lack of focus can negatively _____ your quiz accuracy.',
    quizAnswer: 'affect',
    quizTranslationAz: 'Diqqət çatışmazlığı test dəqiqliyinizə mənfi təsir edə bilər.',
  },
  {
    id: 'borrow-lend',
    wordA: 'borrow',
    meaningA: 'borc almaq (özünə götürmək)',
    exampleA: 'Can I borrow your notebook until Friday?',
    wordB: 'lend',
    meaningB: 'borc vermək (başqasına vermək)',
    exampleB: 'Could you lend me your charger for an hour?',
    tipAz: 'Özünə götürürsənsə «borrow (from)», başqasına verirsənsə «lend (to)» işlət.',
    quizSentence: 'Could you please _____ me your umbrella until the rain stops?',
    quizAnswer: 'lend',
    quizTranslationAz: 'Yağış dayanana qədər çətirini mənə borc verə bilərsənmi?',
  },
  {
    id: 'make-do',
    wordA: 'make',
    meaningA: 'yaratmaq, düzəltmək, qərar/səhv etmək',
    exampleA: 'We need to make a clear decision before noon.',
    wordB: 'do',
    meaningB: 'icra etmək, iş/tapşırıq görmək',
    exampleB: 'I usually do my vocabulary exercises every morning.',
    tipAz: 'Yeni nəticə/qərar yaranırsa «make» (make a mistake, make a plan); ümumi fəaliyyət və tapşırıqda «do» (do homework, do research).',
    quizSentence: 'Analysts must _____ thorough research before launching a product.',
    quizAnswer: 'do',
    quizTranslationAz: 'Analitiklər məhsulu çıxarmazdan əvvəl ətraflı araşdırma aparmalıdırlar.',
  },
  {
    id: 'say-tell',
    wordA: 'say',
    meaningA: 'demək (şəxs adı olmadan və ya «to» ilə)',
    exampleA: 'She said that the report was ready.',
    wordB: 'tell',
    meaningB: 'söyləmək, kiməsə bildirmək (birbaşa şəxs + tell)',
    exampleB: 'Please tell the team about the updated deadline.',
    tipAz: '«Tell» dərhal sonra şəxs tələb edir (tell me / tell him). «Say» birbaşa sözə fokuslanır (say hello / say that...).',
    quizSentence: 'Did the manager _____ you when the client meeting starts?',
    quizAnswer: 'tell',
    quizTranslationAz: 'Menecer sənə müştəri görüşünün nə vaxt başladığını dedi?',
  },
  {
    id: 'economic-economical',
    wordA: 'economic',
    meaningA: 'iqtisadi, iqtisadiyyata aid',
    exampleA: 'Lower inflation supports steady economic growth.',
    wordB: 'economical',
    meaningB: 'qənaətcil, az xərc tələb edən',
    exampleB: 'Hybrid cars are very economical for city commuting.',
    tipAz: '«Economic» = iqtisadiyyatla bağlı; «Economical» = pula/yanacağa qənaət edən.',
    quizSentence: 'Using cached queries is a much more _____ use of server budget.',
    quizAnswer: 'economical',
    quizTranslationAz: 'Keşlənmiş sorğulardan istifadə server büdcəsindən daha qənaətcil istifadədir.',
  },
  {
    id: 'fewer-less',
    wordA: 'fewer',
    meaningA: 'daha az (sayılan cəm isimlərlə)',
    exampleA: 'We had fewer technical errors this week.',
    wordB: 'less',
    meaningB: 'daha az (sayılmayan isimlərlə)',
    exampleB: 'Automation requires less manual effort.',
    tipAz: 'Tək-tək sayıla bilirsə (errors, words, hours) → «fewer»; sayılmırsa (time, money, water) → «less».',
    quizSentence: 'With daily practice, you will make _____ grammar mistakes.',
    quizAnswer: 'fewer',
    quizTranslationAz: 'Gündəlik məşqlə daha az qrammatika səhvi edəcəksiniz.',
  },
  {
    id: 'raise-rise',
    wordA: 'raise',
    meaningA: 'qaldırmaq, artırmaq (obyekt tələb edir)',
    exampleA: 'The startup plans to raise new capital in autumn.',
    wordB: 'rise',
    meaningB: 'qalxmaq, yüksəlmək (özü-özünə, obyektsiz)',
    exampleB: 'Active users continue to rise every month.',
    tipAz: 'Nəyisə sən qaldırırsansa → «raise»; bir şey özü yüksəlirsə → «rise».',
    quizSentence: 'Electricity prices tend to _____ during severe winters.',
    quizAnswer: 'rise',
    quizTranslationAz: 'Sərt qış aylarında elektrik qiymətləri yüksəlməyə meyllidir.',
  },
  {
    id: 'ensure-insure',
    wordA: 'ensure',
    meaningA: 'təmin etmək, zəmanət vermək',
    exampleA: 'Automated checks ensure high code reliability.',
    wordB: 'insure',
    meaningB: 'sığortalamaq (maliyyə/sığorta)',
    exampleB: 'Remember to insure your luggage before traveling.',
    tipAz: 'Bir işin baş tutmasına əmin olmaq → «ensure»; sığorta şirkəti ilə sığortalamaq → «insure».',
    quizSentence: 'Double-checking formulas helps _____ the accuracy of financial reports.',
    quizAnswer: 'ensure',
    quizTranslationAz: 'Formulları iki dəfə yoxlamaq maliyyə hesabatlarının dəqiqliyini təmin etməyə kömək edir.',
  },
  {
    id: 'advise-advice',
    wordA: 'advise',
    meaningA: 'məsləhət vermək (feil, /z/ səsi ilə)',
    exampleA: 'I strongly advise you to review difficult cards today.',
    wordB: 'advice',
    meaningB: 'məsləhət, tövsiyə (sayılmayan isim, /s/ səsi ilə)',
    exampleB: 'Thank you for your practical career advice.',
    tipAz: '«Advice» (c ilə) sayılmayan isimdir ("an advice" olmaz, "some advice" olar). «Advise» (s ilə) feildir.',
    quizSentence: 'Her mentor gave her valuable _____ before the final presentation.',
    quizAnswer: 'advice',
    quizTranslationAz: 'Mentoru yekun təqdimatdan əvvəl ona dəyərli məsləhət verdi.',
  },
  {
    id: 'lose-loose',
    wordA: 'lose',
    meaningA: 'itirmək, uduzmaq (feil)',
    exampleA: 'Never lose momentum when building a daily habit.',
    wordB: 'loose',
    meaningB: 'boş, sərbəst, bərkidilməmiş (sifət)',
    exampleB: 'Check if there is a loose cable behind the router.',
    tipAz: 'Bir Tək "o" ilə «lose» = itirmək; qoşa "oo" ilə «loose» = boş / geniş.',
    quizSentence: 'Back up your data regularly so you do not _____ your progress.',
    quizAnswer: 'lose',
    quizTranslationAz: 'İrəliləyişinizi itirməmək üçün məlumatlarınızı mütəmadi yedəkləyin.',
  },
  {
    id: 'historic-historical',
    wordA: 'historic',
    meaningA: 'tarixi əhəmiyyətli, unudulmaz',
    exampleA: 'Signing the treaty was a historic moment for peace.',
    wordB: 'historical',
    meaningB: 'tarixə aid, keçmiş dövrə məxsus',
    exampleB: 'Analysts compare current sales with historical data.',
    tipAz: 'Böyük dönüş nöqtəsi → «historic»; keçmiş tarixə aid sənəd/məlumat → «historical».',
    quizSentence: 'Our forecasting model relies on five years of _____ sales records.',
    quizAnswer: 'historical',
    quizTranslationAz: 'Proqnoz modelimiz beş illik tarixi satış qeydlərinə əsaslanır.',
  },
  {
    id: 'accept-except',
    wordA: 'accept',
    meaningA: 'qəbul etmək, razılaşmaq',
    exampleA: 'We are delighted to accept your partnership offer.',
    wordB: 'except',
    meaningB: 'istisna olmaqla, -dan/-dən başqa',
    exampleB: 'Everyone attended the meeting except the travel team.',
    tipAz: 'Təklifi qəbul etmək → «accept»; istisna bildirmək → «except».',
    quizSentence: 'The dashboard loads every regional chart _____ the archived one.',
    quizAnswer: 'except',
    quizTranslationAz: 'Panel arxivləşdirilmiş olandan başqa bütün regional qrafikləri yükləyir.',
  },
];

export interface MorphemeItem {
  id: string;
  morpheme: string;
  type: 'prefix' | 'suffix' | 'root';
  meaningAz: string;
  originHint: string;
  examples: Array<{
    base: string;
    derived: string;
    meaningAz: string;
    sentence: string;
  }>;
}

export const MORPHEME_LAB_ITEMS: MorphemeItem[] = [
  {
    id: 'pre-un',
    morpheme: 'un-',
    type: 'prefix',
    meaningAz: 'əks məna, inkar ("deyil / -sız")',
    originHint: 'Sifət və feillərin əvvəlinə artırılaraq əks məna yaradır.',
    examples: [
      { base: 'reliable', derived: 'unreliable', meaningAz: 'etibarsız', sentence: 'Unreliable data leads to poor business decisions.' },
      { base: 'predictable', derived: 'unpredictable', meaningAz: 'proqnozlaşdırılmaz', sentence: 'Market conditions became unpredictable last winter.' },
      { base: 'necessary', derived: 'unnecessary', meaningAz: 'lazımsız, gərəksiz', sentence: 'Remove unnecessary steps from the signup form.' },
    ],
  },
  {
    id: 'pre-re',
    morpheme: 're-',
    type: 'prefix',
    meaningAz: 'yenidən, təkrar, geri',
    originHint: 'Hərəkətin təkrarlandığını və ya bərpa edildiyini bildirir.',
    examples: [
      { base: 'build', derived: 'rebuild', meaningAz: 'yenidən qurmaq', sentence: 'We decided to rebuild the analytics cache overnight.' },
      { base: 'evaluate', derived: 'reevaluate', meaningAz: 'yenidən qiymətləndirmək', sentence: 'Let us reevaluate our quarterly budget next Monday.' },
      { base: 'structure', derived: 'restructure', meaningAz: 'yenidən strukturlaşdırmaq', sentence: 'The team restructured the database for faster reads.' },
    ],
  },
  {
    id: 'pre-mis',
    morpheme: 'mis-',
    type: 'prefix',
    meaningAz: 'yanlış, səhv şəkildə',
    originHint: 'Bir işin düzgün olmayan tərzdə icrasını göstərir.',
    examples: [
      { base: 'understand', derived: 'misunderstand', meaningAz: 'yanlış başa düşmək', sentence: 'Clear diagrams ensure clients never misunderstand metrics.' },
      { base: 'lead', derived: 'mislead', meaningAz: 'yanlış yönləndirmək', sentence: 'Broken Y-axis scales can easily mislead readers.' },
      { base: 'calculate', derived: 'miscalculate', meaningAz: 'səhv hesablamaq', sentence: 'Do not miscalculate shipping costs in the proposal.' },
    ],
  },
  {
    id: 'pre-dis',
    morpheme: 'dis-',
    type: 'prefix',
    meaningAz: 'əksilik, məhrumetmə, ləğv',
    originHint: 'Əks hərəkət və ya yoxluq bildirir.',
    examples: [
      { base: 'agree', derived: 'disagree', meaningAz: 'razılaşmamaq', sentence: 'Engineers can politely disagree while staying respectful.' },
      { base: 'connect', derived: 'disconnect', meaningAz: 'ayırmaq, əlaqəni kəsmək', sentence: 'Remember to disconnect test accounts after QA.' },
      { base: 'advantage', derived: 'disadvantage', meaningAz: 'mənfi cəhət, çatışmazlıq', sentence: 'High latency is a major disadvantage in live audio.' },
    ],
  },
  {
    id: 'pre-over',
    morpheme: 'over-',
    type: 'prefix',
    meaningAz: 'həddindən artıq, üstündən',
    originHint: 'Normal səviyyədən çox olmağı bildirir.',
    examples: [
      { base: 'estimate', derived: 'overestimate', meaningAz: 'həddindən artıq yüksək qiymətləndirmək', sentence: 'Startups often overestimate first-month user growth.' },
      { base: 'load', derived: 'overload', meaningAz: 'həddindən artıq yükləmək', sentence: 'Rate limits stop bots from overloading the server.' },
      { base: 'look', derived: 'overlook', meaningAz: 'gözdən qaçırmaq', sentence: 'Never overlook small punctuation errors in emails.' },
    ],
  },
  {
    id: 'pre-pre',
    morpheme: 'pre-',
    type: 'prefix',
    meaningAz: 'əvvəlcədən, qabaqcadan',
    originHint: 'Zaman və ya sıra etibarilə əvvəldə olanı göstərir.',
    examples: [
      { base: 'view', derived: 'preview', meaningAz: 'önizləmə etmək', sentence: 'Preview the A4 worksheet layout before printing.' },
      { base: 'dict', derived: 'predict', meaningAz: 'qabaqcadan demək, proqnozlaşdırmaq', sentence: 'Models predict demand using historical records.' },
      { base: 'caution', derived: 'precaution', meaningAz: 'ehtiyat tədbiri', sentence: 'Exporting backups is a smart precaution.' },
    ],
  },
  {
    id: 'suf-able',
    morpheme: '-able / -ible',
    type: 'suffix',
    meaningAz: 'edilə bilən, mümkün, layiq (sifət düzəldir)',
    originHint: 'Feildən "mümkünlük" bildirən sifət yaradır.',
    examples: [
      { base: 'scale', derived: 'scalable', meaningAz: 'miqyaslana bilən', sentence: 'Cloud functions offer scalable compute capacity.' },
      { base: 'measure', derived: 'measurable', meaningAz: 'ölçülə bilən', sentence: 'Set measurable weekly goals for your vocabulary.' },
      { base: 'access', derived: 'accessible', meaningAz: 'əlçatan, başa düşülən', sentence: 'High contrast makes interfaces accessible to everyone.' },
    ],
  },
  {
    id: 'suf-less',
    morpheme: '-less',
    type: 'suffix',
    meaningAz: '-sız, -siz (yoxluq bildirən sifət)',
    originHint: 'İsimlərin sonuna artırılaraq yoxluq məzmunu verir.',
    examples: [
      { base: 'effort', derived: 'effortless', meaningAz: 'çətinliksiz, zəhmətsiz', sentence: 'Good design makes complex tools feel effortless.' },
      { base: 'seam', derived: 'seamless', meaningAz: 'qüsursuz, kəsintisiz', sentence: 'Users expect seamless sync across mobile and desktop.' },
      { base: 'value', derived: 'valueless', meaningAz: 'dəyərsiz', sentence: 'Unverified rumors are valueless in serious analysis.' },
    ],
  },
  {
    id: 'suf-tion',
    morpheme: '-tion / -ation',
    type: 'suffix',
    meaningAz: 'proses, nəticə və ya hal (isim düzəldir)',
    originHint: 'Feilləri mücərrəd isimlərə çevirir.',
    examples: [
      { base: 'automate', derived: 'automation', meaningAz: 'avtomatlaşdırma', sentence: 'Automation eliminated hours of manual copying.' },
      { base: 'collaborate', derived: 'collaboration', meaningAz: 'əməkdaşlıq', sentence: 'Cross-team collaboration accelerated the launch.' },
      { base: 'verify', derived: 'verification', meaningAz: 'yoxlama, təsdiqləmə', sentence: 'Two-step verification keeps accounts secure.' },
    ],
  },
  {
    id: 'root-spect',
    morpheme: 'spect',
    type: 'root',
    meaningAz: 'baxmaq, müşahidə etmək (Latın kökü)',
    originHint: 'Bu kökdən gələn sözlər görmək, baxış və yoxlama ilə bağlıdır.',
    examples: [
      { base: 'in + spect', derived: 'inspect', meaningAz: 'yoxlamaq, diqqətlə baxmaq', sentence: 'Inspect the query plan before deploying changes.' },
      { base: 'per + spective', derived: 'perspective', meaningAz: 'baxış bucağı', sentence: 'Feedback offers a fresh outside perspective.' },
      { base: 'pro + spect', derived: 'prospect', meaningAz: 'perspektiv, gələcək gözlənti', sentence: 'Global tech offers strong growth prospects.' },
    ],
  },
  {
    id: 'root-struct',
    morpheme: 'struct',
    type: 'root',
    meaningAz: 'qurmaq, inşa etmək (Latın kökü)',
    originHint: 'Quruluş, təlimat və dağıntı sözlərinin hamısı bu kökdən gəlir.',
    examples: [
      { base: 'con + struct', derived: 'construct', meaningAz: 'qurmaq, inşa etmək', sentence: 'Construct clear examples using three bricks.' },
      { base: 'infra + struct', derived: 'infrastructure', meaningAz: 'infrastruktur, təməl sistem', sentence: 'Reliable infrastructure prevents sudden downtime.' },
      { base: 'in + struct', derived: 'instruct', meaningAz: 'təlimat vermək, öyrətmək', sentence: 'Clear prompts instruct AI models accurately.' },
    ],
  },
  {
    id: 'root-port',
    morpheme: 'port',
    type: 'root',
    meaningAz: 'daşımaq, aparmaq (Latın kökü)',
    originHint: 'İxrac, idxal, hesabat və daşınma sözlərinin ortaq köküdür.',
    examples: [
      { base: 'ex + port', derived: 'export', meaningAz: 'ixrac etmək, xaricə çıxarmaq', sentence: 'Export your entire vocabulary deck to Anki anytime.' },
      { base: 'im + port', derived: 'import', meaningAz: 'idxal etmək, daxilə gətirmək', sentence: 'Import article text to extract unfamiliar words.' },
      { base: 'port + able', derived: 'portable', meaningAz: 'daşınan, yüngül', sentence: 'A portable notebook lets you study anywhere.' },
    ],
  },
];

export interface MorphemeQuizQuestion {
  id: string;
  promptAz: string;
  baseWord: string;
  options: string[];
  correctAnswer: string;
  explanationAz: string;
}

export const MORPHEME_QUIZ: MorphemeQuizQuestion[] = [
  {
    id: 'mq1',
    promptAz: '«Etibarsız» (reliable sözündən əks məna) mənasını verən sözü seçin:',
    baseWord: 'reliable',
    options: ['unreliable', 'prereliable', 'rereliable', 'relyless'],
    correctAnswer: 'unreliable',
    explanationAz: '«un-» önşəkilçisi sifətlərin əvvəlində inkar/əks məna yaradır.',
  },
  {
    id: 'mq2',
    promptAz: '«Səhv hesablamaq» mənasını verən sözü qurun:',
    baseWord: 'calculate',
    options: ['miscalculate', 'recalculate', 'precalculate', 'uncalculate'],
    correctAnswer: 'miscalculate',
    explanationAz: '«mis-» önşəkilçisi bir işin səhv və ya yanlış yerinə yetirildiyini bildirir.',
  },
  {
    id: 'mq3',
    promptAz: '«Ölçülə bilən» (measure feilindən sifət) sözünü tapın:',
    baseWord: 'measure',
    options: ['measurable', 'measureless', 'premeasure', 'unmeasure'],
    correctAnswer: 'measurable',
    explanationAz: '«-able» şəkilçisi feildən "edilə bilən / mümkün" mənalı sifət yaradır.',
  },
  {
    id: 'mq4',
    promptAz: '«Baxmaq / diqqətlə yoxlamaq» (spect kökündən) sözünü seçin:',
    baseWord: 'spect',
    options: ['inspect', 'construct', 'export', 'prevent'],
    correctAnswer: 'inspect',
    explanationAz: '«spect» kökü "baxmaq" deməkdir (in + spect = içinə baxmaq, yoxlamaq).',
  },
  {
    id: 'mq5',
    promptAz: '«Zəhmətsiz, çətinliksiz» (effort sözündən) sifətini seçin:',
    baseWord: 'effort',
    options: ['effortless', 'effortable', 'diseffort', 'reeffort'],
    correctAnswer: 'effortless',
    explanationAz: '«-less» şəkilçisi "-sız / -siz" (yoxluq) mənasını verir.',
  },
  {
    id: 'mq6',
    promptAz: '«Yenidən qurmaq» mənasını verən söz hansıdır?',
    baseWord: 'build',
    options: ['rebuild', 'misbuild', 'disbuild', 'buildless'],
    correctAnswer: 'rebuild',
    explanationAz: '«re-» önşəkilçisi "yenidən / təkrar" mənasını verir.',
  },
];
