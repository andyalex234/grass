import { fmtDay } from '@/lib/format';
import { startOfDay } from '@/lib/stats';
import type { Session } from '@/lib/types';
import SessionRow from './SessionRow';

export default function History({ sessions }: { sessions: Session[] }) {
  const sorted = [...sessions].sort((a, b) => b.startedAt - a.startedAt);
  const groups = new Map<number, Session[]>();
  for (const s of sorted) {
    const day = startOfDay(s.startedAt);
    groups.set(day, [...(groups.get(day) ?? []), s]);
  }

  return (
    <>
      <h1 className="page-title">History</h1>
      {sorted.length === 0 ? (
        <div className="empty">
          <h2>Your log starts with your first pause</h2>
          <p className="hint">Open one of your flagged sites. Every goal, estimate and outcome lands here.</p>
        </div>
      ) : (
        <section className="card" style={{ gap: 4 }}>
          {[...groups.entries()].map(([day, list]) => (
            <div key={day}>
              <h2 className="day-head" style={{ fontSize: 15 }}>
                {fmtDay(day).replace(/^./, (c) => c.toUpperCase())}
              </h2>
              {list.map((s) => (
                <SessionRow key={s.id} s={s} showReasons />
              ))}
            </div>
          ))}
        </section>
      )}
    </>
  );
}
