import type { Tone } from './types';

/** Headlines rotate so the card never turns into wallpaper. */
const PAUSE_LINES: Record<Tone, string[]> = {
  gentle: [
    'Before you dive in, what are you here for?',
    'Quick check: what brings you here?',
    'Take a breath. What do you want from this visit?',
  ],
  cheeky: [
    'Hold up. What are we doing here?',
    'Oh hey. On purpose this time?',
    'Before the feed eats you: why are you here?',
    'Plot check. What is this visit for?',
    'Sure you need to be here? Convince me.',
  ],
  blunt: [
    'State your goal or close the tab.',
    'Why are you here? Be specific.',
    'Name the job. Then do it.',
  ],
};

const REPEAT_LINES: Record<Tone, string[]> = {
  gentle: ['Back again. What is different this time?'],
  cheeky: ['Back again. What changed since last time?', 'This again? What is new since you left?'],
  blunt: ['Third time. What changed?'],
};

const CHECKIN_LINES: Record<Tone, string[]> = {
  gentle: ['Time is up. How did it go?'],
  cheeky: ["Time's up. Did you get it done?", 'Ding. Mission accomplished?'],
  blunt: ["Time's up. Done or not?"],
};

function pick(lines: string[], seed = Date.now()): string {
  return lines[Math.floor(seed / 1000) % lines.length] ?? lines[0] ?? "";
}

export const pauseLine = (tone: Tone, seed?: number) => pick(PAUSE_LINES[tone], seed);
export const repeatLine = (tone: Tone, seed?: number) => pick(REPEAT_LINES[tone], seed);
export const checkinLine = (tone: Tone, seed?: number) => pick(CHECKIN_LINES[tone], seed);

const LOW_EFFORT = [
  'idk',
  'i dont know',
  "i don't know",
  'nothing',
  'just checking',
  'checking',
  'browsing',
  'just browsing',
  'bored',
  'scrolling',
  'just looking',
  'looking',
  'whatever',
  'random',
  'no reason',
  'dunno',
  'fun',
];

/** Returns an error message, or null when the goal is specific enough. */
export function validateGoal(raw: string): string | null {
  const goal = raw.trim().toLowerCase().replace(/[.!?]+$/, '');
  if (!goal) return 'Type a goal first.';
  const words = goal.split(/\s+/).filter(Boolean);
  const padded = ` ${words.join(' ')} `;
  if (LOW_EFFORT.some((p) => padded.includes(` ${p} `)) && words.length < 6) {
    return `Nice try. "${raw.trim()}" isn't a goal. What would done look like?`;
  }
  if (words.length < 3) return 'A bit more, please. What would done look like?';
  return null;
}
