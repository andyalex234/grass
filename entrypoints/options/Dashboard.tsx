import { useState } from 'react';
import { fmtDay, fmtMin, fmtRatio } from '@/lib/format';
import { performHandoff } from '@/lib/handoff';
import {
  dailyRatios,
  driftCount,
  handoffStats,
  inRange,
  onTimeRate,
  perSite,
  ratio,
  startOfDay,
  timeSplit,
  type Range,
} from '@/lib/stats';
import { ASSISTANT_LABEL, type Session, type Settings } from '@/lib/types';
import SessionRow from './SessionRow';

const RANGES: { id: Range; label: string; prev: string }[] = [
  { id: 'week', label: 'This week', prev: 'last week' },
  { id: 'month', label: 'Month', prev: 'last month' },
  { id: 'all', label: 'All time', prev: '' },
];
const CHART_DAYS: Record<Range, number> = { week: 7, month: 30, all: 14 };

function headline(r: number | null): string {
  if (r === null) return 'No visits yet.';
  if (r >= 1.05) return `You stay ${r.toFixed(1)}× longer than you plan.`;
  if (r <= 0.95) return `You finish in ${r.toFixed(1)}× the time you plan.`;
  return 'You stay about as long as you plan.';
}

function ratioTag(r: number | null) {
  if (r === null) return <span className="tag grey">–</span>;
  return <span className={`tag ${r > 1.1 ? 'sun' : 'ok'}`}>{fmtRatio(r)}</span>;
}

