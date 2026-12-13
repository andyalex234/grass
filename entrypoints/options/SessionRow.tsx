import { fmtMin, fmtTime } from '@/lib/format';
import { actualMin } from '@/lib/stats';
import { OUTCOME_LABEL, type Session } from '@/lib/types';

const TAG_CLASS = { done: 'ok', drifted: 'sun', delegated: 'blue', abandoned: 'grey' } as const;

export function OutcomeTag({ s }: { s: Session }) {
  if (!s.outcome) return <span className="tag ok">In progress</span>;
  return <span className={`tag ${TAG_CLASS[s.outcome]}`}>{OUTCOME_LABEL[s.outcome]}</span>;
}

export default function SessionRow({ s, showReasons = false }: { s: Session; showReasons?: boolean }) {
  const meta =
    s.outcome === 'delegated'
      ? `${s.site} · said ${s.estimateMin} m`
      : `${s.site} · said ${s.estimateMin} m · ${s.outcome ? 'took' : 'so far'} ${fmtMin(actualMin(s))}`;
  return (
    <div className="sess">
      <span className="sess-time">{fmtTime(s.startedAt)}</span>
      <span className="sess-goal">{s.goal}</span>
      <span className="sess-meta">{meta}</span>
      <OutcomeTag s={s} />
      {showReasons && s.extensions.length > 0 && (
        <span className="sess-why">Extended: {s.extensions.map((e) => `"${e.reason}"`).join(', ')}</span>
      )}
    </div>
  );
}
