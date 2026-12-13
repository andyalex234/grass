# Grass

A Chrome extension that doesn't block anything. On sites you flag, it asks what you're there to do and how long it will take. It checks back when the time is up, and offers to hand the job to an AI assistant when a chatbot could do it faster than you can scroll.

See [PRODUCT.md](PRODUCT.md) for the product brief.

## Install it in Chrome

```bash
npm install
```

```bash
npm run build
```

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and pick the `.output/chrome-mv3` folder.
3. Pin Grass to the toolbar. Its settings page opens on first install, where you choose the sites that get a pause.

After a rebuild, click the reload icon on the Grass card in `chrome://extensions`.

## Develop

```bash
npm run dev
```

This opens a Chrome window with the extension loaded and reloads it on every change.

```bash
npm test
```

```bash
npm run compile
```

## How it works

| Piece | Where |
| --- | --- |
| Pause card, AI handoff, repeat-visit question, time's-up check-in | `entrypoints/content/` (React in a shadow root, so page CSS can't break it) |
| Toolbar popup with the live countdown | `entrypoints/popup/` |
| Dashboard, history, handoffs, settings | `entrypoints/options/` (one page, routed by `#hash`) |
| Closing tabs, opening AI tabs, the toolbar badge | `entrypoints/background.ts` |
| Storage, stats, copy, prompt templates | `lib/` |

- Time only counts while the tab is visible and focused. The timer state survives reloads and in-site navigation through `sessionStorage`.
- Sessions whose tab stopped reporting for 3 minutes are logged as "Left".
- All data lives in `chrome.storage.local`. Nothing is sent anywhere. Settings › Your data exports it as JSON.
- AI handoffs open `claude.ai/new?q=…` or `chatgpt.com/?q=…` with the prompt filled in. Gemini has no prefill link, so the prompt is copied and Gemini opens.
