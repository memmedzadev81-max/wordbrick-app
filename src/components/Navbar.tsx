import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import {
  Layers,
  Sparkles,
  Mic,
  HelpCircle,
  BookOpen,
  BarChart3,
  Flame,
  Volume2,
  Zap,
  Bot,
  Map,
  Music,
  CloudRain,
  Coffee,
  Headphones,
  X,
  Wand2,
  FileText,
  Gamepad2,
  FileSpreadsheet,
  GraduationCap,
  ChevronDown,
  Globe,
  Bell,
  Menu,
  Play,
  Stethoscope,
  PenTool,
  Puzzle,
} from 'lucide-react';
import { LearningMode } from '../types';
import { ambientPlayer, AmbientSoundType } from '../utils/ambientAudio';
import {
  getSpeechPrefs,
  setSpeechPrefs,
  SpeechAccent,
  SpeechRate,
} from '../utils/audio';
import {
  getReminderPrefs,
  saveReminderPrefs,
  requestStudyNotificationPermission,
  sendStudyReminderNotification,
  isNotificationSupported,
} from '../utils/notifications';
import { PomodoroTimerWidget } from './PomodoroTimerModal';
import { PWAInstallButton } from './PWAInstallButton';

interface NavbarProps {
  currentMode: LearningMode;
  onSelectMode: (mode: LearningMode) => void;
  dueCount: number;
  masteredCount: number;
  streakDays: number;
  soundEnabled: boolean;
  onToggleSound: () => void;
  userLevel?: number;
  userXP?: number;
  onXpEarned?: (amount: number) => void;
}

