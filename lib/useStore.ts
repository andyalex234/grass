import { useEffect, useState } from 'react';
import { browser } from 'wxt/browser';
import { getSessions, getSettings } from './store';
import type { Session, Settings } from './types';

/** Settings and sessions, kept live as any part of the extension writes to storage. */
export function useStore() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [sessions, setSessions] = useState<Session[]>([]);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      const [st, ss] = await Promise.all([getSettings(), getSessions()]);
      if (!alive) return;
      setSettings(st);
      setSessions(ss);
    };
    void load();
    const onChange = (_: unknown, area: string) => area === 'local' && void load();
    browser.storage.onChanged.addListener(onChange);
    return () => {
      alive = false;
      browser.storage.onChanged.removeListener(onChange);
    };
  }, []);

  return { settings, sessions };
}
