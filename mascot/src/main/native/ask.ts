import type { AskMac, AskMacLater, MacHelper } from './types.ts';

export const createAsk =
  (helper: MacHelper): AskMac =>
  (name, given = {}) =>
    JSON.parse(helper.call(name, JSON.stringify(given)));

export const createAskLater =
  (helper: MacHelper): AskMacLater =>
  async (name, given = {}) =>
    JSON.parse(await helper.callAsync(name, JSON.stringify(given)));
