import React, { useMemo, useState, useCallback } from 'react';
import {
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Flame,
  Clock,
  RotateCw,
  Volume2,
  ArrowRight,
  Filter,
  Compass,
} from 'lucide-react';
import { WordItem, LearningMode } from '../types';
import { UserStats } from '../utils/gamification';
import { getTodayDateString } from '../utils/leitner';
import { read7DayHistory } from '../utils/studyGoals';
import { getWordTags } from '../utils/tags';
import { speakText } from '../utils/audio';

interface StudyInsightsCardProps {
  words: WordItem[];
  allWords: WordItem[];
  streakDays: number;
  userStats: UserStats;
  isTagFiltered?: boolean;
  selectedTags?: string[];
  onFilterByTag?: (tag: string) => void;
  onSelectModeWithWord: (mode: LearningMode, word: WordItem) => void;
  onSelectMode: (mode: LearningMode) => void;
}

type PaceStage = 'kickoff' | 'warming_up' | 'strong_momentum' | 'goal_achieved' | 'overdrive';
type AnalysisScope = 'topics' | 'pos';

interface PaceInsight {
  stage: PaceStage;
  statusLabel: string;
  headline: string;
  motivation: string;
  tips: Array<{
    title: string;
    detail: string;
    recommendedMode: LearningMode;
    ctaLabel: string;
  }>;
  paceRatioPercent: number;
  vsAverageDelta: number;
}

interface WeakTopicSummary {
  key: string;
  label: string;
  isFilterableTag: boolean;
  wordCount: number;
  totalWrong: number;
  totalCorrect: number;
  totalAttempts: number;
  errorRate: number; // 0..100
  lowBoxCount: number; // Box 1-2
  weaknessScore: number;
  topErrorWords: WordItem[];
  remediationTitle: string;
  remediationAdvice: string;
  recommendedMode: LearningMode;
  recommendedModeLabel: string;
}

const POS_LABELS_AZ: Record<string, string> = {
  verb: 'Fellər (Hərəkət və proses)',
  noun: 'İsimlər (Termin və anlayışlar)',
  adj: 'Sifətlər (Təsvir və keyfiyyət)',
  adv: 'Zərflər (Dərəcə və tərz)',
  phrase: 'İfadələr (Birləşmələr)',
  idiom: 'İdiomlar (Məcazi ifadələr)',
};

