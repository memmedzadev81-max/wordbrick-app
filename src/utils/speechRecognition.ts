// Web Speech Recognition & Pronunciation Assessment

export interface PronunciationResult {
  transcript: string;
  accuracy: number; // 0 to 100
  matchedTokens: {
    targetWord: string;
    spokenWord?: string;
    matched: boolean;
  }[];
  feedbackMessage: string;
}

import { getSpeechPrefs } from './audio';

export class SpeechEvaluator {
  private recognition: any = null;
  public isSupported: boolean = false;

  constructor() {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRec) {
      this.recognition = new SpeechRec();
      this.recognition.continuous = false;
      this.recognition.interimResults = false;
      this.recognition.lang = getSpeechPrefs().accent === 'UK' ? 'en-GB' : 'en-US';
      this.isSupported = true;
    }
  }

  listenAndEvaluate(targetSentence: string): Promise<PronunciationResult> {
    return new Promise((resolve, reject) => {
      if (!this.recognition) {
        reject(new Error('Brauzeriniz nitqi tanıma texnologiyasını (SpeechRecognition) dəstəkləmir. Chrome və ya Edge istifadə edin.'));
        return;
      }

      this.recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript || '';
        const evaluated = this.compareSentences(targetSentence, transcript);
        resolve(evaluated);
      };

      this.recognition.onerror = (err: any) => {
        reject(err);
      };

      try {
        this.recognition.start();
      } catch (e) {
        reject(e);
      }
    });
  }

  stop() {
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch (e) {}
    }
  }

  private cleanWord(w: string): string {
    return w.toLowerCase().replace(/[^a-z0-9]/g, '');
  }

  compareSentences(target: string, spoken: string): PronunciationResult {
    const targetWords = target.trim().split(/\s+/).filter(Boolean);
    const spokenWords = spoken.trim().split(/\s+/).filter(Boolean);

    let matchCount = 0;
    const matchedTokens: PronunciationResult['matchedTokens'] = [];

    targetWords.forEach((tw) => {
      const cleanTarget = this.cleanWord(tw);
      const foundIdx = spokenWords.findIndex((sw) => this.cleanWord(sw) === cleanTarget);

      if (foundIdx !== -1) {
        matchCount++;
        matchedTokens.push({
          targetWord: tw,
          spokenWord: spokenWords[foundIdx],
          matched: true,
        });
        // Remove so duplicate words don't match same spoken word twice
        spokenWords.splice(foundIdx, 1);
      } else {
        matchedTokens.push({
          targetWord: tw,
          matched: false,
        });
      }
    });

    const accuracy = targetWords.length > 0 ? Math.round((matchCount / targetWords.length) * 100) : 0;

    let feedbackMessage = '';
    if (accuracy >= 90) {
      feedbackMessage = 'Mükəmməl tələffüz! Sözlərin vurğusu və axıcılığı native səviyyəsindədir.';
    } else if (accuracy >= 70) {
      feedbackMessage = 'Çox yaxşı nəticə! Bir neçə sözü daha aydın deməyə çalışın.';
    } else if (accuracy >= 50) {
      feedbackMessage = 'Yaxşı cəhd. Cümləni yavaş sürətlə dinləyib yenidən kölgələyin.';
    } else {
      feedbackMessage = 'Tələffüz fərqlidir. Əvvəlcə 0.7x sürətlə dinləyin və birlikdə təkrar edin.';
    }

    return {
      transcript: spoken,
      accuracy,
      matchedTokens,
      feedbackMessage,
    };
  }
}
