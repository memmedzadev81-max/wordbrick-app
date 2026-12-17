// Audio synthesis & recording utilities

export type SpeechAccent = 'US' | 'UK';
export type SpeechRate = 0.75 | 1.0 | 1.15;

export interface SpeechPreferences {
  accent: SpeechAccent;
  rate: SpeechRate;
}

export const SPEECH_PREFS_KEY = 'wordbrick_speech_prefs_v1';

export function getSpeechPrefs(): SpeechPreferences {
  try {
    const raw = localStorage.getItem(SPEECH_PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SpeechPreferences>;
      const accent: SpeechAccent = parsed.accent === 'UK' ? 'UK' : 'US';
      const rate: SpeechRate =
        parsed.rate === 0.75 || parsed.rate === 1.15 ? parsed.rate : 1.0;
      return { accent, rate };
    }
  } catch {
    // ignore storage errors
  }
  return { accent: 'US', rate: 1.0 };
}

export function setSpeechPrefs(next: Partial<SpeechPreferences>): SpeechPreferences {
  const current = getSpeechPrefs();
  const updated: SpeechPreferences = {
    accent: next.accent === 'UK' || next.accent === 'US' ? next.accent : current.accent,
    rate:
      next.rate === 0.75 || next.rate === 1.0 || next.rate === 1.15
        ? next.rate
        : current.rate,
  };
  try {
    localStorage.setItem(SPEECH_PREFS_KEY, JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent('wordbrick:speech-prefs-updated', { detail: updated }));
  } catch {
    // ignore
  }
  return updated;
}

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

/**
 * Native Web Speech API ilə söz və cümlələri qlobal aksent və sürət seçiminə uyğun səsləndirir
 */
export function speakText(text: string, slow: boolean = false, accent?: SpeechAccent): Promise<void> {
  return new Promise((resolve) => {
    if (!('speechSynthesis' in window)) {
      console.warn('Speech synthesis not supported');
      resolve();
      return;
    }

    const prefs = getSpeechPrefs();
    const resolvedAccent = accent || prefs.accent;
    const baseRate = prefs.rate === 1.15 ? 1.12 : prefs.rate === 0.75 ? 0.75 : 0.98;

    window.speechSynthesis.cancel(); // Stop previous
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = resolvedAccent === 'UK' ? 'en-GB' : 'en-US';
    utterance.rate = slow ? 0.72 : baseRate;
    utterance.pitch = 1.0;

    // Pick best English voice if available
    const voices = window.speechSynthesis.getVoices();
    const targetLangPrefix = resolvedAccent === 'UK' ? 'en-GB' : 'en-US';
    const preferredVoice =
      voices.find(
        (v) =>
          v.lang.startsWith(targetLangPrefix) &&
          (v.name.includes('Google') ||
            v.name.includes('Natural') ||
            v.name.includes('Samantha') ||
            v.name.includes('Daniel') ||
            v.name.includes('Libby'))
      ) ||
      voices.find((v) => v.lang.startsWith(targetLangPrefix)) ||
      voices.find((v) => v.lang.startsWith('en'));

    if (preferredVoice) {
      utterance.voice = preferredVoice;
    }

    utterance.onend = () => resolve();
    utterance.onerror = () => resolve();

    window.speechSynthesis.speak(utterance);
  });
}

/**
 * Web Audio API ilə səs effektləri (Chime, Wrong, Flip, Victory)
 */
export function playSound(type: 'correct' | 'wrong' | 'flip' | 'fanfare' | 'click') {
  try {
    const ctx = getAudioContext();
    const now = ctx.currentTime;

    if (type === 'correct') {
      // Pleasant double chime (C6 - G6)
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, now); // C5
      osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.12); // G5
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.35);
    } else if (type === 'wrong') {
      // Gentle low thud
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.25);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.28);
    } else if (type === 'flip') {
      // Soft card swoosh
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(400, now);
      osc.frequency.exponentialRampToValueAtTime(600, now + 0.08);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
    } else if (type === 'click') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(800, now);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.05);
    } else if (type === 'fanfare') {
      // Triad celebration
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.09);
        gain.gain.setValueAtTime(0.15, now + i * 0.09);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.35);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.09);
        osc.stop(now + i * 0.09 + 0.35);
      });
    }
  } catch (err) {
    console.debug('Audio effect muted or blocked:', err);
  }
}

/**
 * İstifadəçinin səsini mikrofonla yazması üçün Recorder sinfi
 */
export class VoiceRecorder {
  private mediaRecorder: MediaRecorder | null = null;
  private audioChunks: Blob[] = [];
  public audioUrl: string | null = null;

  async start(): Promise<boolean> {
    try {
      this.audioChunks = [];
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.mediaRecorder = new MediaRecorder(stream);

      this.mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          this.audioChunks.push(event.data);
        }
      };

      this.mediaRecorder.start();
      return true;
    } catch (err) {
      console.error('Mikrofon icazəsi xətası:', err);
      return false;
    }
  }

  stop(): Promise<string> {
    return new Promise((resolve) => {
      if (!this.mediaRecorder) {
        resolve('');
        return;
      }

      this.mediaRecorder.onstop = () => {
        const audioBlob = new Blob(this.audioChunks, { type: 'audio/webm' });
        if (this.audioUrl) {
          URL.revokeObjectURL(this.audioUrl);
        }
        this.audioUrl = URL.createObjectURL(audioBlob);
        
        // Stop stream tracks
        this.mediaRecorder?.stream.getTracks().forEach((track) => track.stop());
        resolve(this.audioUrl);
      };

      this.mediaRecorder.stop();
    });
  }

  cleanup() {
    if (this.audioUrl) {
      URL.revokeObjectURL(this.audioUrl);
      this.audioUrl = null;
    }
  }
}