function buildTopicRemediation(
  label: string,
  scope: AnalysisScope,
  errorRate: number,
  topWord?: WordItem
): {
  remediationTitle: string;
  remediationAdvice: string;
  recommendedMode: LearningMode;
  recommendedModeLabel: string;
} {
  const sampleWordText = topWord ? `"${topWord.word}"` : 'bu mövzudakı sözlər';
  const normalized = label.toLocaleLowerCase('az-AZ');

  if (scope === 'pos') {
    if (normalized.includes('fel')) {
      return {
        remediationTitle: 'Felləri zaman və idarəetmə ilə bərkidin',
        remediationAdvice: `Fellərdə səhvlər (${errorRate}% səhv payı) əksər hallarda sözü tək əzbərləməkdən yaranır. ${sampleWordText} sözünü sadə keçmiş və indiki zamanda 3 addımlı Kərpic Cümlə daxilində işlədin.`,
        recommendedMode: 'bricks',
        recommendedModeLabel: 'Kərpic Cümlə ilə düzəliş',
      };
    }
    if (normalized.includes('ifadə') || normalized.includes('idiom')) {
      return {
        remediationTitle: 'Birləşmələri bütöv situasiya kimi səsləndirin',
        remediationAdvice: `İfadə və idiomları sözbəsöz tərcümə etmək qarışıqlıq yaradır. ${sampleWordText} ifadəsini Cümlə & Kontekst rejimində bütöv qəlib kimi oxuyub ucadan təkrarlayın.`,
        recommendedMode: 'sentences',
        recommendedModeLabel: 'Kontekst rejimində düzəliş',
      };
    }
    if (normalized.includes('sifət') || normalized.includes('zərf')) {
      return {
        remediationTitle: 'Antonim cütlükləri ilə fərqi aydınlaşdırın',
        remediationAdvice: `Yaxın mənalı sifət və zərflər bir-biri ilə qarışır. ${sampleWordText} sözünü əks mənalı qarşılığı ilə müqayisə edərək Sınaq rejimində yoxlayın.`,
        recommendedMode: 'quiz',
        recommendedModeLabel: 'Sınaq ilə dəqiqləşdir',
      };
    }
    return {
      remediationTitle: 'Aktiv xatırlama və səsli təkrarla möhkəmləndirin',
      remediationAdvice: `${label} qrupunda səhv nisbəti ${errorRate}%-dir. Tərcüməyə baxmazdan əvvəl ${sampleWordText} üçün öz cümlənizi qurun və dərhal yoxlayın.`,
      recommendedMode: 'cards',
      recommendedModeLabel: 'Kartlarla hədəfli təkrar',
    };
  }

  if (normalized.includes('biznes') || normalized.includes('analitika')) {
    return {
      remediationTitle: 'Abstrakt işgüzar terminləri real iş cümləsinə çevirin',
      remediationAdvice: `"${label}" mövzusunda ${errorRate}% səhv nisbəti var. Abstrakt terminlər təkbaşına tez unudulur — ${sampleWordText} sözünü gündəlik hesabat və ya iclas cümləsində Kərpic üsulu ilə qurun.`,
      recommendedMode: 'bricks',
      recommendedModeLabel: 'Kərpic Cümlə ilə bərkit',
    };
  }

  if (normalized.includes('akademik')) {
    return {
      remediationTitle: 'Akademik sözləri kollokasiya (söz birləşməsi) ilə öyrənin',
      remediationAdvice: `Akademik leksikada (${errorRate}% səhv) sinonimlər bir-birinə çox yaxındır. ${sampleWordText} sözünü tək yox, Cümlə & Kontekst rejimində yanındakı sabit fellərlə birlikdə təkrarlayın.`,
      recommendedMode: 'sentences',
      recommendedModeLabel: 'Kontekst nümunələrinə keç',
    };
  }

  if (normalized.includes('i̇t') || normalized === 'it') {
    return {
      remediationTitle: 'Texniki terminləri tələffüz və sınaqla fiksasiya edin',
      remediationAdvice: `Texniki sözlərdə yazılış və tələffüz fərqi çaşqınlıq yaradır. ${sampleWordText} daxil olmaqla səhv edilən sözləri qısa Sınaq (Quiz) dövrəsindən keçirin.`,
      recommendedMode: 'quiz',
      recommendedModeLabel: 'Qısa Sınaq ilə düzəliş',
    };
  }

  if (normalized.includes('ünsiyyət') || normalized.includes('gündəlik')) {
    return {
      remediationTitle: 'Danışıq reflekslərini Kölgələmə ilə avtomatlaşdırın',
      remediationAdvice: `"${label}" mövzusundakı səhvləri (${errorRate}%) aradan qaldırmaq üçün göz yaddaşı kifayət deyil — ${sampleWordText} sözünü Kölgələmə rejimində səsli ritmlə 3 dəfə təkrarlayın.`,
      recommendedMode: 'shadowing',
      recommendedModeLabel: 'Kölgələmə ilə məşq et',
    };
  }

  return {
    remediationTitle: `"${label}" mövzusunda səhv zəncirini qırın`,
    remediationAdvice: `Bu mövzuda cəhdlərin ${errorRate}%-i səhvlə nəticələnib. Ən çox çətinlik yaradan ${sampleWordText} sözündən başlayaraq 3 dəqiqəlik fokuslanmış Kart təkrarı edin.`,
    recommendedMode: 'cards',
    recommendedModeLabel: 'Fokuslanmış təkrara başla',
  };
}

