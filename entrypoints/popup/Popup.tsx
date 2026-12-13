import { useEffect, useState } from 'react';
import { browser } from 'wxt/browser';
import { fmtClock, fmtRatio } from '@/lib/format';
import { performHandoff } from '@/lib/handoff';
import { ArrowIcon, GearIcon, GrassMark } from '@/lib/icons';
import { buildPrompt } from '@/lib/prompts';
import { handoffStats, ratio, startOfDay } from '@/lib/stats';
import { STALE_MS, allowedMin, endSession, matchFlagged, saveSettings, siteFromUrl } from '@/lib/store';
import { ASSISTANT_LABEL } from '@/lib/types';
import { useStore } from '@/lib/useStore';

const openPage = (hash = '') => {
  void browser.tabs.create({ url: browser.runtime.getURL(`/options.html${hash}`) });
  window.close();
};

export default function Popup() {
  const { settings, sessions } = useStore();
  const [site, setSite] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    void browser.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
      setSite(tab?.url ? siteFromUrl(tab.url) : null);
    });
  }, []);

  if (!settings) return <div className="popup" />;

  const now = Date.now();
  const flaggedEntry = site ? matchFlagged(site, settings.flaggedSites) : null;
  const live = site
    ? sessions
        .filter((s) => (s.site === flaggedEntry || s.site === site) && !s.outcome && now - s.lastTickAt < STALE_MS)
        .sort((a, b) => b.startedAt - a.startedAt)[0]
    : undefined;

  const today = sessions.filter((s) => s.startedAt >= startOfDay(now));

  const toggleSite = () => {
    if (!site) return;
    const list = flaggedEntry
      ? settings.flaggedSites.filter((f) => f !== flaggedEntry)
      : [...settings.flaggedSites, site];
    void saveSettings({ flaggedSites: list });
  };

  const handOff = async () => {
    if (!live) return;
    const prompt = buildPrompt(settings.templates, live.category, live.goal, live.site);
    const target = settings.defaultAssistant;
    await endSession(live.id, 'delegated', { handoff: { target, prompt } });
    const copied = await performHandoff(target, prompt);
    if (target === 'gemini') setNote(copied ? 'Prompt copied. Paste it into Gemini.' : 'Copy failed. Open the dashboard\'s Handoffs to copy it.');
    else setNote(`Sent to ${ASSISTANT_LABEL[target]}.`);
  };

  const allowedMs = live ? allowedMin(live) * 60_000 : 0;
  const leftMs = live ? allowedMs - live.activeMs : 0;
  const frac = live ? Math.min(1, live.activeMs / allowedMs) : 0;
  const circ = 2 * Math.PI * 40;

  return (
    <div className="popup">
      <div className="p-top">
        <div className="brand" style={{ fontSize: 17 }}>
          <GrassMark />
          grass
        </div>
        <button type="button" className="icon-btn" aria-label="Settings" onClick={() => openPage('#settings')}>
          <GearIcon />
        </button>
      </div>

      {live ? (
        <section className="now">
          <span className="now-label">Right now on {live.site}</span>
          <div className="now-row">
            <div
              className="ring"
              role="img"
              aria-label={
                leftMs >= 0
                  ? `${fmtClock(leftMs)} left of ${allowedMin(live)} minutes`
                  : `${fmtClock(-leftMs)} over your ${allowedMin(live)} minutes`
              }
            >
              <svg aria-hidden="true" width="92" height="92" viewBox="0 0 92 92">
                <circle cx="46" cy="46" r="40" fill="none" stroke="#2F5238" strokeWidth="9" />
                <circle
                  cx="46"
                  cy="46"
                  r="40"
                  fill="none"
                  stroke={leftMs >= 0 ? '#8FD16A' : '#F2C94C'}
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeDasharray={`${(1 - frac) * circ} ${circ}`}
                  transform="rotate(-90 46 46)"
                />
              </svg>
              <div className="ring-text">
                <span className="ring-big">{leftMs >= 0 ? fmtClock(leftMs) : `+${fmtClock(-leftMs)}`}</span>
                <span className="ring-small">of {allowedMin(live)}:00</span>
              </div>
            </div>
            <span className="now-goal">{live.goal}</span>
          </div>
          <div className="now-actions">
            <button type="button" className="b-leaf" onClick={() => void endSession(live.id, 'done')}>
              Done
            </button>
            <button type="button" className="b-ghost" onClick={() => void handOff()}>
              Hand off to AI
            </button>
          </div>
        </section>
      ) : (
        <section className="idle">
          <p className="idle-title">{note ?? (flaggedEntry ? 'No timer running here.' : 'Nothing to watch here.')}</p>
          <p className="hint">
            {flaggedEntry
              ? 'Grass asks for your goal when you open this site.'
              : site
                ? `${site} isn't flagged, so Grass leaves it alone.`
                : 'Grass only works on regular websites.'}
          </p>
        </section>
      )}

      <div className="stats">
        <div className="stat">
          <span className="stat-num">{fmtRatio(ratio(today))}</span>
          <span className="stat-label">today's ratio</span>
        </div>
        <div className="stat">
          <span className="stat-num">{today.length}</span>
          <span className="stat-label">pauses today</span>
        </div>
        <div className="stat">
          <span className="stat-num">{handoffStats(today).count}</span>
          <span className="stat-label">handed off</span>
        </div>
      </div>

      {site && (
        <div className="site-row">
          <div className="site-text">
            <span className="site-title">Pause this site</span>
            <span className="stat-label">{flaggedEntry ? `${flaggedEntry} is flagged` : `${site} is not flagged`}</span>
          </div>
          <button
            type="button"
            role="switch"
            className="switch"
            aria-checked={!!flaggedEntry}
            aria-label={`Pause on ${site}`}
            onClick={toggleSite}
          />
        </div>
      )}

      <button type="button" className="btn dash" onClick={() => openPage()}>
        Open dashboard
        <ArrowIcon />
      </button>
    </div>
  );
}
