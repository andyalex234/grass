export type Category = 'research' | 'catch_up' | 'task' | 'leisure';
export type Outcome = 'done' | 'drifted' | 'delegated' | 'abandoned';
export type Assistant = 'claude' | 'chatgpt' | 'gemini';
export type HandoffTarget = Assistant | 'copy';
export type Tone = 'gentle' | 'cheeky' | 'blunt';

export interface Extension {
  reason: string;
  min: number;
  at: number;
}

export interface Session {
  id: string;
  site: string;
  goal: string;
  category: Category;
  estimateMin: number;
  startedAt: number;
  /** Last time the page reported progress. Used to close sessions whose tab went away. */
  lastTickAt: number;
  endedAt?: number;
  /** Only time the tab was visible and focused. */
  activeMs: number;
  extensions: Extension[];
  outcome?: Outcome;
  handoff?: { target: HandoffTarget; prompt: string };
}

export interface Settings {
  flaggedSites: string[];
  graceMinutes: number;
  repeatWindowMin: number;
  /** Visits to one site inside the window that trigger the harder question (counts this one). */
  repeatThreshold: number;
  showHistory: boolean;
  tone: Tone;
  defaultAssistant: Assistant;
  templates: Record<'research' | 'catch_up', string>;
}

export const DELEGABLE: Category[] = ['research', 'catch_up'];

export const CATEGORY_LABEL: Record<Category, string> = {
  research: 'Find something',
  catch_up: 'Catch up on news',
  task: 'Do a task',
  leisure: 'Unwind, honestly',
};

export const OUTCOME_LABEL: Record<Outcome, string> = {
  done: 'Done',
  drifted: 'Drifted',
  delegated: 'Handed off',
  abandoned: 'Left',
};

export const ASSISTANT_LABEL: Record<Assistant, string> = {
  claude: 'Claude',
  chatgpt: 'ChatGPT',
  gemini: 'Gemini',
};
