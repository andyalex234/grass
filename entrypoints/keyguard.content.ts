/**
 * Sites like YouTube listen for keys on window in the capture phase (k pauses, f goes fullscreen, / jumps to
 * search). Those listeners fire before the event reaches the pause card, so typing a goal would trigger them.
 * This runs before any page script, so its listener goes first and swallows keys aimed at the Grass card.
 * The browser still types the character: only page handlers are skipped.
 */
export default defineContentScript({
  matches: ['<all_urls>'],
  runAt: 'document_start',
  main() {
    const guard = (e: Event) => {
      const target = e.target as Element | null;
      if (target?.tagName === 'GRASS-PAUSE') e.stopImmediatePropagation();
    };
    for (const type of ['keydown', 'keyup', 'keypress']) window.addEventListener(type, guard, true);
  },
});
