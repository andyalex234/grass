import { send } from './messages';
import { handoffUrl, needsClipboard } from './prompts';
import type { HandoffTarget } from './types';

export async function copyText(text: string, root: Document | ShadowRoot = document): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Some pages block the async clipboard API. Fall back to a hidden textarea.
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
    (root instanceof Document ? root.body : root).appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}

/** Copies when needed, then opens the assistant in a new tab. Returns true when the prompt was copied. */
export async function performHandoff(
  target: HandoffTarget,
  prompt: string,
  root?: Document | ShadowRoot,
): Promise<boolean> {
  if (target === 'copy') return copyText(prompt, root);
  const copied = needsClipboard(target) ? await copyText(prompt, root) : false;
  await send({ type: 'openTab', url: handoffUrl(target, prompt) });
  return copied;
}
