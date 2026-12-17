import React, { useState, useMemo, useCallback } from 'react';
import {
  PenTool,
  Sparkles,
  CheckCircle2,
  Loader2,
  Volume2,
  Lightbulb,
  AlertCircle,
} from 'lucide-react';
import { WordItem } from '../types';
import { WRITING_PROMPTS, WritingPromptTask } from '../data/writingPrompts';
import { speakText, playSound } from '../utils/audio';
import { addXP } from '../utils/gamification';
import { recordStudyActivity } from '../utils/activityTracker';

interface WritingLabViewProps {
  words: WordItem[];
  soundEnabled: boolean;
  onXpEarned?: (amount: number) => void;
}

interface WritingEvalResult {
  overallScore: number;
  cefrBand: string;
  grammarScore: number;
  vocabularyScore: number;
  coherenceScore: number;
  toneScore: number;
  correctedText: string;
  upgradedText: string;
  summaryAz: string;
  improvements: Array<{
    original: string;
    suggestion: string;
    reasonAz: string;
  }>;
  usedTargetWords: string[];
}

const CONNECTORS = ['However,', 'Moreover,', 'Consequently,', 'Nevertheless,', 'In addition,', 'For instance,'];

export const WritingLabView: React.FC<WritingLabViewProps> = ({
  words: _words,
  soundEnabled,
  onXpEarned,
}) => {
  const [selectedPromptId, setSelectedPromptId] = useState<string>(WRITING_PROMPTS[0].id);
  const [draft, setDraft] = useState<string>('');
  const [showStarter, setShowStarter] = useState<boolean>(false);
  const [isEvaluating, setIsEvaluating] = useState<boolean>(false);
  const [evalError, setEvalError] = useState<string | null>(null);
  const [evalResult, setEvalResult] = useState<WritingEvalResult | null>(null);

  const activePrompt: WritingPromptTask = useMemo(() => {
    return WRITING_PROMPTS.find((p) => p.id === selectedPromptId) || WRITING_PROMPTS[0];
  }, [selectedPromptId]);

  const wordCount = useMemo(() => {
    const trimmed = draft.trim();
    return trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0;
  }, [draft]);

  const handleInsertSnippet = useCallback((snippet: string) => {
    setDraft((prev) => {
      const sep = prev && !prev.endsWith(' ') && !prev.endsWith('\n') ? ' ' : '';
      return `${prev}${sep}${snippet}`;
    });
  }, []);

  const handleSubmitWriting = useCallback(async () => {
    if (draft.trim().length < 15 || isEvaluating) return;
    setIsEvaluating(true);
    setEvalError(null);
    try {
      const res = await fetch('/api/gemini/writing-lab', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          promptTitle: activePrompt.titleAz,
          taskCategory: activePrompt.category,
          text: draft.trim(),
          targetWords: activePrompt.targetWords,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Yazı yoxlanıla bilmədi');
      }
      setEvalResult(data);
      if (soundEnabled) playSound('correct');
      addXP(35);
      recordStudyActivity({ wordsStudied: 3, xpEarned: 35 });
      onXpEarned?.(35);
    } catch (err: any) {
      setEvalError(err.message || 'Server xətası baş verdi');
      if (soundEnabled) playSound('wrong');
    } finally {
      setIsEvaluating(false);
    }
  }, [draft, isEvaluating, activePrompt, soundEnabled, onXpEarned]);

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white flex items-center gap-2.5">
          <PenTool className="w-7 h-7 text-amber-400" />
          <span>İşgüzar E-poçt & IELTS Yazı Emalatxanası</span>
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Real işgüzar e-poçt və ya IELTS abzası yazın; qrammatika, üslub tonu, lüğət zənginliyi və bağlayıcılar üzrə ekspert rəyi alın.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Task Selector & Checklist */}
        <div className="lg:col-span-4 space-y-3">
          {WRITING_PROMPTS.map((task) => {
            const active = task.id === activePrompt.id;
            return (
              <button
                key={task.id}
                type="button"
                onClick={() => {
                  setSelectedPromptId(task.id);
                  setEvalResult(null);
                  setEvalError(null);
                  setShowStarter(false);
                }}
                className={`w-full text-left p-4 rounded-2xl border transition-all ${
                  active
                    ? 'bg-slate-800 border-amber-500/60'
                    : 'bg-slate-900 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="text-xs text-amber-400 font-semibold mb-1">
                  {task.category} · CEFR {task.level}
                </div>
                <div className="text-sm font-bold text-white">{task.titleAz}</div>
                <div className="text-xs text-slate-400 mt-1">Min. {task.minWords} söz</div>
              </button>
            );
          })}
        </div>

        {/* Right: Editor & Evaluation Stage */}
        <div className="lg:col-span-8 space-y-5">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="space-y-1.5">
              <div className="text-xs text-amber-400 font-semibold">
                {activePrompt.category} · {activePrompt.level}
              </div>
              <h2 className="text-xl font-extrabold text-white">{activePrompt.titleAz}</h2>
              <p className="text-sm text-slate-300 leading-relaxed">{activePrompt.scenarioAz}</p>
            </div>

            {/* Checklist */}
            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5 text-xs">
              <div className="font-bold text-slate-200">Tapşırıq Tələbləri:</div>
              {activePrompt.checklistAz.map((item, idx) => (
                <div key={idx} className="text-slate-400 flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>{item}</span>
                </div>
              ))}
            </div>

            {/* Clickable Target Words & Connectors */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-slate-400 font-semibold">Hədəf sözlər (kliklə əlavə et):</span>
                {activePrompt.targetWords.map((tw) => {
                  const used = draft.toLowerCase().includes(tw.toLowerCase());
                  return (
                    <button
                      key={tw}
                      type="button"
                      onClick={() => handleInsertSnippet(tw)}
                      className={`px-2.5 py-1 rounded-lg font-bold border transition-colors ${
                        used
                          ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                          : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-amber-300'
                      }`}
                    >
                      {used ? `✓ ${tw}` : `+ ${tw}`}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-slate-500">Bağlayıcılar:</span>
                {CONNECTORS.map((conn) => (
                  <button
                    key={conn}
                    type="button"
                    onClick={() => handleInsertSnippet(conn)}
                    className="px-2 py-0.5 rounded bg-slate-800/80 hover:bg-slate-700 text-slate-300 font-medium"
                  >
                    {conn}
                  </button>
                ))}
              </div>
            </div>

            {/* Textarea */}
            <div className="space-y-2">
              <textarea
                rows={7}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="İngilis dilində e-poçt və ya abzasınızı buraya yazın..."
                className="w-full p-4 rounded-xl bg-slate-950 border border-slate-700 text-slate-100 text-sm leading-relaxed focus:outline-none focus:border-amber-500"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-mono text-slate-400 tabular-nums">
                  Söz sayı: <strong className="text-white">{wordCount}</strong> / min. {activePrompt.minWords}
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowStarter((v) => !v)}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold inline-flex items-center gap-1.5"
                  >
                    <Lightbulb className="w-3.5 h-3.5 text-amber-400" />
                    <span>Başlanğıc Nümunə</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleSubmitWriting}
                    disabled={draft.trim().length < 15 || isEvaluating}
                    className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-extrabold inline-flex items-center gap-1.5"
                  >
                    {isEvaluating ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Qiymətləndirilir...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>AI ilə Yoxla & Qiymətləndir</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {showStarter && (
              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300 flex items-center justify-between gap-3">
                <span className="italic">{activePrompt.sampleStarter}</span>
                <button
                  type="button"
                  onClick={() => setDraft(activePrompt.sampleStarter)}
                  className="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 font-bold shrink-0 hover:bg-amber-500/30"
                >
                  Köçür
                </button>
              </div>
            )}

            {evalError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{evalError}</span>
              </div>
            )}
          </div>

          {/* Rubric Evaluation Card */}
          {evalResult && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800">
                <div>
                  <div className="text-xs text-slate-400">Ümumi Ekspert Qiyməti</div>
                  <div className="text-3xl font-black text-amber-400 tabular-nums">
                    {evalResult.overallScore}/100 · CEFR {evalResult.cefrBand}
                  </div>
                </div>
                <p className="text-xs sm:text-sm text-slate-200 max-w-lg">{evalResult.summaryAz}</p>
              </div>

              {/* 4 Rubric Meters */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'Qrammatika', val: evalResult.grammarScore },
                  { label: 'Lüğət Zənginliyi', val: evalResult.vocabularyScore },
                  { label: 'Bağlılıq (Coherence)', val: evalResult.coherenceScore },
                  { label: 'Üslub Tonu', val: evalResult.toneScore },
                ].map((m) => (
                  <div
                    key={m.label}
                    className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5"
                  >
                    <div className="text-[11px] text-slate-400">{m.label}</div>
                    <div className="text-lg font-extrabold text-white tabular-nums">{m.val}%</div>
                    <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-500"
                        style={{ width: `${Math.min(100, Math.max(0, m.val))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Upgraded Model Version */}
              <div className="p-4 rounded-xl bg-slate-950 border border-emerald-500/30 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-400">
                    Təkmilləşdirilmiş Peşəkar Versiya
                  </span>
                  <button
                    type="button"
                    onClick={() => speakText(evalResult.upgradedText, false)}
                    className="inline-flex items-center gap-1 text-xs text-amber-400 hover:text-amber-300 font-semibold"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Dinlə</span>
                  </button>
                </div>
                <p className="text-sm text-slate-100 leading-relaxed">{evalResult.upgradedText}</p>
              </div>

              {/* Concrete Line Corrections */}
              {Array.isArray(evalResult.improvements) && evalResult.improvements.length > 0 && (
                <div className="space-y-2.5">
                  <div className="text-xs font-bold text-slate-300">Konkret Düzəliş Tövsiyələri</div>
                  {evalResult.improvements.map((imp, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-xs space-y-1"
                    >
                      <div className="text-rose-300 line-through">{imp.original}</div>
                      <div className="text-emerald-300 font-semibold">→ {imp.suggestion}</div>
                      <div className="text-slate-400">{imp.reasonAz}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
