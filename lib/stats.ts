import type { Session } from './types';

const DAY = 86_400_000;

export const actualMin = (s: Session) => s.activeMs / 60_000;

/** Sessions where you browsed yourself (handoffs have no "actual" time to compare). */
const timed = (list: Session[]) => list.filter((s) => s.outcome && s.outcome !== 'delegated');

export function startOfDay(t: number): number {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export type Range = 'week' | 'month' | 'all';
export const RANGE_DAYS: Record<Range, number | null> = { week: 7, month: 30, all: null };

export function inRange(list: Session[], range: Range, now = Date.now(), offsetPeriods = 0): Session[] {
  const days = RANGE_DAYS[range];
  if (days === null) return offsetPeriods === 0 ? list : [];
  const end = startOfDay(now) + DAY - offsetPeriods * days * DAY;
  const start = end - days * DAY;
  return list.filter((s) => s.startedAt >= start && s.startedAt < end);
}

/** Time spent divided by time planned. 1 means you stayed exactly as long as you said. */
export function ratio(list: Session[]): number | null {
  const t = timed(list);
  const est = t.reduce((n, s) => n + s.estimateMin, 0);
  if (!est) return null;
  return t.reduce((n, s) => n + actualMin(s), 0) / est;
}

export function dailyRatios(list: Session[], days = 7, now = Date.now()) {
  const today = startOfDay(now);
  return Array.from({ length: days }, (_, i) => {
    const start = today - (days - 1 - i) * DAY;
    const day = list.filter((s) => s.startedAt >= start && s.startedAt < start + DAY);
    return { start, ratio: ratio(day), isToday: i === days - 1 };
  });
}

export function onTimeRate(list: Session[], graceMin: number): number | null {
  const t = timed(list);
  if (!t.length) return null;
  const ok = t.filter((s) => actualMin(s) <= s.estimateMin + graceMin).length;
  return ok / t.length;
}

export function timeSplit(list: Session[]) {
  let planned = 0;
  let over = 0;
  for (const s of list) {
    const a = actualMin(s);
    planned += Math.min(a, s.estimateMin);
    over += Math.max(0, a - s.estimateMin);
  }
  return { total: planned + over, planned, over };
}

export function handoffStats(list: Session[]) {
  const h = list.filter((s) => s.outcome === 'delegated');
  return { count: h.length, savedMin: h.reduce((n, s) => n + Math.max(0, s.estimateMin - 1), 0) };
}

export const driftCount = (list: Session[]) => list.filter((s) => s.outcome === 'drifted').length;

export function perSite(list: Session[]) {
  const map = new Map<string, { site: string; visits: number; planned: number; actual: number }>();
  for (const s of list) {
    const row = map.get(s.site) ?? { site: s.site, visits: 0, planned: 0, actual: 0 };
    row.visits += 1;
    if (s.outcome && s.outcome !== 'delegated') {
      row.planned += s.estimateMin;
      row.actual += actualMin(s);
    }
    map.set(s.site, row);
  }
  return [...map.values()]
    .map((r) => ({ ...r, ratio: r.planned ? r.actual / r.planned : null }))
    .sort((a, b) => b.actual - a.actual);
}

/** What the pause card says about your last visits to this site. */
export function siteHistory(list: Session[], site: string, n = 5) {
  const last = timed(list.filter((s) => s.site === site))
    .sort((a, b) => b.startedAt - a.startedAt)
    .slice(0, n);
  return {
    count: last.length,
    plannedMin: last.reduce((x, s) => x + s.estimateMin, 0),
    actualMin: last.reduce((x, s) => x + actualMin(s), 0),
  };
}

export function recentOnSite(list: Session[], site: string, windowMin: number, now = Date.now()) {
  return list
    .filter((s) => s.site === site && now - s.startedAt <= windowMin * 60_000)
    .sort((a, b) => a.startedAt - b.startedAt);
}
