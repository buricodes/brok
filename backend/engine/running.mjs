import * as BotComputer from '../box.mjs';

export const running = new Map();
export const runningIds = () => [...running.keys()];
BotComputer.setBusy(runningIds);
