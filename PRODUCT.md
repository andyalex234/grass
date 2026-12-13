# Grass — product brief (v1)

> Not a blocker. A pause that asks *why you're here*, checks back when your time is up,
> and hands the task to AI when a chatbot could do it faster than you can scroll.

## Principles

1. **Ask, never block.** Every interruption can be dismissed. The value comes from looking at your own behaviour, not from being forced.
2. **Typed intentions.** You type your goal in your own words, so you have to think about it. Pick-lists are only used for sorting the goal.
3. **Show your own numbers.** The strongest nudge is your own history ("you said 5 min, it took 38"), not a lecture.
4. **Delegate when it fits.** Offer an AI handoff only for goals a chatbot can actually do.
5. **Local and private.** Everything stays in `chrome.storage`/IndexedDB. No account, no server, no API key.

## Decisions made

| Question | Decision |
|---|---|
| First platform | Chrome extension (Manifest V3), covering Mac, Linux and Windows |
| AI handoff | Ready-made prompt: Copy, or open in Claude/ChatGPT/Gemini. No API key |
| Time's up | Gentle check-in that never blocks |
| Audience | For me first, local only; polish for the Chrome Web Store later |

## Core flow

```
Visit a flagged site
  └─ Full-page "pause" card (the site loads behind it, blurred)
       1. "What are you here to do?"         [typed, required, min ~3 words]
       2. "How long will it take?"           [2 · 5 · 10 · 15 · 30 min · custom]
       3. "What kind of thing is it?"        [multiple choice: sorts the goal]
            • Find information / research    → offer AI handoff
            • Catch up on news / a topic     → offer AI handoff
            • Do a task (reply, post, buy)   → no handoff; start the timer
            • Relax / entertainment          → no handoff; start the timer, honestly logged as leisure
       4. (if handoff offered)  "Want AI to do this instead?"
            [Copy prompt] [Open in Claude] [Open in ChatGPT] [Open in Gemini] [No, I'll do it]
  └─ Timer runs (counts only while the tab is visible and focused)

Time's up → check-in overlay
  "You came to: <goal>. Did you do it?"
    [Done ✓]                  → close session, offer to close the tab
    [5 more min] + reason     → extend once per reason; logged
    [I'm drifting]            → logged honestly; offer to close the tab or set a new intention
```

### Keeping the prompt from becoming wallpaper

- Only **sites you flag** trigger it (seeded with YouTube, X, Reddit, Instagram, TikTok, LinkedIn, Facebook, news sites; editable).
- **Repeat visits get harder questions:** on the 3rd visit to the same site within 60 min, the card shows the last goals and asks "What's different from 20 minutes ago?"
- **Your history on the card:** e.g. "Last 5 visits here: estimated 25 min · actual 2h 10m."
- **Low-effort goals don't count:** "idk", "nothing" and "just checking" fail validation with a light message ("Be specific: what would 'done' look like?").

## AI handoff (no API key)

- One prompt template per category, filled with the goal text, the site, and today's date. Example (research):
  > I was about to search <site> to: "<goal>". Do this for me: give a concise, sourced answer, list the 3–5 most useful findings, and say what's still uncertain. Keep it under 300 words.
- **Open in Claude:** `https://claude.ai/new?q=<prompt>`
- **Open in ChatGPT:** `https://chatgpt.com/?q=<prompt>`
- **Gemini:** has no reliable prefill parameter, so copy the prompt to the clipboard and open `gemini.google.com`.
- A handoff ends the session with outcome `delegated`. It also records the time saved: your estimate minus 1 minute.

## Dashboard (extension page)

Headline metrics, in this order:

1. **Estimate accuracy:** median of actual ÷ estimated time, with a trend line. The number that matters most.
2. **On-target rate:** share of sessions finished within the estimate (+1 min of slack).
3. **Time on flagged sites:** per day, split into intentional time (within estimate) and overrun.
4. **Handoffs:** count, estimated time saved, and a list of the prompts used (re-openable).
5. **Honesty log:** "I'm drifting" admissions per week, framed neutrally, never as shame.
6. **Per-site table:** visits, average estimate, average actual, top goals.

Plus a session history list showing each session's goal, site, estimate vs actual, and outcome.

## Data model

```ts
type Category = 'research' | 'catch_up' | 'task' | 'leisure';
type Outcome  = 'done' | 'drifted' | 'delegated' | 'abandoned'; // abandoned = tab closed mid-session

interface Session {
  id: string;
  site: string;            // hostname
  goal: string;
  category: Category;
  estimateMin: number;
  startedAt: number;       // epoch ms
  endedAt?: number;
  activeMs: number;        // only time the tab was in focus
  extensions: { reason: string; min: number; at: number }[];
  outcome?: Outcome;
  handoff?: { target: 'claude' | 'chatgpt' | 'gemini' | 'copy'; prompt: string };
}

interface Settings {
  flaggedSites: string[];
  graceMinutes: number;     // default 1
  repeatWindowMin: number;  // default 60
}
```

## Tech

- **WXT** (an MV3 extension framework) + TypeScript + React for the dashboard and options pages.
- Overlay injected by a content script into a **Shadow DOM** root, so site CSS can't break it.
- Timers run in the content script: time counts only while the tab is visible and focused, and is saved every 5 seconds.
- Storage: `chrome.storage.local` for settings and sessions (with `unlimitedStorage`), readable from every part of the extension.
- No backend, no analytics.

## Out of scope for v1

- Running AI tasks directly (API keys)
- Accounts and sync
- Mobile: next is Android (accessibility service) or iOS (Shortcuts "when app opens" automation)
- A native desktop app (Tauri), only if the browser turns out not to be enough
- Escalating friction or hard blocks

## How we'll know it works (personal test, 2 weeks)

- Estimate accuracy moves toward 1.0×.
- Time on flagged sites drops week over week.
- You're still using it on day 14 instead of having switched it off. That last one is the real test.
