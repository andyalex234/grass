import { describe, expect, it, vi } from 'vitest';

vi.mock('wxt/browser', () => ({ browser: {} }));

import { validateGoal } from './copy';
import { fmtClock, fmtMin, ordinal } from './format';
import { buildPrompt, DEFAULT_TEMPLATES, handoffUrl } from './prompts';
import { dailyRatios, handoffStats, inRange, onTimeRate, perSite, ratio, recentOnSite, siteHistory, timeSplit } from './stats';
import { matchFlagged, normalizeSite, siteFromUrl, STALE_MS, sweepStale } from './store';
import type { Session } from './types';

const NOW = new Date('2026-12-13T15:00:00').getTime();
const MIN = 60_000;

function s(p: Partial<Session> & { estimateMin: number; actual?: number }): Session {
  const { actual = 0, ...rest } = p;
  return {
    id: Math.random().toString(36),
    site: 'youtube.com',
    goal: 'find a good talk on spaced repetition',
    category: 'research',
    startedAt: NOW - 30 * MIN,
    lastTickAt: NOW,
    activeMs: actual * MIN,
    extensions: [],
    outcome: 'done',
    ...rest,
  };
}

describe('validateGoal', () => {
  it('rejects empty and vague goals', () => {
    expect(validateGoal('')).toMatch(/Type a goal/);
    expect(validateGoal('idk')).toMatch(/isn't a goal/);
    expect(validateGoal('idk just checking')).toMatch(/isn't a goal/);
    expect(validateGoal('Just browsing.')).toMatch(/isn't a goal/);
    expect(validateGoal('watch video')).toMatch(/A bit more/);
  });
  it('accepts specific goals, even with words that contain vague ones', () => {
    expect(validateGoal('Find a good talk on spaced repetition')).toBeNull();
    expect(validateGoal('read the function docs for useEffect')).toBeNull();
    expect(validateGoal('looking for a recipe for dinner tonight')).toBeNull();
  });
});

describe('sites', () => {
  it('normalizes hosts', () => {
    expect(siteFromUrl('https://www.youtube.com/watch?v=1')).toBe('youtube.com');
    expect(siteFromUrl('https://m.reddit.com/r/x')).toBe('reddit.com');
    expect(siteFromUrl('chrome://extensions')).toBeNull();
    expect(normalizeSite(' HTTPS://Instagram.com/foo ')).toBe('instagram.com');
  });
  it('matches subdomains but not lookalikes', () => {
    const flagged = ['reddit.com', 'x.com'];
    expect(matchFlagged('old.reddit.com', flagged)).toBe('reddit.com');
    expect(matchFlagged('x.com', flagged)).toBe('x.com');
    expect(matchFlagged('notreddit.com', flagged)).toBeNull();
    expect(matchFlagged('box.com', flagged)).toBeNull();
  });
});

describe('sweepStale', () => {
  it('closes sessions whose tab stopped reporting', () => {
    const live = s({ estimateMin: 5, outcome: undefined, lastTickAt: NOW - 10_000 });
    const gone = s({ estimateMin: 5, outcome: undefined, lastTickAt: NOW - STALE_MS - 1 });
    expect(sweepStale([live, gone], NOW)).toEqual([gone]);
    expect(live.outcome).toBeUndefined();
    expect(gone.outcome).toBe('abandoned');
    expect(gone.endedAt).toBe(gone.lastTickAt);
  });
});

describe('stats', () => {
  const list = [
    s({ estimateMin: 5, actual: 10 }),
    s({ estimateMin: 10, actual: 5 }),
    s({ estimateMin: 5, outcome: 'delegated' }),
    s({ estimateMin: 5, actual: 15, outcome: 'drifted', site: 'reddit.com' }),
  ];

  it('ratio ignores handoffs', () => {
    expect(ratio(list)).toBeCloseTo(30 / 20);
    expect(ratio([])).toBeNull();
  });
  it('on-time rate uses grace', () => {
    expect(onTimeRate(list, 1)).toBeCloseTo(1 / 3);
  });
  it('splits planned and overrun time', () => {
    expect(timeSplit(list)).toEqual({ total: 30, planned: 15, over: 15 });
  });
  it('counts handoffs and saved time', () => {
    expect(handoffStats(list)).toEqual({ count: 1, savedMin: 4 });
  });
  it('groups by site, busiest first', () => {
    const rows = perSite(list);
    expect(rows[0]!.site).toBe('youtube.com');
    expect(rows[0]!.visits).toBe(3);
    expect(rows[1]!.ratio).toBe(3);
  });
  it('summarizes recent history for a site', () => {
    expect(siteHistory(list, 'youtube.com')).toEqual({ count: 2, plannedMin: 15, actualMin: 15 });
  });
  it('finds repeat visits inside the window', () => {
    const old = s({ estimateMin: 5, startedAt: NOW - 90 * MIN });
    expect(recentOnSite([...list, old], 'youtube.com', 60, NOW)).toHaveLength(3);
  });
  it('filters ranges and daily buckets', () => {
    const lastWeek = s({ estimateMin: 5, actual: 5, startedAt: NOW - 8 * 86_400_000 });
    expect(inRange([...list, lastWeek], 'week', NOW)).toHaveLength(4);
    expect(inRange([...list, lastWeek], 'week', NOW, 1)).toHaveLength(1);
    const days = dailyRatios(list, 7, NOW);
    expect(days).toHaveLength(7);
    expect(days[6]!.isToday).toBe(true);
    expect(days[6]!.ratio).toBeCloseTo(1.5);
    expect(days[0]!.ratio).toBeNull();
  });
});

describe('prompts', () => {
  it('fills the template', () => {
    const p = buildPrompt(DEFAULT_TEMPLATES, 'research', ' find a talk ', 'youtube.com');
    expect(p).toContain('search youtube.com to: "find a talk"');
    expect(p).not.toContain('{');
  });
  it('builds handoff links', () => {
    expect(handoffUrl('claude', 'a b&c')).toBe('https://claude.ai/new?q=a%20b%26c');
    expect(handoffUrl('chatgpt', 'x')).toBe('https://chatgpt.com/?q=x');
    expect(handoffUrl('gemini', 'x')).toBe('https://gemini.google.com/app');
  });
});

describe('format', () => {
  it('formats durations', () => {
    expect(fmtMin(7)).toBe('7 m');
    expect(fmtMin(130)).toBe('2 h 10 m');
    expect(fmtClock(192_000)).toBe('3:12');
    expect(ordinal(1)).toBe('1st');
    expect(ordinal(3)).toBe('3rd');
    expect(ordinal(11)).toBe('11th');
    expect(ordinal(22)).toBe('22nd');
  });
});
