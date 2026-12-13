import { useState, type FormEvent } from 'react';
import { CloseIcon } from '@/lib/icons';
import { DEFAULT_TEMPLATES } from '@/lib/prompts';
import { clearHistory, exportJson, normalizeSite, saveSettings } from '@/lib/store';
import { ASSISTANT_LABEL, type Assistant, type Settings, type Tone } from '@/lib/types';

const TONES: { id: Tone; label: string }[] = [
  { id: 'gentle', label: 'Gentle' },
  { id: 'cheeky', label: 'Cheeky' },
  { id: 'blunt', label: 'Blunt' },
];

const TEMPLATE_LABEL: Record<keyof Settings['templates'], string> = {
  research: 'Find something',
  catch_up: 'Catch up on news',
};

function Stepper(props: { value: number; min: number; max: number; unit: (n: number) => string; label: string; onChange: (n: number) => void }) {
  const { value, min, max, unit, label, onChange } = props;
  return (
    <div className="stepper">
      <button type="button" aria-label={`Less ${label}`} onClick={() => onChange(Math.max(min, value - 1))}>
        −
      </button>
      <span aria-live="polite">{unit(value)}</span>
      <button type="button" aria-label={`More ${label}`} onClick={() => onChange(Math.min(max, value + 1))}>
        +
      </button>
    </div>
  );
}