export default function Dashboard({ sessions, settings }: { sessions: Session[]; settings: Settings }) {
  const [range, setRange] = useState<Range>('week');
  const now = Date.now();
  const list = inRange(sessions, range, now);
  const prev = inRange(sessions, range, now, 1);
  const r = ratio(list);
  const rPrev = ratio(prev);
  const rangeInfo = RANGES.find((x) => x.id === range)!;

  const onTime = onTimeRate(list, settings.graceMinutes);
  const onTimePrev = onTimeRate(prev, settings.graceMinutes);
  const split = timeSplit(list);
  const splitPrev = timeSplit(prev);
  const ho = handoffStats(list);
  const drifts = driftCount(list);
  const sites = perSite(list);
  const handoffs = list.filter((s) => s.handoff).sort((a, b) => b.startedAt - a.startedAt).slice(0, 3);
  const today = sessions.filter((s) => s.startedAt >= startOfDay(now)).sort((a, b) => b.startedAt - a.startedAt);

  const days = dailyRatios(sessions, CHART_DAYS[range], now);
  const maxR = Math.max(1.5, ...days.map((d) => d.ratio ?? 0));
  const H = 180;

  let sub = 'Open a flagged site and Grass will ask what you are there for. Your numbers show up here.';
  if (r !== null) {
    const est = 5;
    const parts = [];
    if (rPrev !== null && rangeInfo.prev) {
      parts.push(`${r < rPrev ? 'Down' : r > rPrev ? 'Up' : 'Same as'} ${r === rPrev ? '' : 'from '}${fmtRatio(rPrev)} ${rangeInfo.prev}.`);
    }
    if (r >= 1.05) parts.push(`Plan ${est} minutes, get about ${Math.round(est * r)}.`);
    parts.push(r > 1.05 ? 'Keep going, the goal is 1×.' : 'Your guesses are honest. Keep it up.');
    sub = parts.join(' ');
  }

  return (
    <>
      <div className="seg" role="group" aria-label="Time range" style={{ alignSelf: 'flex-start' }}>
        {RANGES.map((x) => (
          <button key={x.id} type="button" aria-pressed={range === x.id} onClick={() => setRange(x.id)}>
            {x.label}
          </button>
        ))}
      </div>

      <section className="hero">
        <div className="hero-text">
          <span className="hero-kicker">Your guesses vs reality</span>
          <h1>{headline(r)}</h1>
          <p>{sub}</p>
        </div>
        <div className="chart-wrap">
          <div
            className="chart"
            role="img"
            aria-label={`Daily ratio of time spent to time planned, last ${days.length} days`}
          >
            <div className="target" style={{ bottom: (1 / maxR) * H }} aria-hidden="true">
              <span>1× = on plan</span>
            </div>
            {days.map((d) => (
              <div
                key={d.start}
                className={`bar${d.isToday ? ' today' : ''}${d.ratio === null ? ' no-data' : ''}`}
                style={{ height: d.ratio === null ? 4 : Math.max(4, (d.ratio / maxR) * H) }}
                title={`${fmtDay(d.start, now)}: ${fmtRatio(d.ratio)}`}
              />
            ))}
          </div>
          <div className="days" aria-hidden="true">
            {days.map((d, i) => (
              <span key={d.start} className={d.isToday ? 'today' : undefined}>
                {d.isToday
                  ? 'Today'
                  : days.length <= 14
                    ? new Date(d.start).toLocaleDateString(undefined, { weekday: 'short' })
                    : i % 5 === 0
                      ? new Date(d.start).getDate()
                      : ''}
              </span>
            ))}
          </div>
        </div>
      </section>

      <section className="kpis">
        <div className="kpi">
          <span className="kpi-label">Finished on time</span>
          <span className="kpi-num">{onTime === null ? '–' : `${Math.round(onTime * 100)}%`}</span>
          <span className={`kpi-sub${onTime !== null && onTimePrev !== null && onTime > onTimePrev ? ' up' : ''}`}>
            {onTime !== null && onTimePrev !== null
              ? `${onTime >= onTimePrev ? 'Up' : 'Down'} ${Math.abs(Math.round((onTime - onTimePrev) * 100))} points`
              : 'Within your estimate plus grace'}
          </span>
        </div>
        <div className="kpi">
          <span className="kpi-label">Time on flagged sites</span>
          <span className="kpi-num">{fmtMin(split.total)}</span>
          <div className="splitbar" aria-hidden="true">
            <div style={{ width: `${split.total ? (split.planned / split.total) * 100 : 0}%`, background: 'var(--grass)' }} />
            <div style={{ width: `${split.total ? (split.over / split.total) * 100 : 0}%`, background: 'var(--sun-bar)' }} />
          </div>
          <span className="kpi-sub">
            {fmtMin(split.planned)} planned · {fmtMin(split.over)} over
            {rangeInfo.prev && splitPrev.total > 0
              ? ` · ${split.total <= splitPrev.total ? '−' : '+'}${fmtMin(Math.abs(split.total - splitPrev.total))} vs ${rangeInfo.prev}`
              : ''}
          </span>
        </div>
        <div className="kpi">
          <span className="kpi-label">Handed off to AI</span>
          <span className="kpi-num">{ho.count}</span>
          <span className={`kpi-sub${ho.savedMin ? ' up' : ''}`}>
            {ho.savedMin ? `About ${fmtMin(ho.savedMin)} saved` : 'Pick "Find something" to try it'}
          </span>
        </div>
        <div className="kpi">
          <span className="kpi-label">"I'm drifting" admits</span>
          <span className="kpi-num">{drifts}</span>
          <span className="kpi-sub">Noticing is the first step</span>
        </div>
      </section>

      <section className="split">
        <div className="card wide" style={{ paddingBottom: 8 }}>
          <h2>Where the time goes</h2>
          {sites.length === 0 ? (
            <p className="hint" style={{ paddingBottom: 14 }}>
              Nothing logged in this range yet.
            </p>
          ) : (
            <div className="scroll-x">
              <table className="t">
                <thead>
                  <tr>
                    <th scope="col" style={{ width: '30%' }}>Site</th>
                    <th scope="col" className="num" style={{ width: '14%' }}>Visits</th>
                    <th scope="col" className="num" style={{ width: '18%' }}>Planned</th>
                    <th scope="col" className="num" style={{ width: '18%' }}>Actual</th>
                    <th scope="col" className="num" style={{ width: '20%' }}>Ratio</th>
                  </tr>
                </thead>
                <tbody>
                  {sites.map((row) => (
                    <tr key={row.site}>
                      <th scope="row" style={{ fontWeight: 600 }}>{row.site}</th>
                      <td className="num">{row.visits}</td>
                      <td className="num">{fmtMin(row.planned)}</td>
                      <td className="num">{fmtMin(row.actual)}</td>
                      <td className="num">{ratioTag(row.ratio)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card meadow side">
          <h2>Recent handoffs</h2>
          {handoffs.length === 0 ? (
            <p className="hint">When a goal is something a chatbot can do, Grass offers to hand it over. They show up here.</p>
          ) : (
            handoffs.map((s) => (
              <button
                type="button"
                key={s.id}
                className="handoff-link"
                title="Open this prompt again"
                onClick={() => void performHandoff(s.handoff!.target, s.handoff!.prompt)}
              >
                <span className="handoff-title">{s.goal}</span>
                <span className="hint">
                  {s.handoff!.target === 'copy' ? 'Copied' : ASSISTANT_LABEL[s.handoff!.target]} · from {s.site} ·{' '}
                  {fmtDay(s.startedAt, now)}
                </span>
              </button>
            ))
          )}
          {handoffs.length > 0 && (
            <a href="#handoffs" className="hint" style={{ fontWeight: 600 }}>
              See all handoffs
            </a>
          )}
        </div>
      </section>

      <section className="card" style={{ gap: 4 }}>
        <h2 style={{ marginBottom: 8 }}>Today</h2>
        {today.length === 0 ? (
          <p className="hint">No pauses yet today.</p>
        ) : (
          today.slice(0, 8).map((s) => <SessionRow key={s.id} s={s} />)
        )}
        {today.length > 8 && (
          <a href="#history" className="hint" style={{ fontWeight: 600, paddingTop: 8 }}>
            See all {today.length} in history
          </a>
        )}
      </section>
    </>
  );
}
