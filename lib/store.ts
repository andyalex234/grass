import { browser } from 'wxt/browser';
import { DEFAULT_TEMPLATES } from './prompts';
import type { Category, Extension, Outcome, Session, Settings } from './types';

export const DEFAULT_SETTINGS: Settings = {
  flaggedSites: [
    'youtube.com',
    'reddit.com',
    'x.com',
    'twitter.com',
    'instagram.com',
    'tiktok.com',
    'facebook.com',
    'linkedin.com',
    'news.ycombinator.com',
  ],
  graceMinutes: 1,
  repeatWindowMin: 60,
  repeatThreshold: 3,
  showHistory: true,
  tone: 'cheeky',
  defaultAssistant: 'claude',
  templates: DEFAULT_TEMPLATES,
};

/** A session whose page hasn't reported in this long is treated as left. */
export const STALE_MS = 3 * 60_000;

const local = () => browser.storage.local;

export function siteFromUrl(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    return normalizeSite(u.hostname);
  } catch {
    return null;
  }
}

export function normalizeSite(raw: string): string {
  let s = raw.trim().toLowerCase();
  s = (s.replace(/^[a-z]+:\/\//, '').split('/')[0] ?? '').split(':')[0] ?? '';
  return s.replace(/^www\./, '').replace(/^m\./, '');
}

/** Returns the flagged entry that matches this host (subdomains included), or null. */
export function matchFlagged(site: string, flagged: string[]): string | null {
  return flagged.find((f) => site === f || site.endsWith(`.${f}`)) ?? null;
}

export async function getSettings(): Promise<Settings> {
  const { settings } = await local().get('settings');
  const saved = (settings ?? {}) as Partial<Settings>;
  return {
    ...DEFAULT_SETTINGS,
    ...saved,
    templates: { ...DEFAULT_SETTINGS.templates, ...(saved.templates ?? {}) },
  };
}

export async function saveSettings(patch: Partial<Settings>): Promise<Settings> {
  const next = { ...(await getSettings()), ...patch };
  await local().set({ settings: next });
  return next;
}

/** Each session lives under its own key, so the page, popup and dashboard never overwrite each other's writes. */
export const SESSION_PREFIX = 'session:';
export const sessionKey = (id: string) => `${SESSION_PREFIX}${id}`;

async function readRaw(): Promise<Session[]> {
  const all = await local().get(null);
  return Object.entries(all)
    .filter(([k]) => k.startsWith(SESSION_PREFIX))
    .map(([, v]) => v as Session);
}

/** Closes sessions whose tab stopped reporting. Pure, so it can be tested. */
export function sweepStale(sessions: Session[], now = Date.now()): Session[] {
  const changed: Session[] = [];
  for (const s of sessions) {
    if (!s.outcome && now - s.lastTickAt > STALE_MS) {
      s.outcome = 'abandoned';
      s.endedAt = s.lastTickAt;
      changed.push(s);
    }
  }
  return changed;
}

export async function getSessions(): Promise<Session[]> {
  const sessions = await readRaw();
  const changed = sweepStale(sessions);
  if (changed.length) await local().set(Object.fromEntries(changed.map((s) => [sessionKey(s.id), s])));
  return sessions;
}

export async function startSession(input: {
  site: string;
  goal: string;
  category: Category;
  estimateMin: number;
}): Promise<Session> {
  const now = Date.now();
  const session: Session = {
    id: crypto.randomUUID(),
    ...input,
    goal: input.goal.trim(),
    startedAt: now,
    lastTickAt: now,
    activeMs: 0,
    extensions: [],
  };
  await local().set({ [sessionKey(session.id)]: session });
  return session;
}

/** Serializes read-modify-write cycles inside one extension context. */
let chain: Promise<unknown> = Promise.resolve();
export function updateSession(id: string, fn: (s: Session) => void): Promise<Session | null> {
  const run = chain.then(async () => {
    const key = sessionKey(id);
    const s = (await local().get(key))[key] as Session | undefined;
    if (!s) return null;
    fn(s);
    await local().set({ [key]: s });
    return { ...s };
  });
  chain = run.catch(() => undefined);
  return run;
}

export const tickSession = (id: string, activeMs: number) =>
  updateSession(id, (s) => {
    // Never reopen a session the popup or dashboard already closed.
    if (s.outcome && s.outcome !== 'abandoned') return;
    s.activeMs = Math.max(s.activeMs, activeMs);
    s.lastTickAt = Date.now();
    // A tab that came back after being marked as left is live again.
    if (s.outcome === 'abandoned') {
      s.outcome = undefined;
      s.endedAt = undefined;
    }
  });

export const extendSession = (id: string, ext: Omit<Extension, 'at'>) =>
  updateSession(id, (s) => {
    s.extensions.push({ ...ext, at: Date.now() });
    s.lastTickAt = Date.now();
  });

export const endSession = (id: string, outcome: Outcome, extra?: Partial<Session>) =>
  updateSession(id, (s) => {
    Object.assign(s, extra);
    s.outcome = outcome;
    s.endedAt = Date.now();
    s.lastTickAt = s.endedAt;
  });

/** Minutes the session is allowed before the check-in, extensions included. */
export const allowedMin = (s: Session) => s.estimateMin + s.extensions.reduce((n, e) => n + e.min, 0);

export async function clearHistory(): Promise<void> {
  const keys = Object.keys(await local().get(null)).filter((k) => k.startsWith(SESSION_PREFIX));
  await local().remove(keys);
}

export async function exportJson(): Promise<string> {
  const [settings, sessions] = await Promise.all([getSettings(), readRaw()]);
  return JSON.stringify({ exportedAt: new Date().toISOString(), settings, sessions }, null, 2);
}