export default function SettingsPage({ settings }: { settings: Settings }) {
  const [site, setSite] = useState('');
  const [siteErr, setSiteErr] = useState<string | null>(null);
  const [editing, setEditing] = useState<keyof Settings['templates'] | null>(null);
  const [draft, setDraft] = useState('');
  const save = (patch: Partial<Settings>) => void saveSettings(patch);

  const addSite = (e: FormEvent) => {
    e.preventDefault();
    const s = normalizeSite(site);
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(s)) {
      setSiteErr('Enter a site like instagram.com');
      return;
    }
    if (!settings.flaggedSites.includes(s)) save({ flaggedSites: [...settings.flaggedSites, s] });
    setSite('');
    setSiteErr(null);
  };

  const download = async () => {
    const blob = new Blob([await exportJson()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `grass-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const wipe = async () => {
    if (!confirm('Delete every logged visit and handoff? This cannot be undone. Your settings stay.')) return;
    await clearHistory();
  };

  return (
    <>
      <h1 className="page-title">Settings</h1>
      <div className="split">
        <div className="wide" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <section className="card" style={{ padding: 24, gap: 14 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <h2>Sites that get a pause</h2>
              <p className="hint" style={{ fontSize: 14 }}>
                Only the places where you lose time. Everything else is left alone. Subdomains count too.
              </p>
            </div>
            <form className="site-add" onSubmit={addSite} noValidate>
              <label htmlFor="add-site" className="sr-only">
                Add a site
              </label>
              <input
                id="add-site"
                className={`input${siteErr ? ' invalid' : ''}`}
                placeholder="instagram.com"
                value={site}
                aria-invalid={!!siteErr}
                aria-describedby={siteErr ? 'add-site-err' : undefined}
                onChange={(e) => {
                  setSite(e.target.value);
                  setSiteErr(null);
                }}
              />
              <button type="submit" className="btn dark">
                Add site
              </button>
            </form>
            {siteErr && (
              <span id="add-site-err" className="error">
                {siteErr}
              </span>
            )}
            <div className="site-chips">
              {settings.flaggedSites.length === 0 && <span className="hint">No sites yet. Grass is asleep.</span>}
              {settings.flaggedSites.map((s) => (
                <span className="site-chip" key={s}>
                  {s}
                  <button
                    type="button"
                    aria-label={`Remove ${s}`}
                    onClick={() => save({ flaggedSites: settings.flaggedSites.filter((x) => x !== s) })}
                  >
                    <CloseIcon />
                  </button>
                </span>
              ))}
            </div>
          </section>

          <section className="card" style={{ padding: '8px 24px', gap: 0 }}>
            <h2 style={{ margin: '16px 0 6px' }}>How the pause behaves</h2>
            <div className="setting">
              <div className="setting-text">
                <span className="setting-title">Tone</span>
                <span className="hint">How hard the card pushes back</span>
              </div>
              <div className="seg" role="group" aria-label="Tone" style={{ background: 'var(--mint)' }}>
                {TONES.map((t) => (
                  <button key={t.id} type="button" aria-pressed={settings.tone === t.id} onClick={() => save({ tone: t.id })}>
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="setting">
              <div className="setting-text">
                <span className="setting-title">Harder questions after</span>
                <span className="hint">Visits to one site within {settings.repeatWindowMin} minutes</span>
              </div>
              <Stepper
                value={settings.repeatThreshold}
                min={2}
                max={6}
                label="visits"
                unit={(n) => `${n} visits`}
                onChange={(n) => save({ repeatThreshold: n })}
              />
            </div>
            <div className="setting">
              <div className="setting-text">
                <span className="setting-title">Show my history on the card</span>
                <span className="hint">"You said 25 min, stayed 2 h 10 min"</span>
              </div>
              <button
                type="button"
                role="switch"
                className="switch"
                aria-checked={settings.showHistory}
                aria-label="Show my history on the card"
                onClick={() => save({ showHistory: !settings.showHistory })}
              />
            </div>
            <div className="setting" style={{ paddingBottom: 18 }}>
              <div className="setting-text">
                <span className="setting-title">Grace time before check-in</span>
                <span className="hint">Extra time after your estimate runs out</span>
              </div>
              <Stepper
                value={settings.graceMinutes}
                min={0}
                max={5}
                label="grace time"
                unit={(n) => `${n} min`}
                onChange={(n) => save({ graceMinutes: n })}
              />
            </div>
          </section>
        </div>

        <div className="side" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <section className="card meadow" style={{ padding: 24, gap: 14 }}>
            <h2>AI handoff</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <span className="setting-title" style={{ fontSize: 14 }}>
                Open handoffs in
              </span>
              <div className="seg" role="group" aria-label="Default assistant">
                {(Object.keys(ASSISTANT_LABEL) as Assistant[]).map((a) => (
                  <button
                    key={a}
                    type="button"
                    aria-pressed={settings.defaultAssistant === a}
                    onClick={() => save({ defaultAssistant: a })}
                  >
                    {ASSISTANT_LABEL[a]}
                  </button>
                ))}
              </div>
              {settings.defaultAssistant === 'gemini' && (
                <span className="hint">Gemini can't take a prompt from a link, so Grass copies it for you to paste.</span>
              )}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <span className="setting-title" style={{ fontSize: 14 }}>
                Prompt templates
              </span>
              <div className="tpl">
                {(Object.keys(TEMPLATE_LABEL) as (keyof Settings['templates'])[]).map((k) => (
                  <div className="tpl-row" key={k}>
                    <div className="tpl-head">
                      <span style={{ fontSize: 15 }}>{TEMPLATE_LABEL[k]}</span>
                      {editing === k ? (
                        <span>
                          <button
                            type="button"
                            className="link-btn"
                            onClick={() => setDraft(DEFAULT_TEMPLATES[k])}
                          >
                            Reset
                          </button>
                          <button
                            type="button"
                            className="link-btn"
                            onClick={() => {
                              save({ templates: { ...settings.templates, [k]: draft.trim() || DEFAULT_TEMPLATES[k] } });
                              setEditing(null);
                            }}
                          >
                            Save
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="link-btn"
                          onClick={() => {
                            setEditing(k);
                            setDraft(settings.templates[k]);
                          }}
                        >
                          Edit
                        </button>
                      )}
                    </div>
                    {editing === k && (
                      <>
                        <label htmlFor={`tpl-${k}`} className="sr-only">
                          {TEMPLATE_LABEL[k]} template
                        </label>
                        <textarea id={`tpl-${k}`} className="input" value={draft} onChange={(e) => setDraft(e.target.value)} />
                        <span className="hint">Use {'{goal}'}, {'{site}'} and {'{date}'}.</span>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="card" style={{ padding: 24 }}>
            <h2>Your data</h2>
            <p className="hint" style={{ fontSize: 14, lineHeight: 1.45 }}>
              Everything stays in this browser. No account, no server, nothing sent anywhere.
            </p>
            <div className="row-actions">
              <button type="button" className="btn" onClick={() => void download()}>
                Export as JSON
              </button>
              <button type="button" className="btn danger" onClick={() => void wipe()}>
                Delete all history
              </button>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
