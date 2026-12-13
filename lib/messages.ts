import { browser } from 'wxt/browser';

/** Messages from pages and the overlay to the background worker. */
export type Message =
  | { type: 'closeTab' }
  | { type: 'openTab'; url: string }
  | { type: 'badge'; text: string; over: boolean };

export const send = (msg: Message) => browser.runtime.sendMessage(msg);
