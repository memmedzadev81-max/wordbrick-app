/**
 * Telefon proqramında (APK) səsləndirmə.
 *
 * Android WebView brauzerin "speechSynthesis" funksiyasını dəstəkləmir — sözlər səslənmir.
 * Bu fayl window.speechSynthesis-i Android-in öz səsləndirmə xidməti (TextToSpeech) ilə əvəz edir.
 * Beləliklə tətbiqin qalan kodu dəyişmədən işləyir.
 */
import { TextToSpeech } from '@capacitor-community/text-to-speech';

type UtteranceLike = {
  text: string;
  lang?: string;
  rate?: number;
  pitch?: number;
  volume?: number;
  onstart?: ((ev: any) => void) | null;
  onend?: ((ev: any) => void) | null;
  onerror?: ((ev: any) => void) | null;
};

// WebView-da SpeechSynthesisUtterance olmaya bilər — sadə əvəzedici sinif
class SimpleUtterance {
  text: string;
  lang = 'en-US';
  rate = 1;
  pitch = 1;
  volume = 1;
  voice: unknown = null;
  onstart: ((ev: any) => void) | null = null;
  onend: ((ev: any) => void) | null = null;
  onerror: ((ev: any) => void) | null = null;
  onboundary: ((ev: any) => void) | null = null;
  constructor(text = '') {
    this.text = text;
  }
  addEventListener(type: string, fn: (ev: any) => void) {
    (this as any)['on' + type] = fn;
  }
  removeEventListener() {}
}

export function installNativeSpeech() {
  let speaking = false;
  // Hər yeni səsləndirmə əvvəlkini dayandırır; köhnə nəticələr nəzərə alınmasın deyə sayğac
  let current = 0;

  const synth = {
    get speaking() {
      return speaking;
    },
    pending: false,
    paused: false,
    onvoiceschanged: null,
    getVoices: () => [],
    addEventListener() {},
    removeEventListener() {},
    pause() {},
    resume() {},
    cancel() {
      current++;
      speaking = false;
      void TextToSpeech.stop().catch(() => {});
    },
    speak(u: UtteranceLike) {
      const id = ++current;
      speaking = true;
      u.onstart?.({ type: 'start', utterance: u });
      TextToSpeech.speak({
        text: u.text || '',
        lang: u.lang || 'en-US',
        // Brauzer və Android sürət şkalası təxminən eynidir (1 = normal)
        rate: typeof u.rate === 'number' ? u.rate : 1,
        pitch: typeof u.pitch === 'number' ? u.pitch : 1,
        volume: typeof u.volume === 'number' ? u.volume : 1,
      })
        .then(() => {
          if (id === current) speaking = false;
          u.onend?.({ type: 'end', utterance: u });
        })
        .catch((err: unknown) => {
          if (id === current) speaking = false;
          console.warn('Səsləndirmə xətası:', err);
          u.onerror?.({ type: 'error', error: String(err), utterance: u });
        });
    },
  };

  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true, writable: true });
  if (typeof (window as any).SpeechSynthesisUtterance !== 'function') {
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      value: SimpleUtterance,
      configurable: true,
      writable: true,
    });
  }
}
