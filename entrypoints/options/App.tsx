import { useEffect, useState } from 'react';
import { GrassMark } from '@/lib/icons';
import { useStore } from '@/lib/useStore';
import Dashboard from './Dashboard';
import Handoffs from './Handoffs';
import History from './History';
import SettingsPage from './SettingsPage';

const ROUTES = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'history', label: 'History' },
  { id: 'handoffs', label: 'Handoffs' },
  { id: 'settings', label: 'Settings' },
] as const;
type Route = (typeof ROUTES)[number]['id'];

const readRoute = (): Route => {
  const h = location.hash.slice(1);
  return (ROUTES.find((r) => r.id === h)?.id ?? 'dashboard') as Route;
};

export default function App() {
  const [route, setRoute] = useState<Route>(readRoute);
  const { settings, sessions } = useStore();

  useEffect(() => {
    const onHash = () => setRoute(readRoute());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    document.title = `${ROUTES.find((r) => r.id === route)!.label} · Grass`;
  }, [route]);

  return (
    <>
      <header className="header">
        <div className="header-in">
          <div className="brand">
            <GrassMark size={26} />
            grass
          </div>
          <nav className="nav" aria-label="Main">
            {ROUTES.map((r) => (
              <a key={r.id} href={`#${r.id}`} aria-current={route === r.id ? 'page' : undefined}>
                {r.label}
              </a>
            ))}
          </nav>
        </div>
      </header>
      <main className="main">
        {!settings ? null : route === 'dashboard' ? (
          <Dashboard sessions={sessions} settings={settings} />
        ) : route === 'history' ? (
          <History sessions={sessions} />
        ) : route === 'handoffs' ? (
          <Handoffs sessions={sessions} />
        ) : (
          <SettingsPage settings={settings} />
        )}
      </main>
    </>
  );
}
