import type { Message } from '@/lib/messages';
import { getSessions } from '@/lib/store';

export default defineBackground(() => {
  browser.runtime.onMessage.addListener((raw, sender) => {
    const msg = raw as Message;
    const tabId = sender.tab?.id;
    switch (msg.type) {
      case 'closeTab':
        if (tabId !== undefined) void browser.tabs.remove(tabId);
        break;
      case 'openTab':
        void browser.tabs.create({ url: msg.url, index: sender.tab ? sender.tab.index + 1 : undefined });
        break;
      case 'badge':
        if (tabId === undefined) break;
        void browser.action.setBadgeText({ tabId, text: msg.text });
        void browser.action.setBadgeBackgroundColor({ tabId, color: msg.over ? '#F2C94C' : '#237A3F' });
        void browser.action.setBadgeTextColor?.({ tabId, color: msg.over ? '#16351F' : '#FFFFFF' });
        break;
    }
    return undefined;
  });

  // Close out sessions whose tabs went away while the browser was running.
  browser.runtime.onStartup.addListener(() => void getSessions());
  browser.tabs.onRemoved.addListener(() => void getSessions());

  browser.runtime.onInstalled.addListener(({ reason }) => {
    if (reason === 'install') void browser.tabs.create({ url: browser.runtime.getURL('/options.html#settings') });
  });
});
