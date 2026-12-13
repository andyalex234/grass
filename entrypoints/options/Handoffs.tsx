import { useState } from 'react';
import { fmtDay, fmtMin } from '@/lib/format';
import { copyText, performHandoff } from '@/lib/handoff';
import { handoffStats } from '@/lib/stats';
import { ASSISTANT_LABEL, type Assistant, type Session } from '@/lib/types';

export default function Handoffs({ sessions }: { sessions: Session[] }) {
  const list = sessions.filter((s) => s.handoff).sort((a, b) => b.startedAt - a.startedAt);
  const { savedMin } = handoffStats(sessions);
  const [copied, setCopied] = useState<string | null>(null);

  return (
    <>
      <h1 className="page-title">Handoffs</h1>
      {list.length === 0 ? (
        <div className="empty">
          <h2>Nothing handed off yet</h2>
          <p className="hint">
            When you pick "Find something" or "Catch up on news", Grass writes a prompt so a chatbot can do it for you.
          </p>
        </div>
      ) : (
        <>
          <p className="hint" style={{ fontSize: 15 }}>
            {list.length} handoffs, about {fmtMin(savedMin)} of feed you skipped.
          </p>
          {list.map((s) => (
            <section className="card" key={s.id}>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 }}>
                <h2 style={{ fontSize: 18 }}>{s.goal}</h2>
                <span className="hint">
                  {s.handoff!.target === 'copy' ? 'Copied' : ASSISTANT_LABEL[s.handoff!.target]} · from {s.site} ·{' '}
                  {fmtDay(s.startedAt)}
                </span>
              </div>
              <p className="prompt">{s.handoff!.prompt}</p>
              <div className="row-actions">
                {(Object.keys(ASSISTANT_LABEL) as Assistant[]).map((a) => (
                  <button key={a} type="button" className="btn" onClick={() => void performHandoff(a, s.handoff!.prompt)}>
                    Open in {ASSISTANT_LABEL[a]}
                  </button>
                ))}
                <button
                  type="button"
                  className="btn"
                  onClick={async () => {
                    if (await copyText(s.handoff!.prompt)) setCopied(s.id);
                  }}
                >
                  {copied === s.id ? 'Copied' : 'Copy prompt'}
                </button>
              </div>
            </section>
          ))}
        </>
      )}
    </>
  );
}
