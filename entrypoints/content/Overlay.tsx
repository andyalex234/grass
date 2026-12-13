import { useEffect, useMemo, useRef, useState, type ComponentType, type FormEvent } from 'react';
import { browser } from 'wxt/browser';
import { checkinLine, pauseLine, repeatLine, validateGoal } from '@/lib/copy';
import { fmtClock, fmtMin, fmtMinLong, ordinal } from '@/lib/format';
import { performHandoff } from '@/lib/handoff';
import {
  AlertIcon,
  BackIcon,
  Brand,
  CheckIcon,
  ClockIcon,
  CopyIcon,
  EditIcon,
  ExternalIcon,
  LeafIcon,
  NewsIcon,
  SearchIcon,
  TimerIcon,
} from '@/lib/icons';
import { send } from '@/lib/messages';
import { buildPrompt } from '@/lib/prompts';
import { recentOnSite, siteHistory, actualMin, startOfDay } from '@/lib/stats';
import { allowedMin, endSession, extendSession, matchFlagged, sessionKey, startSession, tickSession } from '@/lib/store';
import {
  ASSISTANT_LABEL,
  CATEGORY_LABEL,
  DELEGABLE,
  type Assistant,
  type Category,
  type HandoffTarget,
  type Session,
  type Settings,
} from '@/lib/types';

export const SESSION_KEY = 'grass:session';

type View = 'repeat' | 'pause' | 'handoff' | 'running' | 'checkin' | 'drifted' | 'handedOff' | 'ended';
const BLOCKING: View[] = ['repeat', 'pause', 'handoff', 'checkin', 'handedOff', 'drifted'];

const TIMES = [2, 5, 10, 15, 30];
const KINDS: { id: Category; icon: ComponentType }[] = [
  { id: 'research', icon: SearchIcon },
  { id: 'catch_up', icon: NewsIcon },
  { id: 'task', icon: CheckIcon },
  { id: 'leisure', icon: LeafIcon },
];

const HANDOFF_PITCH: Record<'research' | 'catch_up', string> = {
  research: "Finding stuff is AI's thing. Hand it over and get an answer in a minute, with no feed between you and it.",
  catch_up: 'A chatbot can sum up what matters in 30 seconds. The feed is designed to take 30 minutes.',
};

interface Props {
  site: string;
  settings: Settings;
  sessions: Session[];
  resume: Session | null;
  shadow: ShadowRoot;
}

