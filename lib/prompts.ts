import type { Assistant, Category, Settings } from './types';

export const DEFAULT_TEMPLATES: Settings['templates'] = {
  research:
    'I was about to search {site} to: "{goal}". Do it for me instead. Give me the 3 best options or answers, each with a link and a one-line summary, then tell me which one to start with. Keep it under 250 words.',
  catch_up:
    'I was about to open {site} to: "{goal}". Catch me up instead. As of {date}, give me the 5 most important points in short bullets with sources, and flag anything that is still uncertain. Keep it under 200 words.',
};

export function buildPrompt(
  templates: Settings['templates'],
  category: Category,
  goal: string,
  site: string,
  now = new Date(),
): string {
  const tpl = category === 'catch_up' ? templates.catch_up : templates.research;
  const date = now.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
  return tpl.replaceAll('{goal}', goal.trim()).replaceAll('{site}', site).replaceAll('{date}', date);
}

/** Claude and ChatGPT accept a prefilled prompt in the URL. Gemini doesn't, so the prompt is copied first. */
export function handoffUrl(assistant: Assistant, prompt: string): string {
  const q = encodeURIComponent(prompt);
  switch (assistant) {
    case 'claude':
      return `https://claude.ai/new?q=${q}`;
    case 'chatgpt':
      return `https://chatgpt.com/?q=${q}`;
    case 'gemini':
      return 'https://gemini.google.com/app';
  }
}

export const needsClipboard = (assistant: Assistant) => assistant === 'gemini';
