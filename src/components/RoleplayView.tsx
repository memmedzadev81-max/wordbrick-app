import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import {
  Bot,
  Send,
  Mic,
  MicOff,
  Volume2,
  Sparkles,
  Lightbulb,
  Briefcase,
  Coffee,
  Plane,
  Users,
  RotateCcw,
  CheckCircle2,
  GraduationCap,
  Code2,
  Radio,
} from 'lucide-react';
import { WordItem } from '../types';
import { speakText, playSound } from '../utils/audio';
import { SpeechEvaluator } from '../utils/speechRecognition';
import { addXP } from '../utils/gamification';
import { PRESET_WORD_TAGS, getWordTags } from '../utils/tags';
import { recordStudyActivity } from '../utils/activityTracker';

interface RoleplayViewProps {
  words: WordItem[];
  soundEnabled: boolean;
  onXpEarned?: (amount: number) => void;
}

interface ChatMessage {
  id: string;
  role: 'assistant' | 'user';
  text: string;
  feedback?: string;
  businessUpgrade?: string;
  fluencyScore?: number;
  grammarTip?: string;
  suggestedNext?: string[];
}

interface Scenario {
  id: string;
  title: string;
  titleAz: string;
  defaultCategory: string;
  icon: React.ComponentType<{ className?: string }>;
  initialMessage: string;
}

const SCENARIOS: Scenario[] = [
  {
    id: 'data_interview',
    title: 'Data Analyst Interview',
    titleAz: 'İş Müsahibəsi (Analitika)',
    defaultCategory: 'Analitika',
    icon: Briefcase,
    initialMessage:
      'Welcome to the interview! Could you tell me about a challenging data pipeline or unexpected anomaly you resolved recently?',
  },
  {
    id: 'client_meeting',
    title: 'Executive Strategy Meeting',
    titleAz: 'Biznes İclas və Təqdimat',
    defaultCategory: 'Biznes',
    icon: Users,
    initialMessage:
      'Thanks for joining today. We noticed unusual variance in quarterly revenue. How do you propose we mitigate this risk?',
  },
  {
    id: 'academic_seminar',
    title: 'University Research Seminar',
    titleAz: 'Akademik Müzakirə (C1)',
    defaultCategory: 'Akademik',
    icon: GraduationCap,
    initialMessage:
      'Welcome to our research colloquium. How would you evaluate the empirical methodology behind your current hypothesis?',
  },
  {
    id: 'sprint_standup',
    title: 'Engineering Sprint Sync',
    titleAz: 'İT Komanda Sprinti',
    defaultCategory: 'İT',
    icon: Code2,
    initialMessage:
      'Morning! Before we deploy the release, are there any system bottlenecks or latency blockers we need to address?',
  },
  {
    id: 'coffee_shop',
    title: 'London Coffee Shop',
    titleAz: 'Gündəlik Kafe Söhbəti',
    defaultCategory: 'Gündəlik',
    icon: Coffee,
    initialMessage:
      'Good morning! Welcome to Soho Roasters. What can I get started for you today?',
  },
  {
    id: 'airport',
    title: 'Heathrow Check-in',
    titleAz: 'Hava Limanı Qeydiyyatı',
    defaultCategory: 'Ünsiyyət',
    icon: Plane,
    initialMessage:
      'Hello! May I see your passport and flight booking confirmation, please?',
  },
];