export default function Overlay({ site, settings: initialSettings, sessions, resume, shadow }: Props) {
  const [settings, setSettings] = useState(initialSettings);
  const recent = useMemo(() => recentOnSite(sessions, site, settings.repeatWindowMin), [sessions, site, settings]);
  const [view, setView] = useState<View>(() => {
    if (resume) return 'running';
    return recent.length >= settings.repeatThreshold - 1 ? 'repeat' : 'pause';
  });
  const [session, setSession] = useState<Session | null>(resume);
  const [seed] = useState(() => Date.now());

  // Pause form
  const [goal, setGoal] = useState('');
  const [estimate, setEstimate] = useState<number | null>(null);
  const [custom, setCustom] = useState(false);
  const [category, setCategory] = useState<Category | null>(null);
  const [errors, setErrors] = useState<{ goal?: string; time?: string; kind?: string }>({});

  // Repeat
  const [why, setWhy] = useState('');
  const [whyErr, setWhyErr] = useState<string | null>(null);

  // Handoff
  const [prompt, setPrompt] = useState('');
  const [editing, setEditing] = useState(false);
  const [handedTo, setHandedTo] = useState<{ target: HandoffTarget; copied: boolean } | null>(null);

  // Check-in
  const [reason, setReason] = useState('');
  const [reasonErr, setReasonErr] = useState<string | null>(null);

  // Timing
  const activeRef = useRef(resume?.activeMs ?? 0);
  const [activeMs, setActiveMs] = useState(activeRef.current);

  const blocking = BLOCKING.includes(view);

  // Keep settings fresh, and react when the popup ends this session.
  useEffect(() => {
    const onChange = (changes: Record<string, { newValue?: unknown }>, area: string) => {
      if (area !== 'local') return;
      if (changes.settings?.newValue) {
        const next = { ...settings, ...(changes.settings.newValue as Settings) };
        setSettings(next);
        if (!matchFlagged(site, next.flaggedSites)) setView('ended');
      }
      if (session && changes[sessionKey(session.id)]?.newValue) {
        const mine = changes[sessionKey(session.id)]!.newValue as Session;
        if (mine?.outcome && mine.outcome !== 'abandoned') {
          sessionStorage.removeItem(SESSION_KEY);
          void send({ type: 'badge', text: '', over: false });
          setView((v) => (v === 'handedOff' || v === 'drifted' ? v : 'ended'));
        }
      }
    };
    browser.storage.onChanged.addListener(onChange);
    return () => browser.storage.onChanged.removeListener(onChange);
  }, [session, settings, site]);

  // Freeze the page under a card: stop scrolling, pause video and audio.
  const pausedMedia = useRef(new Set<HTMLMediaElement>());
  useEffect(() => {
    if (!blocking) return;
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = 'hidden';
    const pauseAll = () =>
      document.querySelectorAll('video, audio').forEach((el) => {
        const m = el as HTMLMediaElement;
        if (!m.paused) {
          m.pause();
          pausedMedia.current.add(m);
        }
      });
    pauseAll();
    const id = setInterval(pauseAll, 400);
    return () => {
      clearInterval(id);
      html.style.overflow = prev;
    };
  }, [blocking]);

  const resumeMedia = () => {
    pausedMedia.current.forEach((m) => void m.play().catch(() => undefined));
    pausedMedia.current.clear();
  };

  // Count focused, visible time and report it.
  useEffect(() => {
    if (!session || session.outcome || (view !== 'running' && view !== 'checkin')) return;
    let last = Date.now();
    let ticks = 0;
    let lastBadge = '';
    const allowedMs = (allowedMin(session) + settings.graceMinutes) * 60_000;
    const save = () => void tickSession(session.id, activeRef.current);

    const id = setInterval(() => {
      const now = Date.now();
      const dt = Math.min(now - last, 2000);
      last = now;
      if (document.visibilityState === 'visible' && document.hasFocus()) activeRef.current += dt;
      setActiveMs(activeRef.current);

      const leftMs = allowedMin(session) * 60_000 - activeRef.current;
      const badge = leftMs > 0 ? `${Math.ceil(leftMs / 60_000)}m` : `+${Math.floor(-leftMs / 60_000)}`;
      if (badge !== lastBadge) {
        lastBadge = badge;
        void send({ type: 'badge', text: badge, over: leftMs <= 0 });
      }
      if (++ticks % 5 === 0) save();
      if (view === 'running' && activeRef.current >= allowedMs) {
        save();
        setView('checkin');
      }
    }, 1000);

    const onHide = () => document.visibilityState === 'hidden' && save();
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', save);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', save);
    };
  }, [session, view, settings.graceMinutes]);

  // ---- actions ----

  const closeTab = () => void send({ type: 'closeTab' });

  const freshPause = () => {
    setGoal('');
    setEstimate(null);
    setCustom(false);
    setCategory(null);
    setErrors({});
    setSession(null);
    setHandedTo(null);
    setView('pause');
  };

  const begin = async () => {
    const s = await startSession({ site, goal, category: category!, estimateMin: estimate! });
    sessionStorage.setItem(SESSION_KEY, s.id);
    activeRef.current = 0;
    setActiveMs(0);
    setSession(s);
    setView('running');
    resumeMedia();
  };

  const submitPause = (e: FormEvent) => {
    e.preventDefault();
    const next = {
      goal: validateGoal(goal) ?? undefined,
      time: estimate && estimate > 0 ? undefined : 'Pick how long it will take.',
      kind: category ? undefined : 'Pick one.',
    };
    setErrors(next);
    if (next.goal || next.time || next.kind) return;
    if (DELEGABLE.includes(category!)) {
      setPrompt(buildPrompt(settings.templates, category!, goal, site));
      setEditing(false);
      setView('handoff');
    } else {
      void begin();
    }
  };

  const submitRepeat = (e: FormEvent) => {
    e.preventDefault();
    const err = validateGoal(why);
    setWhyErr(err);
    if (err) return;
    setGoal(why.trim());
    setView('pause');
  };

  const handoff = async (target: HandoffTarget) => {
    const s = await startSession({ site, goal, category: category!, estimateMin: estimate! });
    await endSession(s.id, 'delegated', { handoff: { target, prompt } });
    const copied = await performHandoff(target, prompt, shadow);
    setSession({ ...s, outcome: 'delegated' });
    setHandedTo({ target, copied });
    setView('handedOff');
  };

  const finish = async () => {
    if (!session) return;
    await endSession(session.id, 'done', { activeMs: activeRef.current });
    sessionStorage.removeItem(SESSION_KEY);
    closeTab();
  };

  const drift = async () => {
    if (!session) return;
    await endSession(session.id, 'drifted', { activeMs: activeRef.current });
    sessionStorage.removeItem(SESSION_KEY);
    void send({ type: 'badge', text: '', over: false });
    setView('drifted');
  };

  const extend = async (e: FormEvent) => {
    e.preventDefault();
    if (!session) return;
    if (reason.trim().length < 3) {
      setReasonErr('Give a reason. Even a short one.');
      return;
    }
    const next = await extendSession(session.id, { reason: reason.trim(), min: 5 });
    if (next) setSession(next);
    setReason('');
    setReasonErr(null);
    setView('running');
    resumeMedia();
  };

  // ---- views ----

  if (view === 'running' || view === 'ended') return null;

  if (view === 'repeat') {
    return (
      <div className="backdrop" role="dialog" aria-modal="true" aria-labelledby="grass-h">
        <form className="card" onSubmit={submitRepeat}>
          <div className="top">
            <Brand />
            <span className="chip">
              {site} · {ordinal(recent.length + 1)} visit in {settings.repeatWindowMin} min
            </span>
          </div>
          <h1 id="grass-h">{repeatLine(settings.tone, seed)}</h1>
          <div className="visits">
            {recent.slice(-3).map((s) => (
              <div className="visit" key={s.id}>
                <div className="stack tight" style={{ gap: 2 }}>
                  <span className="visit-goal">{s.goal}</span>
                  <span className="hint">
                    {new Date(s.startedAt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })} · said{' '}
                    {s.estimateMin} min
                  </span>
                </div>
                <VisitTag s={s} />
              </div>
            ))}
          </div>
          <div className="stack tight">
            <label className="label" htmlFor="grass-why">
              What's different this time?
            </label>
            <input
              id="grass-why"
              className={`field${whyErr ? ' invalid' : ''}`}
              value={why}
              autoFocus
              aria-invalid={!!whyErr}
              aria-describedby={whyErr ? 'grass-why-err' : undefined}
              onChange={(e) => {
                setWhy(e.target.value);
                setWhyErr(null);
              }}
              placeholder="Reply to the comment on my post"
            />
            {whyErr && (
              <span id="grass-why-err" className="error">
                <AlertIcon />
                {whyErr}
              </span>
            )}
          </div>
          <div className="row">
            <button type="button" className="btn primary" onClick={closeTab}>
              Fair. Close the tab
            </button>
            <button type="submit" className="btn">
              Continue
            </button>
          </div>
        </form>
      </div>
    );
  }

  if (view === 'pause') {
    const todayCount = sessions.filter((s) => s.site === site && s.startedAt >= startOfDay(Date.now())).length;
    const hist = siteHistory(sessions, site);
    const over = hist.actualMin > hist.plannedMin * 1.1;
    return (
      <div className="backdrop" role="dialog" aria-modal="true" aria-labelledby="grass-h">
        <form className="card" onSubmit={submitPause} noValidate>
          <div className="top">
            <Brand />
            <span className="chip">
              {site} · {ordinal(todayCount + 1)} time today
            </span>
          </div>
          <h1 id="grass-h">{pauseLine(settings.tone, seed)}</h1>

          <div className="stack tight">
            <label className="label" htmlFor="grass-goal">
              Your goal
            </label>
            <input
              id="grass-goal"
              className={`field${errors.goal ? ' invalid' : ''}`}
              value={goal}
              autoFocus
              autoComplete="off"
              aria-invalid={!!errors.goal}
              aria-describedby="grass-goal-help"
              placeholder="Find a good talk on spaced repetition"
              onChange={(e) => {
                setGoal(e.target.value);
                setErrors((x) => ({ ...x, goal: undefined }));
              }}
            />
            {errors.goal ? (
              <span id="grass-goal-help" className="error">
                <AlertIcon />
                {errors.goal}
              </span>
            ) : (
              <span id="grass-goal-help" className="hint">
                Be specific. What does "done" look like?
              </span>
            )}
          </div>

          <div className="stack" role="group" aria-labelledby="grass-time">
            <span className="label" id="grass-time">
              How long will it take?
            </span>
            <div className="chips">
              {TIMES.map((t) => (
                <button
                  type="button"
                  key={t}
                  className="pill"
                  aria-pressed={!custom && estimate === t}
                  onClick={() => {
                    setCustom(false);
                    setEstimate(t);
                    setErrors((x) => ({ ...x, time: undefined }));
                  }}
                >
                  {t} min
                </button>
              ))}
              {custom ? (
                <input
                  className="pill-input"
                  type="number"
                  min={1}
                  max={240}
                  autoFocus
                  aria-label="Minutes"
                  placeholder="min"
                  value={estimate ?? ''}
                  onChange={(e) => {
                    const n = Math.round(Number(e.target.value));
                    setEstimate(n > 0 ? Math.min(n, 240) : null);
                    setErrors((x) => ({ ...x, time: undefined }));
                  }}
                />
              ) : (
                <button
                  type="button"
                  className="pill dashed"
                  onClick={() => {
                    setCustom(true);
                    setEstimate(null);
                  }}
                >
                  Other
                </button>
              )}
            </div>
            {errors.time && (
              <span className="error">
                <AlertIcon />
                {errors.time}
              </span>
            )}
          </div>

          <div className="stack" role="group" aria-labelledby="grass-kind">
            <span className="label" id="grass-kind">
              What kind of thing is it?
            </span>
            <div className="kinds">
              {KINDS.map(({ id, icon: I }) => (
                <button
                  type="button"
                  key={id}
                  className="kind"
                  aria-pressed={category === id}
                  onClick={() => {
                    setCategory(id);
                    setErrors((x) => ({ ...x, kind: undefined }));
                  }}
                >
                  <I />
                  {CATEGORY_LABEL[id]}
                </button>
              ))}
            </div>
            {errors.kind && (
              <span className="error">
                <AlertIcon />
                {errors.kind}
              </span>
            )}
          </div>

          {settings.showHistory && hist.count >= 2 && (
            <div className={`note${over ? '' : ' good'}`}>
              <ClockIcon />
              <span>
                Your last {hist.count} visits here: you said {fmtMinLong(hist.plannedMin)} in total, you stayed{' '}
                {fmtMinLong(hist.actualMin)}.{over ? '' : ' Nice.'}
              </span>
            </div>
          )}

          <div className="row">
            <button type="submit" className="btn primary">
              Let's go
            </button>
            <button type="button" className="btn" onClick={closeTab}>
              Close tab
            </button>
          </div>
        </form>
      </div>
    );
  }

  if (view === 'handoff') {
    const main = settings.defaultAssistant;
    const others = (Object.keys(ASSISTANT_LABEL) as Assistant[]).filter((a) => a !== main);
    const pitch = HANDOFF_PITCH[category === 'catch_up' ? 'catch_up' : 'research'];
    const saved = Math.max(0, (estimate ?? 0) - 1);
    return (
      <div className="backdrop" role="dialog" aria-modal="true" aria-labelledby="grass-h">
        <div className="card">
          <div className="top">
            <button type="button" className="back" onClick={() => setView('pause')}>
              <BackIcon />
              Back
            </button>
            <span className="chip green">Step 2 of 2</span>
          </div>
          <div className="stack">
            <h1 id="grass-h">Plot twist: a chatbot can do this.</h1>
            <p className="lede">{pitch}</p>
          </div>

          <div className="box">
            <div className="box-head">
              <label className="label" htmlFor="grass-prompt" style={{ fontSize: 13, color: 'var(--muted)' }}>
                Your prompt
              </label>
              <button type="button" className="mini" onClick={() => setEditing((x) => !x)}>
                <EditIcon />
                {editing ? 'Done editing' : 'Edit'}
              </button>
            </div>
            {editing ? (
              <textarea
                id="grass-prompt"
                className="field prompt"
                value={prompt}
                autoFocus
                onChange={(e) => setPrompt(e.target.value)}
              />
            ) : (
              <p className="prompt" id="grass-prompt">
                {prompt}
              </p>
            )}
          </div>

          <div className="stack">
            <button type="button" className="btn primary" style={{ flex: 'none' }} onClick={() => void handoff(main)}>
              Open in {ASSISTANT_LABEL[main]}
              <ExternalIcon />
            </button>
            <div className="grid3">
              {others.map((a) => (
                <button type="button" key={a} className="btn small" onClick={() => void handoff(a)}>
                  {ASSISTANT_LABEL[a]}
                </button>
              ))}
              <button type="button" className="btn small" onClick={() => void handoff('copy')}>
                <CopyIcon />
                Copy
              </button>
            </div>
            {(main === 'gemini' || others.includes('gemini')) && (
              <span className="hint center">Gemini copies the prompt, then opens. Paste it in.</span>
            )}
          </div>

          <div className="foot">
            <span>{saved > 0 ? `Handing off saves you about ${fmtMinLong(saved)}.` : 'Handing off skips the feed.'}</span>
            <button type="button" className="link" onClick={() => void begin()}>
              No, I'll do it ({estimate} min)
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (view === 'handedOff' && handedTo) {
    const name = handedTo.target === 'copy' ? null : ASSISTANT_LABEL[handedTo.target];
    const needsCopy = handedTo.target === 'copy' || handedTo.target === 'gemini';
    return (
      <div className="backdrop" role="dialog" aria-modal="true" aria-labelledby="grass-h">
        <div className="card narrow">
          <div className="top">
            <Brand />
            <span className="chip green">Handed off</span>
          </div>
          <h1 id="grass-h">{name ? `Sent to ${name}.` : handedTo.copied ? 'Prompt copied.' : 'Copy it by hand.'}</h1>
          <p className="lede">
            {needsCopy && !handedTo.copied
              ? "This page blocked the clipboard. Select the prompt below and copy it yourself."
              : handedTo.target === 'copy'
                ? 'Paste it into whichever assistant you like.'
                : handedTo.copied
                  ? `The prompt is on your clipboard. Paste it into ${name} in the new tab.`
                  : 'Your answer is cooking in the new tab. Nothing left to do here.'}
          </p>
          {needsCopy && !handedTo.copied && (
            <div className="box">
              <p className="prompt" style={{ userSelect: 'all' }}>
                {prompt}
              </p>
            </div>
          )}
          <button type="button" className="btn go" onClick={closeTab}>
            <CheckIcon />
            Close this tab
          </button>
          <button type="button" className="btn" onClick={freshPause}>
            I still need this page
          </button>
        </div>
      </div>
    );
  }

  if (view === 'checkin' && session) {
    return (
      <div className="backdrop light" role="dialog" aria-modal="true" aria-labelledby="grass-h">
        <div className="card narrow">
          <div className="top">
            <Brand />
            <span className="chip sun">
              <TimerIcon />
              {allowedMin(session)} min plan · {fmtClock(activeMs)} in
            </span>
          </div>
          <div className="stack" style={{ gap: 10 }}>
            <h1 id="grass-h">{checkinLine(settings.tone, seed)}</h1>
            <p className="lede" style={{ fontSize: 15 }}>
              You came to: <strong>"{session.goal}"</strong>
            </p>
          </div>
          <button type="button" className="btn go" onClick={() => void finish()}>
            <CheckIcon />
            Done. Close the tab
          </button>
          <form className="extend" onSubmit={extend} noValidate>
            <label className="label" htmlFor="grass-reason">
              Need 5 more? Say why
            </label>
            <div className="row">
              <input
                id="grass-reason"
                className={`field${reasonErr ? ' invalid' : ''}`}
                value={reason}
                placeholder="Watching the one I picked"
                aria-invalid={!!reasonErr}
                onChange={(e) => {
                  setReason(e.target.value);
                  setReasonErr(null);
                }}
              />
              <button type="submit" className="btn small dark">
                +5 min
              </button>
            </div>
            {reasonErr && (
              <span className="error">
                <AlertIcon />
                {reasonErr}
              </span>
            )}
          </form>
          <button type="button" className="btn" onClick={() => void drift()}>
            Honestly? I'm drifting
          </button>
          <p className="hint center">Nothing gets blocked. Whatever you pick goes in your log.</p>
        </div>
      </div>
    );
  }

  if (view === 'drifted' && session) {
    const spent = fmtMin(actualMin({ ...session, activeMs: activeRef.current }));
    return (
      <div className="backdrop light" role="dialog" aria-modal="true" aria-labelledby="grass-h">
        <div className="card narrow">
          <div className="top">
            <Brand />
            <span className="chip">Logged</span>
          </div>
          <h1 id="grass-h">Noticing counts.</h1>
          <p className="lede">
            You planned {session.estimateMin} min and spent {spent}. That's in your log, no judgement. What now?
          </p>
          <button type="button" className="btn go" onClick={closeTab}>
            Close the tab
          </button>
          <button type="button" className="btn" onClick={freshPause}>
            Set a new goal
          </button>
        </div>
      </div>
    );
  }

  return null;
}

function VisitTag({ s }: { s: Session }) {
  if (s.outcome === 'delegated') return <span className="tag ok">handed off</span>;
  if (!s.outcome) return <span className="tag ok">still open</span>;
  const a = actualMin(s);
  return <span className={`tag${a <= s.estimateMin ? ' ok' : ''}`}>stayed {fmtMin(a)}</span>;
}
