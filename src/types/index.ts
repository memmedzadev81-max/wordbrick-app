export interface WordExample {
  en: string;
  az: string;
  context: string;
  source?: 'builtin' | 'ai' | 'user' | 'dictionary';
}

export interface WordFamilyForms {
  noun?: string;
  verb?: string;
  adj?: string;
  adv?: string;
}

export interface WordItem {
  id: number;
  word: string;
  az: string;
  example: string;
  example_az: string;
  box: number; // Leitner box 1 to 5
  next_review: string; // YYYY-MM-DD
  correct: number;
  wrong: number;
  phonetic?: string;
  partOfSpeech?: 'noun' | 'verb' | 'adj' | 'adv' | 'phrase' | 'idiom';
  level?: 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'Analitika' | 'İT' | 'Biznes';
  category?: string;
  tags?: string[];
  image?: string;
  favorite?: boolean;
  examples?: WordExample[];
  collocations?: string[];
  synonyms?: string[];
  mnemonic?: string;
  wordFamily?: WordFamilyForms;
  grammarNote?: string;
}

export type LearningMode = 
  | 'autopilot'
  | 'cards'
  | 'sentences'
  | 'reader'
  | 'audio'
  | 'arena'
  | 'clinic'
  | 'writing'
  | 'roots'
  | 'importer'
  | 'studio'
  | 'bricks'
  | 'shadowing'
  | 'quiz'
  | 'blitz'
  | 'roleplay'
  | 'placement'
  | 'roadmap'
  | 'dictionary'
  | 'dashboard';

export interface BrickValidationResult {
  valid: boolean;
  messages: string[];
}

export interface ShadowingState {
  step: 1 | 2 | 3; // 1: Yavaş dinlə, 2: Birlikdə oxu, 3: Tək de
  repetitionsCompleted: number; // 0 to 3
}

export interface QuizQuestion {
  word: WordItem;
  options: string[];
  correctAnswer: string;
  type: 'multiple_choice' | 'listening' | 'unscramble';
}

export interface DailyGoal {
  targetCount: number;
  completedCount: number;
  streakDays: number;
  lastActiveDate: string;
}