export const StudyInsightsCard: React.FC<StudyInsightsCardProps> = React.memo(({
  words,
  allWords,
  streakDays,
  userStats,
  isTagFiltered = false,
  selectedTags = [],
  onFilterByTag,
  onSelectModeWithWord,
  onSelectMode,
}) => {
  const todayStr = useMemo(() => getTodayDateString(), []);
  const [scope, setScope] = useState<AnalysisScope>('topics');
  const [tipIndex, setTipIndex] = useState<number>(0);
  const [selectedWeakKey, setSelectedWeakKey] = useState<string | null>(null);

  const completedToday = userStats.dailyCompletedToday || 0;
  const goalTarget = Math.max(5, userStats.dailyGoalTarget || 20);
  const xpToday = userStats.dailyXpEarnedToday || 0;

  const history7d = useMemo(
    () => read7DayHistory(allWords, completedToday, todayStr),
    [allWords, completedToday, todayStr]
  );

  const dueCount = useMemo(
    () => words.filter((w) => w.next_review <= todayStr).length,
    [words, todayStr]
  );

  // 1. Dynamic Study Pace & Motivational Insight Engine
  const paceInsight: PaceInsight = useMemo(() => {
    const ratio = Math.round((completedToday / goalTarget) * 100);
    const remaining = Math.max(0, goalTarget - completedToday);
    const vsAverageDelta = completedToday - history7d.avgDailyCompleted7d;

    if (completedToday === 0) {
      const streakNote =
        streakDays > 0
          ? `${streakDays} günlük ardıcıl zəncirinizi qorumaq üçün bu gün cəmi 3 sürətli kartla başlamaq kifayətdir.`
          : 'Bu gün ilk öyrənmə zəncirinizi başlatmaq üçün əla vaxtdır — kiçik addım ən güclü başlanğıcdır.';

      return {
        stage: 'kickoff',
        statusLabel: 'Başlanğıc gözləyir',
        headline: 'İlk 2 dəqiqəlik mikro-sessiya beynin öyrənmə müqavimətini dərhal qırır',
        motivation: streakNote,
        tips: [
          {
            title: '3 sözlə sürətli isinmə edin',
            detail:
              dueCount > 0
                ? `Növbədə ${dueCount} təkrar gözləyən söz var. Əvvəlcə tanış sözləri Kartlarla xatırlamaq tempi sürətlə açır.`
                : 'Yeni sözlərə keçməzdən əvvəl 3 tanış sözü Kartlar rejimində nəzərdən keçirin.',
            recommendedMode: 'cards',
            ctaLabel: '3 Kartla İsinməyə Başla',
          },
          {
            title: 'Səsli dinləmə ilə diqqəti toplayın',
            detail:
              'Yorğun hiss edirsinizsə, yazmadan sadəcə Cümlə & Kontekst rejimində nümunələri dinləmək fokus yaradır.',
            recommendedMode: 'sentences',
            ctaLabel: 'Kontekst Nümunələrinə Bax',
          },
        ],
        paceRatioPercent: 0,
        vsAverageDelta,
      };
    }

    if (ratio < 50) {
      return {
        stage: 'warming_up',
        statusLabel: 'İsinmə tempi',
        headline: `İlk addım atıldı (${completedToday}/${goalTarget}) — ritmi saxlamaq üçün qısa bloklarla davam edin`,
        motivation: `Əla başlanğıcdır! Gündəlik hədəfin yarısına çatmaq üçün cəmi ${Math.max(1, Math.ceil(goalTarget / 2) - completedToday)} söz qalıb.`,
        tips: [
          {
            title: '2 təkrar + 1 yeni söz nisbətini qoruyun',
            detail:
              'Bu mərhələdə çoxlu yeni söz yükləmək əvəzinə, vaxtı çatmış təkrarları təmizləmək yaddaş yükünü azaldır.',
            recommendedMode: 'cards',
            ctaLabel: 'Təkrarları Davam Etdir',
          },
          {
            title: '60 saniyəlik Blitz ilə sürəti artırın',
            detail:
              'Temp aşağı düşəndə qısa vaxt limitli Blitz məşqi diqqəti dərhal aktivləşdirir.',
            recommendedMode: 'blitz',
            ctaLabel: 'Blitz Sürət Məşqi',
          },
        ],
        paceRatioPercent: ratio,
        vsAverageDelta,
      };
    }

    if (ratio < 100) {
      return {
        stage: 'strong_momentum',
        statusLabel: 'Yüksək temp',
        headline: `Yolun çoxu geridə qaldı — hədəfi bağlamağa yalnız ${remaining} söz qalıb`,
        motivation:
          vsAverageDelta >= 0
            ? `Son 7 günlük orta tempinizi (${history7d.avgDailyCompleted7d} söz/gün) artıq üstələmisiniz. Son toxunuşla günü tamamlayın!`
            : `Sabit ritmdə irəliləyirsiniz (${ratio}%). Qısa bir yekun blokla bugünkü hədəfi tam bağlaya bilərsiniz.`,
        tips: [
          {
            title: 'Passiv oxumadan aktiv sınağa keçin',
            detail: `Beyniniz artıq isinib — qalan ${remaining} sözü Sınaq (Quiz) rejimində həll etmək xatırlama gücünü 2 dəfə artırır.`,
            recommendedMode: 'quiz',
            ctaLabel: 'Sınaqla Hədəfi Tamamla',
          },
          {
            title: 'Çətin sözləri cümlə içində bərkidin',
            detail:
              'Bu gün tərəddüd etdiyiniz sözləri Kərpic Cümlə rejimində öz sözlərinizlə yazaraq Qutu 3+ səviyyəsinə hazırlayın.',
            recommendedMode: 'bricks',
            ctaLabel: 'Kərpic Cümlə Qur',
          },
        ],
        paceRatioPercent: ratio,
        vsAverageDelta,
      };
    }

    if (ratio < 150) {
      return {
        stage: 'goal_achieved',
        statusLabel: 'Hədəf tamamlandı',
        headline: `Gündəlik hədəf yerinə yetirildi (${completedToday}/${goalTarget}) — indi kəmiyyətdən keyfiyyətə keçin`,
        motivation: `Təbriklər! Bu gün ${xpToday} XP topladınız${streakDays > 0 ? ` və ${streakDays} günlük zənciri möhkəmləndirdiniz` : ''}. Artıq yeni söz əzbərləmək yerinə dərin möhkəmləndirmə daha effektivdir.`,
        tips: [
          {
            title: 'Yeni söz əlavə etməyi dayandırıb tələffüzü cilalayın',
            detail:
              'Hədəf tamamlandıqdan sonra əlavə yeni sözlər koqnitiv yorğunluq yarada bilər. Öyrəndiklərinizi Kölgələmə ilə səsləndirin.',
            recommendedMode: 'shadowing',
            ctaLabel: 'Kölgələmə ilə Cilala',
          },
          {
            title: 'Səhv etdiyiniz mövzuda 2 dəqiqəlik düzəliş edin',
            detail:
              'Sağ tərəfdəki düzəliş tövsiyəsinə uyğun yalnız ən zəif mövzunu təkrarlamaq uzunmüddətli dəqiqliyi kəskin yüksəldir.',
            recommendedMode: 'bricks',
            ctaLabel: 'Dərin Möhkəmləndirmə',
          },
        ],
        paceRatioPercent: Math.min(100, ratio),
        vsAverageDelta,
      };
    }

    return {
      stage: 'overdrive',
      statusLabel: 'Maksimum fokus',
      headline: `Gündəlik normadan ${ratio - 100}% daha yüksək nəticə — yaddaş konsolidasiyası üçün fasilə verin`,
      motivation: `Möhtəşəm intizam (${completedToday} söz, +${xpToday} XP)! Beyin yeni informasiyanı fasilə və yuxu zamanı uzunmüddətli yaddaşa köçürür.`,
      tips: [
        {
          title: 'Yüklənmədən qaçın, yalnız yüngül kontekst oxuyun',
          detail:
            'Həddindən artıq kart çevirmək sabahkı təkrar yükünü şişirdə bilər. İstəsəniz yalnız Cümlə & Kontekst nümunələrini gözdən keçirin.',
          recommendedMode: 'sentences',
          ctaLabel: 'Yüngül Kontekst Oxu',
        },
        {
          title: 'Rol Oyunu ilə sərbəst tətbiq edin',
          detail:
            'Bu gün öyrəndiyiniz sözləri dialoq daxilində sınaqdan keçirmək aktiv lüğət ehtiyatını möhkəmləndirir.',
          recommendedMode: 'roleplay',
          ctaLabel: 'Dialoqda Sına',
        },
      ],
      paceRatioPercent: 100,
      vsAverageDelta,
    };
  }, [completedToday, goalTarget, xpToday, streakDays, history7d.avgDailyCompleted7d, dueCount]);

  const activeTip = paceInsight.tips[tipIndex % paceInsight.tips.length] || paceInsight.tips[0];

  const handleNextTip = useCallback(() => {
    setTipIndex((prev) => prev + 1);
  }, []);

  // 2. Weakest Topics & Error Remediation Engine
  const datasetForErrors = words.length > 0 ? words : allWords;

  const { weakTopics, totalGlobalMistakes, fallbackConsolidationTopic } = useMemo(() => {
    const bucketMap = new Map<
      string,
      {
        key: string;
        label: string;
        isFilterableTag: boolean;
        words: WordItem[];
        totalWrong: number;
        totalCorrect: number;
        lowBoxCount: number;
      }
    >();

    let globalWrongSum = 0;

    for (let i = 0; i < datasetForErrors.length; i++) {
      const w = datasetForErrors[i];
      globalWrongSum += w.wrong || 0;

      if (scope === 'topics') {
        const tags = getWordTags(w);
        const primaryTopics = tags.length > 0 ? tags : [w.category || 'Gündəlik'];
        for (let t = 0; t < primaryTopics.length; t++) {
          const tagLabel = primaryTopics[t];
          const key = tagLabel.toLocaleLowerCase('az-AZ');
          const existing = bucketMap.get(key) || {
            key,
            label: tagLabel,
            isFilterableTag: true,
            words: [],
            totalWrong: 0,
            totalCorrect: 0,
            lowBoxCount: 0,
          };
          existing.words.push(w);
          existing.totalWrong += w.wrong || 0;
          existing.totalCorrect += w.correct || 0;
          if (w.box <= 2) existing.lowBoxCount += 1;
          bucketMap.set(key, existing);
        }
      } else {
        const posKey = w.partOfSpeech || 'other';
        const posLabel = POS_LABELS_AZ[posKey] || 'Digər söz qrupları';
        const existing = bucketMap.get(posKey) || {
          key: posKey,
          label: posLabel,
          isFilterableTag: false,
          words: [],
          totalWrong: 0,
          totalCorrect: 0,
          lowBoxCount: 0,
        };
        existing.words.push(w);
        existing.totalWrong += w.wrong || 0;
        existing.totalCorrect += w.correct || 0;
        if (w.box <= 2) existing.lowBoxCount += 1;
        bucketMap.set(posKey, existing);
      }
    }

    const summaries: WeakTopicSummary[] = [];
    bucketMap.forEach((entry) => {
      const totalAttempts = entry.totalCorrect + entry.totalWrong;
      const errorRate =
        totalAttempts > 0 ? Math.round((entry.totalWrong / totalAttempts) * 100) : 0;

      const sortedErrorWords = [...entry.words]
        .filter((w) => (w.wrong || 0) > 0)
        .sort((a, b) => {
          if (b.wrong !== a.wrong) return b.wrong - a.wrong;
          const aRate = a.wrong / Math.max(1, a.correct + a.wrong);
          const bRate = b.wrong / Math.max(1, b.correct + b.wrong);
          return bRate - aRate;
        })
        .slice(0, 3);

      const topCandidate =
        sortedErrorWords[0] ||
        [...entry.words].sort((a, b) => a.box - b.box)[0];

      const remediation = buildTopicRemediation(
        entry.label,
        scope,
        errorRate,
        topCandidate
      );

      // Composite weakness score balancing volume of mistakes and mistake rate
      const weaknessScore =
        entry.totalWrong * 1.6 + errorRate * 0.45 + entry.lowBoxCount * 0.35;

      summaries.push({
        key: entry.key,
        label: entry.label,
        isFilterableTag: entry.isFilterableTag,
        wordCount: entry.words.length,
        totalWrong: entry.totalWrong,
        totalCorrect: entry.totalCorrect,
        totalAttempts,
        errorRate,
        lowBoxCount: entry.lowBoxCount,
        weaknessScore,
        topErrorWords: sortedErrorWords,
        ...remediation,
      });
    });

    const withMistakes = summaries
      .filter((s) => s.totalWrong > 0)
      .sort((a, b) => b.weaknessScore - a.weaknessScore);

    const fallback =
      summaries.sort((a, b) => {
        if (b.lowBoxCount !== a.lowBoxCount) return b.lowBoxCount - a.lowBoxCount;
        return b.wordCount - a.wordCount;
      })[0] || null;

    return {
      weakTopics: withMistakes,
      totalGlobalMistakes: globalWrongSum,
      fallbackConsolidationTopic: fallback,
    };
  }, [datasetForErrors, scope]);

  const activeWeakTopic: WeakTopicSummary | null = useMemo(() => {
    if (weakTopics.length === 0) return null;
    if (selectedWeakKey) {
      const found = weakTopics.find((t) => t.key === selectedWeakKey);
      if (found) return found;
    }
    return weakTopics[0];
  }, [weakTopics, selectedWeakKey]);

  const fallbackPreviewWords = useMemo(() => {
    if (!fallbackConsolidationTopic) return [];
    return [...datasetForErrors]
      .filter((w) => {
        if (scope === 'topics') {
          return getWordTags(w).some(
            (t) => t.toLocaleLowerCase('az-AZ') === fallbackConsolidationTopic.key
          );
        }
        return (w.partOfSpeech || 'other') === fallbackConsolidationTopic.key;
      })
      .sort((a, b) => a.box - b.box)
      .slice(0, 3);
  }, [datasetForErrors, fallbackConsolidationTopic, scope]);

  const handleStartRemediation = useCallback(() => {
    if (activeWeakTopic) {
      const targetWord = activeWeakTopic.topErrorWords[0];
      if (targetWord) {
        onSelectModeWithWord(activeWeakTopic.recommendedMode, targetWord);
      } else {
        onSelectMode(activeWeakTopic.recommendedMode);
      }
      return;
    }
    if (fallbackPreviewWords[0]) {
      onSelectModeWithWord('bricks', fallbackPreviewWords[0]);
    } else {
      onSelectMode('cards');
    }
  }, [activeWeakTopic, fallbackPreviewWords, onSelectMode, onSelectModeWithWord]);

  const renderPaceIcon = () => {
    switch (paceInsight.stage) {
      case 'kickoff':
        return <Clock className="w-4 h-4 text-amber-400 shrink-0" />;
      case 'warming_up':
        return <Flame className="w-4 h-4 text-amber-400 shrink-0" />;
      case 'strong_momentum':
        return <TrendingUp className="w-4 h-4 text-sky-400 shrink-0" />;
      case 'goal_achieved':
      case 'overdrive':
        return <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />;
    }
  };

  const paceTextColor =
    paceInsight.stage === 'goal_achieved' || paceInsight.stage === 'overdrive'
      ? 'text-emerald-400'
      : paceInsight.stage === 'strong_momentum'
      ? 'text-sky-400'
      : 'text-amber-400';

  const isTopicCurrentlyFiltered =
    activeWeakTopic &&
    activeWeakTopic.isFilterableTag &&
    selectedTags.length === 1 &&
    selectedTags[0].toLocaleLowerCase('az-AZ') === activeWeakTopic.key;

  return (
    <section
      aria-label="Study Insights — Dinamik Öyrənmə Təhlili və Düzəliş Tövsiyəsi"
      className="bg-slate-900/90 rounded-2xl p-6 border border-slate-800 space-y-6"
    >
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-800">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Compass className="w-5 h-5 text-sky-400 shrink-0" />
            <h3 className="text-base sm:text-lg font-bold text-white tracking-tight">
              Study Insights — Günlük Temp və Səhv Düzəlişi
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span>Bugünkü tempə uyğun dinamik bələdçi</span>
            <span aria-hidden="true">·</span>
            <span>
              {isTagFiltered
                ? `Aktiv filtr: ${selectedTags.join(', ')} (${words.length} söz)`
                : `Bütün baza üzrə təhlil (${allWords.length} söz)`}
            </span>
          </div>
        </div>

        {/* Interactive Scope Switcher for Mistake Analysis */}
        <div
          role="tablist"
          aria-label="Səhv təhlili qruplaşdırması"
          className="flex items-center gap-1 p-1 bg-slate-950 rounded-lg border border-slate-800 self-start sm:self-auto shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={scope === 'topics'}
            onClick={() => {
              setScope('topics');
              setSelectedWeakKey(null);
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              scope === 'topics'
                ? 'bg-slate-800 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Mövzular üzrə
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={scope === 'pos'}
            onClick={() => {
              setScope('pos');
              setSelectedWeakKey(null);
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              scope === 'pos'
                ? 'bg-slate-800 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Nitq hissələri üzrə
          </button>
        </div>
      </div>

      {/* Balanced 2-Column Split: Left = Today's Pace & Motivation | Right = Error Topic Remediation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
        {/* LEFT COLUMN: Dynamic Pace & Motivation */}
        <div className="lg:col-span-5 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            {/* Status Line (Icon + Explicit Text, Zero Pills) */}
            <div className="flex items-center justify-between gap-3">
              <div className={`flex items-center gap-2 text-xs font-semibold ${paceTextColor}`}>
                {renderPaceIcon()}
                <span>{paceInsight.statusLabel}</span>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-slate-300">
                  {completedToday} / {goalTarget} söz ({paceInsight.paceRatioPercent}%)
                </span>
              </div>

              <button
                type="button"
                onClick={handleNextTip}
                title="Digər məsləhətə bax"
                className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>Növbəti məsləhət</span>
              </button>
            </div>

            {/* Dynamic Headline & Motivational Copy */}
            <div className="space-y-2">
              <h4 className="text-sm sm:text-base font-semibold text-white leading-snug max-w-xl">
                {paceInsight.headline}
              </h4>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {paceInsight.motivation}
              </p>
            </div>

            {/* Progress Hairline Bar */}
            <div className="space-y-1.5">
              <div className="w-full h-2 bg-slate-950 rounded-full overflow-hidden border border-slate-800">
                <div
                  className={`h-full rounded-full transition-opacity duration-200 ${
                    paceInsight.stage === 'goal_achieved' || paceInsight.stage === 'overdrive'
                      ? 'bg-emerald-500'
                      : paceInsight.stage === 'strong_momentum'
                      ? 'bg-sky-500'
                      : 'bg-amber-500'
                  }`}
                  style={{ width: `${Math.min(100, Math.max(completedToday > 0 ? 6 : 0, paceInsight.paceRatioPercent))}%` }}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 font-mono tabular-nums">
                <span>
                  7g orta: {history7d.avgDailyCompleted7d} söz/gün (
                  {paceInsight.vsAverageDelta >= 0
                    ? `+${paceInsight.vsAverageDelta}`
                    : paceInsight.vsAverageDelta}
                  )
                </span>
                <span>Bu gün: +{xpToday} XP · Zəncir: {streakDays} gün</span>
              </div>
            </div>

            {/* Actionable Tactical Tip Section (Separated by hairline divider, not nested box) */}
            <div className="pt-4 border-t border-slate-800 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="font-medium text-sky-400">Taktiki tövsiyə</span>
                <span className="font-mono tabular-nums">
                  {(tipIndex % paceInsight.tips.length) + 1}/{paceInsight.tips.length}
                </span>
              </div>
              <p className="text-sm font-semibold text-slate-100">{activeTip.title}</p>
              <p className="text-xs text-slate-400 leading-relaxed">{activeTip.detail}</p>
            </div>
          </div>

          {/* Primary Pace Action */}
          <div className="pt-2">
            <button
              type="button"
              onClick={() => onSelectMode(activeTip.recommendedMode)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold border border-slate-700 transition-colors whitespace-nowrap shrink-0"
            >
              <span>{activeTip.ctaLabel}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* RIGHT COLUMN: Most-Mistaken Topic & Concise 'Düzəliş' Recommendation */}
        <div className="lg:col-span-7 lg:pl-8 lg:border-l lg:border-slate-800 pt-6 lg:pt-0 border-t lg:border-t-0 border-slate-800 flex flex-col justify-between space-y-5">
          {activeWeakTopic ? (
            <>
              <div className="space-y-4">
                {/* Header + Topic Switcher if multiple topics have mistakes */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-rose-400">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Ən çox səhv edilən sahə: {activeWeakTopic.label}</span>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-slate-400 font-mono tabular-nums">
                    <span>Cəmi səhv: {activeWeakTopic.totalWrong}</span>
                    <span aria-hidden="true">·</span>
                    <span>Səhv payı: {activeWeakTopic.errorRate}%</span>
                    <span aria-hidden="true">·</span>
                    <span>Qutu 1–2: {activeWeakTopic.lowBoxCount} söz</span>
                  </div>
                </div>

                {/* Secondary Weak Topic Selector Tabs (when >1 weak topic exists) */}
                {weakTopics.length > 1 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {weakTopics.slice(0, 4).map((topic, idx) => {
                      const isSelected = topic.key === activeWeakTopic.key;
                      return (
                        <button
                          key={topic.key}
                          type="button"
                          onClick={() => setSelectedWeakKey(topic.key)}
                          className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 font-mono tabular-nums ${
                            isSelected
                              ? 'bg-rose-500/15 text-rose-300 border border-rose-500/40'
                              : 'bg-slate-950 text-slate-400 border border-slate-800 hover:text-slate-200'
                          }`}
                        >
                          #{idx + 1} {topic.label} ({topic.totalWrong})
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Concise 'Düzəliş' Recommendation Copy */}
                <div className="space-y-1.5">
                  <h4 className="text-sm sm:text-base font-semibold text-white leading-snug">
                    Düzəliş tövsiyəsi: {activeWeakTopic.remediationTitle}
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                    {activeWeakTopic.remediationAdvice}
                  </p>
                </div>

                {/* Compact High-Density Data Grid of Top Mistaken Words in this Topic */}
                <div className="border-t border-slate-800 pt-3">
                  <div className="flex items-center justify-between text-[11px] text-slate-400 pb-2">
                    <span>Bu mövzuda ən çox qarışdırılan sözlər</span>
                    <span className="font-mono tabular-nums">Səhv / Dəqiqlik</span>
                  </div>

                  <div className="divide-y divide-slate-800/80">
                    {activeWeakTopic.topErrorWords.map((w) => {
                      const attempts = (w.correct || 0) + (w.wrong || 0);
                      const wordAcc =
                        attempts > 0 ? Math.round(((w.correct || 0) / attempts) * 100) : 0;

                      return (
                        <div
                          key={w.id}
                          className="h-10 flex items-center justify-between gap-3 hover:bg-slate-800/40 px-2 -mx-2 rounded-md transition-colors"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <button
                              type="button"
                              onClick={() => speakText(w.word)}
                              title="Tələffüzü dinlə"
                              className="p-1 text-slate-400 hover:text-sky-400 transition-colors shrink-0"
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                            </button>
                            <span className="text-xs sm:text-sm font-semibold text-white truncate">
                              {w.word}
                            </span>
                            <span className="text-slate-600 shrink-0" aria-hidden="true">
                              —
                            </span>
                            <span className="text-xs text-slate-400 truncate">{w.az}</span>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <div className="text-xs font-mono tabular-nums text-right">
                              <span className="text-rose-400">{w.wrong} səhv</span>
                              <span className="text-slate-600 mx-1.5" aria-hidden="true">
                                ·
                              </span>
                              <span className="text-slate-400">{wordAcc}%</span>
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                onSelectModeWithWord(activeWeakTopic.recommendedMode, w)
                              }
                              className="text-xs font-medium text-sky-400 hover:text-sky-300 transition-colors whitespace-nowrap shrink-0"
                            >
                              Məşq et
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Remediation Actions */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleStartRemediation}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap shrink-0"
                >
                  <span>{activeWeakTopic.recommendedModeLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>

                {activeWeakTopic.isFilterableTag && onFilterByTag && (
                  <button
                    type="button"
                    onClick={() => onFilterByTag(activeWeakTopic.label)}
                    className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                      isTopicCurrentlyFiltered
                        ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                        : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700 hover:text-white'
                    }`}
                  >
                    <Filter className="w-3.5 h-3.5" />
                    <span>
                      {isTopicCurrentlyFiltered
                        ? `"${activeWeakTopic.label}" filtri aktivdir`
                        : `Dashboard-da "${activeWeakTopic.label}" filtrlə`}
                    </span>
                  </button>
                )}

                {totalGlobalMistakes > activeWeakTopic.totalWrong && (
                  <span className="text-xs text-slate-400 font-mono tabular-nums ml-auto">
                    Ümumi səhvlərin{' '}
                    {Math.round((activeWeakTopic.totalWrong / Math.max(1, totalGlobalMistakes)) * 100)}
                    %-i bu sahədədir
                  </span>
                )}
              </div>
            </>
          ) : (
            /* Zero-Mistake State: Clean Accuracy + Proactive Consolidation Advice */
            <>
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Səhv qeydə alınmayıb — 100% təmiz dəqiqlik</span>
                  </div>
                  {fallbackConsolidationTopic && (
                    <span className="text-xs text-slate-400 font-mono tabular-nums">
                      Önəmli fokus: {fallbackConsolidationTopic.label} (
                      {fallbackConsolidationTopic.lowBoxCount} ilkin söz)
                    </span>
                  )}
                </div>

                <div className="space-y-1.5">
                  <h4 className="text-sm sm:text-base font-semibold text-white leading-snug">
                    Qabaqlayıcı düzəliş tövsiyəsi:{' '}
                    {fallbackConsolidationTopic
                      ? `"${fallbackConsolidationTopic.label}" sözlərini Qutu 3+ səviyyəsinə qaldırın`
                      : 'İlkin qutudakı sözləri cümlə daxilində möhkəmləndirin'}
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                    Hazırda heç bir mövzuda səhv cavabınız yoxdur. Unutma əyrisinin qarşısını almaq
                    üçün ən çox Qutu 1–2 sözü olan sahəni Kərpic Cümlə rejimində aktiv işlədin.
                  </p>
                </div>

                {fallbackPreviewWords.length > 0 && (
                  <div className="border-t border-slate-800 pt-3 divide-y divide-slate-800/80">
                    {fallbackPreviewWords.map((w) => (
                      <div
                        key={w.id}
                        className="h-10 flex items-center justify-between gap-3 px-2 -mx-2 rounded-md hover:bg-slate-800/40 transition-colors"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <button
                            type="button"
                            onClick={() => speakText(w.word)}
                            title="Tələffüzü dinlə"
                            className="p-1 text-slate-400 hover:text-sky-400 transition-colors shrink-0"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                          </button>
                          <span className="text-xs sm:text-sm font-semibold text-white truncate">
                            {w.word}
                          </span>
                          <span className="text-slate-600 shrink-0" aria-hidden="true">
                            —
                          </span>
                          <span className="text-xs text-slate-400 truncate">{w.az}</span>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-xs text-slate-400 font-mono tabular-nums">
                            Qutu {w.box}
                          </span>
                          <button
                            type="button"
                            onClick={() => onSelectModeWithWord('bricks', w)}
                            className="text-xs font-medium text-sky-400 hover:text-sky-300 transition-colors whitespace-nowrap shrink-0"
                          >
                            Cümlə qur
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleStartRemediation}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Qabaqlayıcı Məşqə Başla</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
});

StudyInsightsCard.displayName = 'StudyInsightsCard';
