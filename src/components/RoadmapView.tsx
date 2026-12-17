import React, { useState, useMemo, useCallback } from 'react';
import { 
  Map, 
  CheckCircle2, 
  Lock, 
  Star, 
  Gift, 
  AlertTriangle, 
  Zap, 
  Layers, 
  Sparkles, 
  Mic, 
  Briefcase, 
  ArrowRight,
  ShieldAlert,
  Flame
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { WordItem, LearningMode } from '../types';
import { addXP } from '../utils/gamification';
import { playSound } from '../utils/audio';
import { getTodayDateString } from '../utils/leitner';

interface RoadmapViewProps {
  words: WordItem[];
  onSelectMode: (mode: LearningMode) => void;
  onSelectModeWithWord: (mode: LearningMode, word: WordItem) => void;
  soundEnabled: boolean;
  onXpEarned?: (amount: number) => void;
}

interface QuestNode {
  id: number;
  title: string;
  subtitle: string;
  mode: LearningMode;
  icon: React.ComponentType<{ className?: string }>;
  requiredLevel: number;
  completed: boolean;
  stars: number;
}

export const RoadmapView: React.FC<RoadmapViewProps> = ({
  words,
  onSelectMode,
  onSelectModeWithWord,
  soundEnabled,
  onXpEarned,
}) => {
  const todayStr = useMemo(() => getTodayDateString(), []);
  const chestStorageKey = `wordbrick_chest_${todayStr}`;
  const [chestOpened, setChestOpened] = useState<boolean>(() => {
    try {
      return localStorage.getItem(chestStorageKey) === 'true';
    } catch {
      return false;
    }
  });

  // Memory Decay calculation: words whose next_review is past or due today
  const criticalWords = useMemo(
    () =>
      words
        .filter((w) => w.next_review <= todayStr || w.wrong >= 2)
        .slice(0, 6),
    [words, todayStr]
  );

  const blitzHighScore = useMemo(() => {
    try {
      return Number(localStorage.getItem('wordbrick_blitz_highscore') || 0);
    } catch {
      return 0;
    }
  }, []);

  const questNodes: QuestNode[] = useMemo(() => {
    let box2PlusCount = 0;
    let hasCorrect2 = false;
    let hasCorrect3 = false;
    let hasBox3 = false;
    let hasBox4 = false;
    let hasBox5 = false;

    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      if (w.box >= 2) box2PlusCount++;
      if (w.box >= 3) hasBox3 = true;
      if (w.box >= 4) hasBox4 = true;
      if (w.box >= 5) hasBox5 = true;
      const c = w.correct || 0;
      if (c >= 2) hasCorrect2 = true;
      if (c >= 3) hasCorrect3 = true;
    }

    return [
      {
        id: 1,
        title: 'Təməl Sözlər və Leitner Kartları',
        subtitle: 'Ən azı 5 sözü Qutu 2 və ya daha yuxarı pilləyə çatdırın',
        mode: 'cards',
        icon: Layers,
        requiredLevel: 1,
        completed: box2PlusCount >= 5,
        stars: Math.min(3, Math.floor(box2PlusCount / 3) + 1),
      },
      {
        id: 2,
        title: 'Kərpic Cümlə Laboratoriyası',
        subtitle: '3 pilləli kərpic cümlə qaydası ilə cümlələr qurun',
        mode: 'bricks',
        icon: Sparkles,
        requiredLevel: 1,
        completed: hasCorrect2,
        stars: hasCorrect3 ? 3 : 2,
      },
      {
        id: 3,
        title: 'Kölgə Üsulu & Səs Məşqi',
        subtitle: 'Tələffüz və intonasiyanı kölgələyərək dəqiqliyi artırın',
        mode: 'shadowing',
        icon: Mic,
        requiredLevel: 1,
        completed: hasBox3,
        stars: hasBox4 ? 3 : 2,
      },
      {
        id: 4,
        title: 'Söz Blitz Sürət Döyüşü',
        subtitle: '60 saniyəlik blitz oyununda ən azı 30 xal toplayın',
        mode: 'blitz',
        icon: Zap,
        requiredLevel: 2,
        completed: blitzHighScore >= 30,
        stars: blitzHighScore >= 100 ? 3 : blitzHighScore >= 50 ? 2 : blitzHighScore >= 30 ? 1 : 0,
      },
      {
        id: 5,
        title: 'AI Müsahibə & Biznes Simulyatoru',
        subtitle: 'Data Analitika və biznes mövzusunda dialoq aparın',
        mode: 'roleplay',
        icon: Briefcase,
        requiredLevel: 2,
        completed: hasBox4,
        stars: hasBox5 ? 3 : hasBox4 ? 2 : 0,
      },
    ];
  }, [words, blitzHighScore]);

  const handleOpenChest = useCallback(() => {
    setChestOpened((prev) => {
      if (prev) return prev;
      try {
        localStorage.setItem(chestStorageKey, 'true');
      } catch (e) {}

      if (soundEnabled) playSound('fanfare');
      confetti({
        particleCount: 100,
        spread: 80,
        origin: { y: 0.6 },
      });
      addXP(50);
      if (onXpEarned) onXpEarned(50);
      return true;
    });
  }, [chestStorageKey, soundEnabled, onXpEarned]);

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-8 animate-fade-in">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-white flex items-center gap-2">
          <Map className="w-6 h-6 text-amber-500" />
          <span>Macəra Xəritəsi və Unutma Radarı</span>
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Pillə-pillə irəliləyin, sandıqları açın və yaddaşınızdan silinmək üzrə olan sözləri vaxtında xilas edin.
        </p>
      </div>

      {/* Memory Decay Radar (Ağıllı Unutma Radarı) */}
      <div className="bg-gradient-to-r from-rose-950/40 to-slate-900 border border-rose-500/30 rounded-2xl p-6 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-rose-500/20 text-rose-400 flex items-center justify-center border border-rose-500/30">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-white text-base flex items-center gap-2">
                <span>Ağıllı Unutma Radarı: Kritik Sözlər</span>
                <span className="text-[10px] uppercase font-bold px-2 py-0.5 bg-rose-500/20 text-rose-400 rounded-full border border-rose-500/30">
                  {criticalWords.length} Söz Təhlükədə
                </span>
              </h3>
              <p className="text-xs text-slate-400">
                Alqoritm göstərir ki, bu sözləri bugün təkrar etməsəniz unutma ehtimalı 75%-dir!
              </p>
            </div>
          </div>

          <button
            onClick={() => onSelectMode('cards')}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-bold text-xs shadow-md transition-all self-start sm:self-auto"
          >
            <span>Hamısını Xilas Et (Təkrarla)</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* Critical Word Pills */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-2">
          {criticalWords.map((w) => (
            <div
              key={w.id}
              onClick={() => onSelectModeWithWord('cards', w)}
              className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 hover:border-rose-500/50 cursor-pointer transition-all flex items-center justify-between group"
            >
              <div>
                <span className="font-bold text-white text-sm group-hover:text-amber-400 transition-colors">
                  {w.word}
                </span>
                <span className="text-xs text-slate-400 block truncate max-w-[140px]">{w.az}</span>
              </div>
              <span className="text-[10px] font-mono text-rose-400 bg-rose-500/10 px-1.5 py-0.5 rounded">
                Qutu {w.box}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Visual Quest Journey Roadmap */}
      <div className="bg-slate-900/90 rounded-2xl border border-slate-800 p-6 sm:p-8 shadow-2xl relative overflow-hidden">
        <h3 className="text-base font-bold text-white mb-6 flex items-center gap-2">
          <Star className="w-5 h-5 text-amber-400 fill-current" />
          <span>Öyrənmə Yolu və Sınaq Mərhələləri</span>
        </h3>

        <div className="space-y-6 relative">
          {/* Vertical path line */}
          <div className="absolute left-6 top-4 bottom-4 w-1 bg-slate-800 -z-0" />

          {questNodes.map((node, idx) => {
            const Icon = node.icon;
            return (
              <div
                key={node.id}
                className="flex items-start gap-4 relative z-10 group cursor-pointer"
                onClick={() => onSelectMode(node.mode)}
              >
                {/* Node Circle */}
                <div
                  className={`w-12 h-12 rounded-2xl flex items-center justify-center font-bold text-sm shrink-0 transition-transform group-hover:scale-105 shadow-lg ${
                    node.completed
                      ? 'bg-emerald-500 text-slate-950 shadow-emerald-500/20'
                      : 'bg-amber-500 text-slate-950 shadow-amber-500/20'
                  }`}
                >
                  <Icon className="w-6 h-6" />
                </div>

                {/* Node Card */}
                <div className="flex-1 bg-slate-800/80 hover:bg-slate-800 p-4 rounded-2xl border border-slate-700/80 transition-colors flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white text-base">{node.title}</span>
                      {node.completed && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      )}
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">{node.subtitle}</p>

                    {/* Stars */}
                    <div className="flex items-center gap-1 mt-2">
                      {[1, 2, 3].map((star) => (
                        <Star
                          key={star}
                          className={`w-3.5 h-3.5 ${
                            star <= node.stars
                              ? 'text-amber-400 fill-amber-400'
                              : 'text-slate-600'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <ArrowRight className="w-5 h-5 text-slate-500 group-hover:text-amber-400 group-hover:translate-x-1 transition-all" />
                </div>
              </div>
            );
          })}

          {/* Mystery Bonus Chest Node */}
          <div className="flex items-start gap-4 relative z-10 pt-2">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-400 to-orange-500 flex items-center justify-center text-slate-950 font-bold shrink-0 shadow-lg shadow-orange-500/30">
              <Gift className="w-6 h-6" />
            </div>

            <div className="flex-1 bg-gradient-to-r from-amber-500/10 to-orange-500/10 p-5 rounded-2xl border border-amber-500/40 flex items-center justify-between">
              <div>
                <h4 className="font-extrabold text-white text-base">🎁 Qızıl Sirli Sandıq</h4>
                <p className="text-xs text-slate-300 mt-0.5">
                  {chestOpened ? 'Sandıq açıldı! +50 Bonus XP hesabınıza əlavə edildi.' : 'Açmaq üçün klikləyin və +50 XP bonus əldə edin!'}
                </p>
              </div>

              <button
                onClick={handleOpenChest}
                disabled={chestOpened}
                className={`px-4 py-2 rounded-xl font-bold text-xs transition-all ${
                  chestOpened
                    ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    : 'bg-amber-500 hover:bg-amber-400 text-slate-950 active:scale-95 shadow-md shadow-amber-500/20'
                }`}
              >
                {chestOpened ? 'Açıldı ✓' : 'Sandığı Aç'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