interface NavGroupItem {
  id: LearningMode;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

interface NavGroup {
  key: 'learn' | 'practice' | 'create' | 'stats';
  label: string;
  items: NavGroupItem[];
}

export const Navbar: React.FC<NavbarProps> = React.memo(({
  currentMode,
  onSelectMode,
  dueCount,
  masteredCount: _masteredCount,
  streakDays,
  soundEnabled,
  onToggleSound,
  userLevel = 1,
  userXP = 40,
  onXpEarned,
}) => {
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [ambientMenuOpen, setAmbientMenuOpen] = useState(false);
  const [voiceMenuOpen, setVoiceMenuOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [activeAmbient, setActiveAmbient] = useState<AmbientSoundType>(null);

  const [speechPrefs, setLocalSpeechPrefs] = useState(getSpeechPrefs);
  const [reminderPrefs, setLocalReminderPrefs] = useState(getReminderPrefs);
  const [notifFeedback, setNotifFeedback] = useState<string | null>(null);

  const headerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setOpenGroup(null);
        setAmbientMenuOpen(false);
        setVoiceMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  useEffect(() => {
    const onSpeechUpdate = () => setLocalSpeechPrefs(getSpeechPrefs());
    window.addEventListener('wordbrick:speech-prefs-updated', onSpeechUpdate);
    return () => window.removeEventListener('wordbrick:speech-prefs-updated', onSpeechUpdate);
  }, []);

  const handleSelectAmbient = useCallback((type: AmbientSoundType) => {
    setActiveAmbient((prev) => {
      if (prev === type) {
        ambientPlayer.stop();
        return null;
      }
      ambientPlayer.play(type);
      return type;
    });
  }, []);

  const handleChangeAccent = useCallback((accent: SpeechAccent) => {
    setLocalSpeechPrefs(setSpeechPrefs({ accent }));
  }, []);

  const handleChangeRate = useCallback((rate: SpeechRate) => {
    setLocalSpeechPrefs(setSpeechPrefs({ rate }));
  }, []);

  const handleToggleReminder = useCallback(async () => {
    if (!reminderPrefs.enabled) {
      const perm = await requestStudyNotificationPermission();
      if (perm === 'denied') {
        setNotifFeedback('Brauzer bildiriş icazəsi bloklanıb.');
        return;
      }
      const next = saveReminderPrefs({ enabled: true });
      setLocalReminderPrefs(next);
      setNotifFeedback('Gündəlik təkrar xatırladıcısı aktivləşdi.');
    } else {
      const next = saveReminderPrefs({ enabled: false });
      setLocalReminderPrefs(next);
      setNotifFeedback('Xatırladıcı söndürüldü.');
    }
  }, [reminderPrefs.enabled]);

  const handleTestNotification = useCallback(async () => {
    const perm = await requestStudyNotificationPermission();
    if (perm === 'granted') {
      const sent = sendStudyReminderNotification(dueCount, streakDays, true);
      setNotifFeedback(sent ? 'Test bildirişi göndərildi!' : 'Bildiriş dəstəklənmir.');
    } else {
      setNotifFeedback('Əvvəlcə bildiriş icazəsi verin.');
    }
  }, [dueCount, streakDays]);

  const navGroups = useMemo<NavGroup[]>(
    () => [
      {
        key: 'learn',
        label: 'Öyrən',
        items: [
          {
            id: 'cards',
            label: 'Kartlar (Leitner)',
            desc: 'Söz Ailəsi, mnemonika və aralıklı təkrar',
            icon: Layers,
            badge: dueCount,
          },
          {
            id: 'sentences',
            label: 'Cümlə Məşqi',
            desc: 'Çoxsaylı kontekst cümlələri və qrammatika',
            icon: FileText,
          },
          {
            id: 'dictionary',
            label: 'Sözlük & Paketlər',
            desc: 'Tam lüğət, IELTS/IT paketləri və PDF',
            icon: BookOpen,
          },
          {
            id: 'placement',
            label: 'Səviyyə Testi',
            desc: '15 sualla CEFR təyini və Qutu 5 keçidi',
            icon: GraduationCap,
          },
          {
            id: 'reader',
            label: 'Oxu Klubu',
            desc: 'İkidilli məqalələr və 1-klik lüğət',
            icon: BookOpen,
          },
          {
            id: 'audio',
            label: 'Yol Audio Pleyeri',
            desc: 'Əlsiz fasiləsiz dinləmə rejimi',
            icon: Headphones,
          },
        ],
      },
      {
        key: 'practice',
        label: 'Məşq Et',
        items: [
          {
            id: 'arena',
            label: 'Yaddaş Oyunları',
            desc: 'Hekayə boşluğu, diktə və səhv klinikası',
            icon: Gamepad2,
          },
          {
            id: 'roleplay',
            label: 'Canlı Səsli Dialoq',
            desc: 'Voice-to-Voice AI müsahibə və rəy',
            icon: Bot,
          },
          {
            id: 'shadowing',
            label: 'Kölgə (Shadowing)',
            desc: 'Dinlə və paralel tələffüzü məşq et',
            icon: Mic,
          },
          {
            id: 'bricks',
            label: 'Kərpic Cümlə',
            desc: '3 pilləli cümlə qurma və AI yoxlaması',
            icon: Sparkles,
          },
          {
            id: 'quiz',
            label: 'Test Arenası',
            desc: 'Çoxseçimli, dinləmə və hərf oyunu',
            icon: HelpCircle,
          },
          {
            id: 'blitz',
            label: 'Söz Blitz (60s)',
            desc: 'Sürətli reaksiya və kombo yarışı',
            icon: Zap,
          },
          {
            id: 'clinic',
            label: 'Səhv Klinikası',
            desc: 'Səhv dəftəri və qarışdırılan cütlüklər',
            icon: Stethoscope,
          },
          {
            id: 'writing',
            label: 'Yazı Emalatxanası',
            desc: 'İşgüzar e-poçt və IELTS rəyi',
            icon: PenTool,
          },
          {
            id: 'roots',
            label: 'Kök & Şəkilçi',
            desc: 'Önşəkilçi, şəkilçi və söz kökləri',
            icon: Puzzle,
          },
        ],
      },
      {
        key: 'create',
        label: 'Yarat & Yüklə',
        items: [
          {
            id: 'studio',
            label: 'AI Studiya',
            desc: 'Xüsusi promptlarla söz və cümlə yarat',
            icon: Wand2,
          },
          {
            id: 'importer',
            label: 'Mətn, SRT & CSV',
            desc: 'Məqalə analizi, Anki idxalı və JSON yedək',
            icon: FileSpreadsheet,
          },
        ],
      },
      {
        key: 'stats',
        label: 'Statistika',
        items: [
          {
            id: 'dashboard',
            label: 'Analitika Paneli',
            desc: 'Radar, Heatmap, hədəflər və PDF vərəq',
            icon: BarChart3,
          },
          {
            id: 'roadmap',
            label: 'Macəra Xəritəsi',
            desc: 'Mərhələli irəliləyiş və missiyalar',
            icon: Map,
          },
        ],
      },
    ],
    [dueCount]
  );

  const handleSelectNavItem = useCallback(
    (mode: LearningMode) => {
      onSelectMode(mode);
      setOpenGroup(null);
      setMobileMoreOpen(false);
    },
    [onSelectMode]
  );

  return (
    <>
      <header
        ref={headerRef}
        className="sticky top-0 z-50 bg-slate-900/95 backdrop-blur-md border-b border-slate-800"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-4 lg:gap-8 h-16">
            {/* Zone 1: Clean Brand Wordmark */}
            <button
              type="button"
              onClick={() => handleSelectNavItem('cards')}
              className="flex items-center gap-2.5 cursor-pointer select-none group whitespace-nowrap shrink-0 text-left"
            >
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-500 to-orange-600 flex items-center justify-center shadow-md shadow-orange-500/20 group-hover:scale-105 transition-transform">
                <span className="font-extrabold text-white text-base tracking-tighter">WB</span>
              </div>
              <span className="font-bold text-lg text-white tracking-tight">WordBrick</span>
            </button>

            {/* Zone 2: 4 Grouped Navigation Menus */}
            <nav className="hidden lg:flex items-center gap-5">
              {navGroups.map((group) => {
                const isGroupActive = group.items.some((i) => i.id === currentMode);
                const isOpen = openGroup === group.key;
                return (
                  <div key={group.key} className="relative">
                    <button
                      type="button"
                      onClick={() => setOpenGroup((prev) => (prev === group.key ? null : group.key))}
                      className={`inline-flex items-center gap-1 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                        isGroupActive
                          ? 'text-amber-400 border-amber-400 font-semibold'
                          : 'text-slate-300 hover:text-white border-transparent'
                      }`}
                    >
                      <span>{group.label}</span>
                      <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                    </button>

                    {isOpen && (
                      <div className="absolute left-0 mt-2 w-72 bg-slate-900 border border-slate-700 rounded-2xl p-2 shadow-2xl z-50 space-y-1">
                        {group.items.map((item) => {
                          const Icon = item.icon;
                          const active = currentMode === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => handleSelectNavItem(item.id)}
                              className={`w-full flex items-start gap-3 p-2.5 rounded-xl text-left transition-colors ${
                                active
                                  ? 'bg-amber-500 text-slate-950'
                                  : 'hover:bg-slate-800 text-slate-200'
                              }`}
                            >
                              <Icon
                                className={`w-4 h-4 mt-0.5 shrink-0 ${
                                  active ? 'text-slate-950' : 'text-amber-400'
                                }`}
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2 text-xs font-bold">
                                  <span className="truncate">{item.label}</span>
                                  {item.badge !== undefined && item.badge > 0 && (
                                    <span
                                      className={`font-mono text-[11px] tabular-nums ${
                                        active ? 'text-slate-950' : 'text-amber-400'
                                      }`}
                                    >
                                      {item.badge}
                                    </span>
                                  )}
                                </div>
                                <p
                                  className={`text-[11px] mt-0.5 line-clamp-1 ${
                                    active ? 'text-slate-900/80' : 'text-slate-400'
                                  }`}
                                >
                                  {item.desc}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </nav>

            {/* Zone 3: Primary Autopilot Action + Essential Tools */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleSelectNavItem('autopilot')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 ${
                  currentMode === 'autopilot'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                }`}
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>5 Dəq Avtopilot</span>
              </button>

              <PWAInstallButton />
              <PomodoroTimerWidget soundEnabled={soundEnabled} onXpEarned={onXpEarned} />

              {/* Global Accent (UK/US), Speed & Reminder Settings */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setVoiceMenuOpen((v) => !v);
                    setAmbientMenuOpen(false);
                    setOpenGroup(null);
                  }}
                  title="Aksent (UK/US), Danışıq Sürəti və Xatırladıcı"
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border bg-slate-800 border-slate-700 text-slate-200 hover:text-white whitespace-nowrap shrink-0"
                >
                  <Globe className="w-3.5 h-3.5 text-amber-400" />
                  <span className="font-mono">{speechPrefs.accent}</span>
                </button>

                {voiceMenuOpen && (
                  <div className="absolute right-0 mt-2 w-72 bg-slate-900 border border-slate-700 rounded-2xl p-4 shadow-2xl z-50 space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                      <span className="text-xs font-bold text-white flex items-center gap-1.5">
                        <Globe className="w-4 h-4 text-amber-400" />
                        <span>Səs Aksenti & Xatırladıcı</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setVoiceMenuOpen(false)}
                        className="text-slate-400 hover:text-white"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Global UK vs US Accent */}
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-semibold text-slate-400 block">
                        Qlobal Tələffüz Aksenti
                      </span>
                      <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-950 rounded-xl border border-slate-800">
                        {(['US', 'UK'] as const).map((acc) => (
                          <button
                            key={acc}
                            type="button"
                            onClick={() => handleChangeAccent(acc)}
                            className={`py-1.5 rounded-lg text-xs font-bold transition-colors ${
                              speechPrefs.accent === acc
                                ? 'bg-amber-500 text-slate-950'
                                : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            {acc === 'US' ? '🇺🇸 Amerika (US)' : '🇬🇧 Britaniya (UK)'}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Global Speech Rate */}
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-semibold text-slate-400 block">
                        Səsləndirmə Sürəti
                      </span>
                      <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-950 rounded-xl border border-slate-800 font-mono">
                        {([0.75, 1.0, 1.15] as const).map((rt) => (
                          <button
                            key={rt}
                            type="button"
                            onClick={() => handleChangeRate(rt)}
                            className={`py-1.5 rounded-lg text-xs font-bold transition-colors ${
                              speechPrefs.rate === rt
                                ? 'bg-amber-500 text-slate-950'
                                : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            {rt}x
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Daily Notification Reminder */}
                    <div className="pt-3 border-t border-slate-800 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-white flex items-center gap-1.5">
                          <Bell className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Gündəlik Bildiriş</span>
                        </span>
                        <button
                          type="button"
                          onClick={handleToggleReminder}
                          disabled={!isNotificationSupported()}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                            reminderPrefs.enabled
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                          }`}
                        >
                          {reminderPrefs.enabled ? 'Aktivdir' : 'Aktiv Et'}
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-xs">
                        <label className="text-slate-400">Xatırlatma saatı:</label>
                        <input
                          type="time"
                          value={reminderPrefs.timeHHMM}
                          onChange={(e) => {
                            const updated = saveReminderPrefs({ timeHHMM: e.target.value });
                            setLocalReminderPrefs(updated);
                          }}
                          className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white font-mono"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={handleTestNotification}
                        className="w-full py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700"
                      >
                        Test Bildirişi Göndər
                      </button>

                      {notifFeedback && (
                        <p className="text-[11px] text-amber-300">{notifFeedback}</p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Ambient Focus Sounds Menu */}
              <div className="relative hidden sm:block">
                <button
                  type="button"
                  onClick={() => {
                    setAmbientMenuOpen(!ambientMenuOpen);
                    setVoiceMenuOpen(false);
                    setOpenGroup(null);
                  }}
                  title="Daxili Fokus Səsləri"
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-all whitespace-nowrap shrink-0 ${
                    activeAmbient
                      ? 'bg-indigo-500/20 border-indigo-500/40 text-indigo-300'
                      : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'
                  }`}
                >
                  <Music className="w-3.5 h-3.5" />
                </button>

                {ambientMenuOpen && (
                  <div className="absolute right-0 mt-2 w-56 bg-slate-800 border border-slate-700 rounded-2xl p-3 shadow-2xl z-50 space-y-2">
                    <div className="flex items-center justify-between border-b border-slate-700 pb-2">
                      <span className="text-xs font-bold text-white flex items-center gap-1.5">
                        <Headphones className="w-4 h-4 text-amber-400" />
                        <span>Fokus Fon Səsləri</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setAmbientMenuOpen(false)}
                        className="text-slate-400 hover:text-white"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSelectAmbient('rain')}
                      className={`w-full flex items-center justify-between p-2 rounded-xl text-xs font-medium transition-colors ${
                        activeAmbient === 'rain' ? 'bg-indigo-500 text-white font-bold' : 'hover:bg-slate-700 text-slate-300'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <CloudRain className="w-4 h-4 text-sky-400" />
                        <span>Yüngül Yağış</span>
                      </span>
                      {activeAmbient === 'rain' && <span>✓</span>}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSelectAmbient('binaural')}
                      className={`w-full flex items-center justify-between p-2 rounded-xl text-xs font-medium transition-colors ${
                        activeAmbient === 'binaural' ? 'bg-indigo-500 text-white font-bold' : 'hover:bg-slate-700 text-slate-300'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <Zap className="w-4 h-4 text-amber-400" />
                        <span>Alpha Fokus Dalğası</span>
                      </span>
                      {activeAmbient === 'binaural' && <span>✓</span>}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSelectAmbient('cafe')}
                      className={`w-full flex items-center justify-between p-2 rounded-xl text-xs font-medium transition-colors ${
                        activeAmbient === 'cafe' ? 'bg-indigo-500 text-white font-bold' : 'hover:bg-slate-700 text-slate-300'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <Coffee className="w-4 h-4 text-orange-400" />
                        <span>Sakit Kafe Fonu</span>
                      </span>
                      {activeAmbient === 'cafe' && <span>✓</span>}
                    </button>

                    {activeAmbient && (
                      <button
                        type="button"
                        onClick={() => handleSelectAmbient(null)}
                        className="w-full text-center py-1 text-[11px] text-rose-400 hover:underline pt-1 border-t border-slate-700"
                      >
                        Səsi Dayandır
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Level & Streak */}
              <button
                type="button"
                onClick={() => handleSelectNavItem('dashboard')}
                title={`Səviyyə ${userLevel} • Cəmi ${userXP} XP`}
                className="hidden md:flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-amber-400 text-xs font-mono font-bold tabular-nums hover:border-amber-500/40 whitespace-nowrap shrink-0"
              >
                <Zap className="w-3.5 h-3.5 fill-current" />
                <span>Lv.{userLevel}</span>
                <span className="text-slate-600">·</span>
                <Flame className="w-3.5 h-3.5 text-orange-400" />
                <span className="text-orange-400">{streakDays}g</span>
              </button>

              {/* Sound toggle */}
              <button
                type="button"
                onClick={onToggleSound}
                title={soundEnabled ? 'Səsi bağla' : 'Səsi aç'}
                className={`p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors ${
                  !soundEnabled ? 'opacity-40 line-through' : ''
                }`}
              >
                <Volume2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Tab Bar (Thumb-friendly navigation, compact height) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-slate-900/95 backdrop-blur-md border-t border-slate-800 px-2 py-1.5">
        <div className="grid grid-cols-5 gap-1">
          {[
            { id: 'autopilot' as LearningMode, label: 'Avtopilot', icon: Play },
            { id: 'cards' as LearningMode, label: 'Kartlar', icon: Layers },
            { id: 'arena' as LearningMode, label: 'Məşq', icon: Gamepad2 },
            { id: 'roleplay' as LearningMode, label: 'Dialoq', icon: Bot },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = currentMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelectNavItem(tab.id)}
                className={`flex flex-col items-center justify-center py-1 rounded-lg text-[10px] font-semibold transition-colors ${
                  active ? 'text-amber-400 bg-amber-500/10' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="mt-0.5 truncate">{tab.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setMobileMoreOpen((v) => !v)}
            className={`flex flex-col items-center justify-center py-1 rounded-lg text-[10px] font-semibold transition-colors ${
              mobileMoreOpen ? 'text-amber-400 bg-amber-500/10' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Menu className="w-4 h-4" />
            <span className="mt-0.5">Bölmələr</span>
          </button>
        </div>

        {mobileMoreOpen && (
          <div className="absolute bottom-full inset-x-0 mb-1 mx-2 bg-slate-900 border border-slate-700 rounded-2xl p-3 shadow-2xl max-h-[65vh] overflow-y-auto space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <span className="text-xs font-bold text-white">Bütün Bölmələr</span>
              <button
                type="button"
                onClick={() => setMobileMoreOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {navGroups.map((group) => (
              <div key={group.key} className="space-y-1.5">
                <div className="text-[11px] font-bold text-amber-400">{group.label}</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = currentMode === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectNavItem(item.id)}
                        className={`flex items-center gap-2 p-2 rounded-xl text-xs font-semibold text-left ${
                          active
                            ? 'bg-amber-500 text-slate-950 font-bold'
                            : 'bg-slate-950 text-slate-200 border border-slate-800'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </nav>
    </>
  );
});
