export interface WritingPromptTask {
  id: string;
  category: 'Biznes E-poçt' | 'IELTS Task 2' | 'Analitika Hesabatı';
  level: 'B1' | 'B2' | 'C1';
  titleAz: string;
  scenarioAz: string;
  minWords: number;
  targetWords: string[];
  checklistAz: string[];
  sampleStarter: string;
}

export const WRITING_PROMPTS: WritingPromptTask[] = [
  {
    id: 'client-delay-email',
    category: 'Biznes E-poçt',
    level: 'B1',
    titleAz: 'Müştəriyə Layihə Gecikməsi E-poçtu',
    scenarioAz:
      'Texniki yoxlama zamanı gözlənilməz bir xəta tapıldığı üçün təqdimatı 2 gün təxirə salmalısınız. Müştəriyə nəzakətli, şəffaf və həll yönümlü qısa e-poçt yazın.',
    minWords: 45,
    targetWords: ['transparent', 'postpone', 'ensure', 'mitigate'],
    checklistAz: [
      'Nəzakətli salamlaşma və gecikmə səbəbini aydın izah etmək',
      'Problemi həll etmək üçün atılan addımı qeyd etmək',
      'Yeni konkret təhvil tarixi vermək',
    ],
    sampleStarter:
      'Dear Sarah, I am writing to share a transparent update regarding Friday’s release. During final testing, we discovered a subtle issue that we want to mitigate before launch...',
  },
  {
    id: 'analytics-summary',
    category: 'Analitika Hesabatı',
    level: 'B2',
    titleAz: 'Rəhbərlik üçün Aylıq KPI Xülasəsi',
    scenarioAz:
      'Keçən ay müştəri saxlama dərəcəsi (retention) 12% artıb, lakin ödəniş səhifəsində gecikmə (latency) müşahidə olunub. Nəticəni rəhbərliyə 3-5 cümləlik hesabat kimi yazın.',
    minWords: 50,
    targetWords: ['retention', 'latency', 'bottleneck', 'consequently'],
    checklistAz: [
      'Müsbət göstəricini rəqəmlə vurğulamaq',
      'Əsas dar boğazı (bottleneck) göstərmək',
      'Növbəti optimallaşdırma addımını tövsiyə etmək',
    ],
    sampleStarter:
      'Last month, customer retention increased by 12% following our onboarding revamp. However, our telemetry flagged noticeable checkout latency during evening peaks...',
  },
  {
    id: 'ielts-remote-work',
    category: 'IELTS Task 2',
    level: 'C1',
    titleAz: 'IELTS Esse: Uzaqdan İşləmənin Üstünlük və Çatışmazlıqları',
    scenarioAz:
      'Müasir şirkətlərin uzaqdan iş modelinə keçməsinin məhsuldarlığa və komanda ruhuna təsirini müzakirə edən 1 akademik abzas yazın.',
    minWords: 65,
    targetWords: ['flexible', 'collaborate', 'sustainable', 'nevertheless'],
    checklistAz: [
      'Aydın əsas fikir cümləsi (Topic Sentence) ilə başlamaq',
      'Əks tərəfi «However» və ya «Nevertheless» ilə tarazlaşdırmaq',
      'Konkret nümunə və ya səbəb-nəticə göstərmək',
    ],
    sampleStarter:
      'Remote work provides employees with flexible schedules that often reduce daily commuting stress. Nevertheless, organizations must adopt structured tools to collaborate seamlessly...',
  },
  {
    id: 'interview-followup',
    category: 'Biznes E-poçt',
    level: 'B1',
    titleAz: 'İş Müsahibəsindən Sonra Təşəkkür Məktubu',
    scenarioAz:
      'Data Analitiki və ya Proqram Mühəndisi müsahibəsindən sonra menecerə vaxt ayırdığı üçün təşəkkür edən və güclü tərəfinizi xatırladan qısa məktub yazın.',
    minWords: 45,
    targetWords: ['appreciate', 'insight', 'contribute', 'confident'],
    checklistAz: [
      'Müsahibə üçün təşəkkür etmək',
      'Danışılan konkret bir layihəyə toxunmaq',
      'Komandaya verə biləcəyiniz töhfəni vurğulamaq',
    ],
    sampleStarter:
      'Dear Alex, Thank you for taking the time to discuss the Senior Analyst role today. I truly appreciate the team’s insights into your upcoming data architecture...',
  },
  {
    id: 'ielts-ai-education',
    category: 'IELTS Task 2',
    level: 'C1',
    titleAz: 'IELTS Esse: Təhsildə Süni İntellekt',
    scenarioAz:
      'Süni intellektin xarici dil öyrənməsini fərdiləşdirməsi və eyni zamanda tənqidi düşüncəyə təsiri barədə akademik abzas yazın.',
    minWords: 65,
    targetWords: ['ubiquitous', 'empirical', 'facilitate', 'furthermore'],
    checklistAz: [
      'Akademik və obyektiv tondan istifadə etmək',
      'Azı 2 bağlayıcı söz (Furthermore, Consequently) işlətmək',
      'Güclü yekun cümləsi ilə bitirmək',
    ],
    sampleStarter:
      'Digital tutoring assistants have become ubiquitous across modern language platforms because they facilitate personalized feedback. Furthermore, empirical evidence suggests...',
  },
];