export const RoleplayView: React.FC<RoleplayViewProps> = ({
  words,
  soundEnabled,
  onXpEarned,
}) => {
  const [selectedScenario, setSelectedScenario] = useState<Scenario>(SCENARIOS[0]);
  const [cefrLevel, setCefrLevel] = useState<'B1' | 'B2' | 'C1'>('B2');
  const [categoryTag, setCategoryTag] = useState<string>(SCENARIOS[0].defaultCategory);
  const [usedWordSet, setUsedWordSet] = useState<string[]>([]);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'init',
      role: 'assistant',
      text: SCENARIOS[0].initialMessage,
      suggestedNext: [
        'In my previous project, we built a resilient pipeline to mitigate delays.',
        'We analyzed key benchmarks to identify the root cause quickly.',
      ],
    },
  ]);

  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isListeningMic, setIsListeningMic] = useState(false);
  const [isVoiceLoop, setIsVoiceLoop] = useState(false);
  const [isAiSpeaking, setIsAiSpeaking] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const speechEvaluatorRef = useRef<SpeechEvaluator | null>(null);
  const voiceLoopRef = useRef(isVoiceLoop);
  voiceLoopRef.current = isVoiceLoop;
  const triggerVoiceTurnRef = useRef<() => void>(() => {});

  useEffect(() => {
    speechEvaluatorRef.current = new SpeechEvaluator();
    return () => {
      speechEvaluatorRef.current?.stop();
    };
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // 5 Target Words filtered dynamically by the active categoryTag
  const missionTargetWords = useMemo(() => {
    const matching = words.filter((w) =>
      getWordTags(w).some((t) => t.toLocaleLowerCase('az-AZ') === categoryTag.toLocaleLowerCase('az-AZ'))
    );
    const pool = matching.length >= 5 ? matching : words;
    return pool.slice(0, 5);
  }, [words, categoryTag]);

  const handleSelectScenario = useCallback(
    (sc: Scenario) => {
      setIsVoiceLoop(false);
      setSelectedScenario(sc);
      setCategoryTag(sc.defaultCategory);
      setUsedWordSet([]);
      setMessages([
        {
          id: 'init',
          role: 'assistant',
          text: sc.initialMessage,
        },
      ]);
      setInputMessage('');
      if (soundEnabled) speakText(sc.initialMessage);
    },
    [soundEnabled]
  );

  const handleSendMessage = useCallback(
    async (textToSend = inputMessage, isVoiceTurn = false) => {
      const text = textToSend.trim();
      if (!text || isLoading) return;

      const lowerText = text.toLowerCase();
      const newlyUsed = missionTargetWords
        .map((w) => w.word)
        .filter(
          (wStr) =>
            lowerText.includes(wStr.toLowerCase()) && !usedWordSet.includes(wStr.toLowerCase())
        );

      if (newlyUsed.length > 0) {
        setUsedWordSet((prev) => [...prev, ...newlyUsed.map((x) => x.toLowerCase())]);
      }

      const userMsg: ChatMessage = {
        id: String(Date.now()),
        role: 'user',
        text,
      };

      const nextConversation = [...messages, userMsg];
      setMessages(nextConversation);
      setInputMessage('');
      setIsLoading(true);

      try {
        const res = await fetch('/api/gemini/roleplay-chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            scenarioId: selectedScenario.id,
            messages: nextConversation,
            userMessage: text,
            targetWords: missionTargetWords.map((w) => w.word),
            cefrLevel,
            categoryTag,
            isVoiceTurn,
          }),
        });

        const data = await res.json();
        if (res.ok && data.success) {
          setErrorBanner(null);
          const assistantMsg: ChatMessage = {
            id: String(Date.now() + 1),
            role: 'assistant',
            text: data.reply,
            feedback: data.feedback,
            businessUpgrade: data.businessUpgrade,
            fluencyScore: typeof data.fluencyScore === 'number' ? data.fluencyScore : undefined,
            grammarTip: data.grammarTip,
            suggestedNext: data.suggestedNext,
          };

          setMessages((prev) => [...prev, assistantMsg]);

          const xpGain = 20 + newlyUsed.length * 10 + (isVoiceTurn ? 5 : 0);
          addXP(xpGain);
          recordStudyActivity({ wordsStudied: Math.max(1, newlyUsed.length), xpEarned: xpGain });
          if (onXpEarned) onXpEarned(xpGain);

          if (soundEnabled || isVoiceTurn) {
            setIsAiSpeaking(true);
            await speakText(data.reply);
            setIsAiSpeaking(false);
            if (isVoiceTurn && voiceLoopRef.current) {
              setTimeout(() => {
                triggerVoiceTurnRef.current();
              }, 350);
            }
          }
        } else {
          setErrorBanner(data.error || 'AI cavabı alına bilmədi.');
        }
      } catch (err) {
        console.error(err);
        setErrorBanner('Serverlə əlaqə zamanı xəta baş verdi.');
      } finally {
        setIsLoading(false);
      }
    },
    [
      inputMessage,
      isLoading,
      missionTargetWords,
      usedWordSet,
      messages,
      selectedScenario.id,
      cefrLevel,
      categoryTag,
      soundEnabled,
      onXpEarned,
    ]
  );

  const handleMicInput = useCallback(async () => {
    if (!speechEvaluatorRef.current) return;
    if (isListeningMic) {
      speechEvaluatorRef.current.stop();
      setIsListeningMic(false);
      return;
    }

    setErrorBanner(null);
    setIsListeningMic(true);

    try {
      const result = await speechEvaluatorRef.current.listenAndEvaluate(
        'I would like to discuss our project.'
      );
      if (result.transcript) {
        if (voiceLoopRef.current) {
          setIsListeningMic(false);
          await handleSendMessage(result.transcript, true);
          return;
        }
        setInputMessage(result.transcript);
        if (soundEnabled) playSound('click');
      }
    } catch (err: any) {
      console.warn('Speech error:', err);
      setIsVoiceLoop(false);
      setErrorBanner(err?.message || 'Mikrofonla səs tanıma mümkün olmadı.');
    } finally {
      setIsListeningMic(false);
    }
  }, [isListeningMic, soundEnabled, handleSendMessage]);

  triggerVoiceTurnRef.current = handleMicInput;

  const handleToggleVoiceLoop = useCallback(() => {
    setIsVoiceLoop((prev) => {
      const next = !prev;
      if (next) {
        setTimeout(() => {
          triggerVoiceTurnRef.current();
        }, 120);
      } else {
        speechEvaluatorRef.current?.stop();
        setIsListeningMic(false);
      }
      return next;
    });
  }, []);

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      {/* Header + Level & Category Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
            <Bot className="w-6 h-6 text-amber-500" />
            <span>Canlı Səviyyəli Dialoq Simulyatoru</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Seçilmiş səviyyə və kateqoriya üzrə hədəf sözləri canlı söhbətdə işlədin, dərhal peşəkar üslub rəyi alın.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* CEFR Level Selector */}
          <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg">
            {(['B1', 'B2', 'C1'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setCefrLevel(lvl)}
                className={`px-2.5 py-1 rounded-md text-xs font-mono font-bold transition-colors ${
                  cefrLevel === lvl
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>

          {/* Category Selector */}
          <select
            value={categoryTag}
            onChange={(e) => {
              setCategoryTag(e.target.value);
              setUsedWordSet([]);
            }}
            className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none"
          >
            {PRESET_WORD_TAGS.map((tag) => (
              <option key={tag} value={tag}>
                Mövzu: {tag}
              </option>
            ))}
          </select>

          {/* Voice-to-Voice Live Conversation Mode */}
          <button
            type="button"
            onClick={handleToggleVoiceLoop}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border whitespace-nowrap shrink-0 transition-colors ${
              isVoiceLoop
                ? 'bg-rose-500 text-white border-rose-400'
                : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/30'
            }`}
          >
            {isVoiceLoop ? <MicOff className="w-3.5 h-3.5" /> : <Radio className="w-3.5 h-3.5" />}
            <span>
              {isVoiceLoop
                ? isListeningMic
                  ? 'Dinləyirəm (Dayandır)'
                  : isAiSpeaking
                  ? 'AI Danışır (Dayandır)'
                  : 'Canlı Səs Aktivdir'
                : 'Canlı Səsli Rejim'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleSelectScenario(selectedScenario)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Yenidən Başlat</span>
          </button>
        </div>
      </div>

      {/* Scenario Selector Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {SCENARIOS.map((sc) => {
          const Icon = sc.icon;
          const isActive = selectedScenario.id === sc.id;
          return (
            <button
              key={sc.id}
              type="button"
              onClick={() => handleSelectScenario(sc)}
              className={`p-3 rounded-xl border text-left transition-colors ${
                isActive
                  ? 'bg-amber-500/15 border-amber-500 text-white'
                  : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              <Icon className={`w-4 h-4 mb-1.5 ${isActive ? 'text-amber-400' : 'text-slate-400'}`} />
              <div className="font-bold text-xs text-white leading-tight">{sc.titleAz}</div>
              <div className="text-[10px] text-slate-400 mt-0.5 truncate">{sc.title}</div>
            </button>
          );
        })}
      </div>

      {/* Active Target Words Mission Strip */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs font-semibold text-slate-300">
          Dialoqda işlətməli olduğunuz hədəf sözlər ({usedWordSet.length}/{missionTargetWords.length} tamamlandı):
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {missionTargetWords.map((w) => {
            const isUsed = usedWordSet.includes(w.word.toLowerCase());
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => speakText(w.word)}
                title={`${w.az} — tələffüzü dinlə`}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs border transition-colors ${
                  isUsed
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 font-bold'
                    : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                {isUsed && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                <span>{w.word}</span>
                <span className="text-slate-500">({w.az})</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Chat Messages Container */}
      <div className="bg-slate-900/90 rounded-2xl border border-slate-800 p-4 sm:p-6 min-h-[400px] max-h-[540px] overflow-y-auto space-y-4">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div className="flex items-start gap-2.5 max-w-[88%]">
              {msg.role === 'assistant' && (
                <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center shrink-0 mt-0.5">
                  <Bot className="w-4 h-4" />
                </div>
              )}

              <div className="space-y-2">
                <div
                  className={`p-4 rounded-2xl text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-amber-500 text-slate-950 font-medium rounded-br-none'
                      : 'bg-slate-800/90 text-white rounded-bl-none border border-slate-700/70'
                  }`}
                >
                  <p>{msg.text}</p>
                </div>

                <div className="flex items-center gap-2 px-1">
                  <button
                    type="button"
                    onClick={() => speakText(msg.text)}
                    className="text-slate-400 hover:text-amber-400 flex items-center gap-1 text-[11px]"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Dinlə</span>
                  </button>
                </div>

                {(msg.feedback || msg.businessUpgrade || msg.fluencyScore !== undefined) && (
                  <div className="p-3.5 rounded-xl bg-slate-950/90 border border-slate-800 text-xs space-y-2">
                    {msg.fluencyScore !== undefined && (
                      <div className="flex items-center justify-between pb-1.5 border-b border-slate-800 font-mono tabular-nums">
                        <span className="text-slate-400">Axıcılıq & Təbiilik Xalı:</span>
                        <span
                          className={`font-extrabold ${
                            msg.fluencyScore >= 85
                              ? 'text-emerald-400'
                              : msg.fluencyScore >= 70
                              ? 'text-amber-400'
                              : 'text-rose-400'
                          }`}
                        >
                          {msg.fluencyScore} / 100
                        </span>
                      </div>
                    )}
                    {msg.feedback && (
                      <div className="space-y-1 text-slate-300">
                        <div className="flex items-center gap-1.5 font-bold text-sky-400">
                          <Lightbulb className="w-3.5 h-3.5" />
                          <span>Üslub və Qrammatika Rəyi:</span>
                        </div>
                        <p>{msg.feedback}</p>
                      </div>
                    )}
                    {msg.grammarTip && (
                      <div className="bg-slate-900/90 rounded-lg px-2.5 py-1.5 text-amber-200/90 border border-slate-800">
                        <strong className="text-amber-400">Mikro-Qrammatika:</strong> {msg.grammarTip}
                      </div>
                    )}
                    {msg.businessUpgrade && (
                      <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2 text-slate-200">
                        <div>
                          <span className="text-emerald-400 font-semibold mr-1.5">
                            {cefrLevel} Peşəkar Alternativ:
                          </span>
                          <span>&quot;{msg.businessUpgrade}&quot;</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => speakText(msg.businessUpgrade || '')}
                          className="text-slate-400 hover:text-white shrink-0"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {msg.suggestedNext && msg.suggestedNext.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-slate-400 font-semibold mr-1">
                      Tövsiyə cavablar:
                    </span>
                    {msg.suggestedNext.map((sug, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => handleSendMessage(sug)}
                        className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs text-left transition-colors"
                      >
                        &quot;{sug}&quot;
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}

        {isLoading && (
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Sparkles className="w-4 h-4 animate-spin text-amber-500" />
            <span>Həmsöhbət cavab hazırlayır...</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {errorBanner && (
        <div className="px-4 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
          {errorBanner}
        </div>
      )}

      {/* Input Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSendMessage();
        }}
        className="flex items-center gap-2 bg-slate-900 p-2 rounded-2xl border border-slate-800"
      >
        <button
          type="button"
          onClick={handleMicInput}
          className={`p-3 rounded-xl transition-colors ${
            isListeningMic
              ? 'bg-rose-500 text-white'
              : 'bg-slate-800 text-slate-300 hover:text-white'
          }`}
          title={isListeningMic ? 'Dinləməni dayandır' : 'Mikrofonla deyin'}
        >
          <Mic className="w-5 h-5" />
        </button>

        <input
          type="text"
          value={inputMessage}
          onChange={(e) => setInputMessage(e.target.value)}
          placeholder={
            isListeningMic
              ? 'Danışın...'
              : 'Hədəf sözləri işlədərək ingiliscə cavabınızı yazın...'
          }
          className="flex-1 bg-transparent px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none"
        />

        <button
          type="submit"
          disabled={!inputMessage.trim() || isLoading}
          className="p-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold transition-colors disabled:opacity-40"
        >
          <Send className="w-5 h-5" />
        </button>
      </form>
    </div>
  );
};
