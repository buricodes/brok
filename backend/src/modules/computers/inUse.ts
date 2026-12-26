import { boxName } from './docker.ts';

interface Renewal {
  step: string;
  done: Promise<void>;
}

const HELD_MS = 2 * 60_000;
const lastUse = new Map<string, number>();
const held = new Map<string, number>();
export const renewing = new Map<string, Renewal>();
let workingBots: () => string[] = () => [];

export const setBusy = (listWorking: () => string[]) => {
  workingBots = listWorking;
};

export const noteUse = (name: string) => lastUse.set(name, Date.now());
export const lastUseOf = (name: string) => lastUse.get(name);
export const forgetUse = (name: string) => lastUse.delete(name);

export function hold(agentId: string) {
  const name = boxName(agentId);
  held.set(name, Date.now());
  noteUse(name);
}
export const letGo = (name: string) => held.delete(name);

export const isBusy = (agentId: string) => busyBoxes().has(boxName(agentId));

export function busyBoxes(except?: string) {
  const working = workingBots()
    .filter(id => id !== except)
    .map(boxName);
  const inHand = [...held].filter(([, at]) => Date.now() - at < HELD_MS).map(([name]) => name);
  return new Set([...working, ...inHand, ...renewing.keys()]);
}
