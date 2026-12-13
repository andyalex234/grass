import { createRoot, type Root } from 'react-dom/client';
import { getSessions, getSettings, matchFlagged, siteFromUrl } from '@/lib/store';
import Overlay, { SESSION_KEY } from './Overlay';
import './overlay.css';

/**
 * Shadow DOM can't register fonts, so the font face goes on the page itself.
 * If the page's CSP blocks it, the overlay falls back to the system font.
 */
function injectFont() {
  if (document.getElementById('grass-font')) return;
  const style = document.createElement('style');
  style.id = 'grass-font';
  style.textContent = `@font-face{font-family:'Grass Sans';font-style:normal;font-weight:200 800;font-display:swap;src:url('${browser.runtime.getURL('/fonts/bricolage.woff2')}') format('woff2');}`;
  (document.head ?? document.documentElement).appendChild(style);
}

export default defineContentScript({
  matches: ['<all_urls>'],
  runAt: 'document_end',
  cssInjectionMode: 'ui',

  async main(ctx) {
    const host = siteFromUrl(location.href);
    if (!host) return;
    const settings = await getSettings();
    // Log under the flagged entry, so old.reddit.com and reddit.com count as one site.
    const site = matchFlagged(host, settings.flaggedSites);
    if (!site) return;

    const sessions = await getSessions();
    const resumeId = sessionStorage.getItem(SESSION_KEY);
    const resume =
      sessions.find((s) => s.id === resumeId && s.site === site && (!s.outcome || s.outcome === 'abandoned')) ?? null;
    if (resumeId && !resume) sessionStorage.removeItem(SESSION_KEY);

    injectFont();

    const ui = await createShadowRootUi<Root>(ctx, {
      name: 'grass-pause',
      position: 'inline',
      anchor: 'html',
      append: 'last',
      isolateEvents: ['keydown', 'keyup', 'keypress', 'wheel'],
      onMount(container, shadow) {
        const root = createRoot(container);
        root.render(<Overlay site={site} settings={settings} sessions={sessions} resume={resume} shadow={shadow} />);
        return root;
      },
      onRemove(root) {
        root?.unmount();
      },
    });
    ui.mount();
  },
});
