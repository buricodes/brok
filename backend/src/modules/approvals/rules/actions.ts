import { back, list, remove, setLevel } from './change.ts';
import { write } from './write.ts';
import type { Level } from '../types.ts';

interface OneRule {
  id?: string;
}

export const OPS = {
  rules: () => list(),
  'rule-add': async ({ text }: { text?: string }) => {
    const { id } = await write(text);
    return { id, ...list() };
  },
  'rule-set': ({ id, level }: OneRule & { level?: string }) => {
    setLevel(String(id), String(level) as Level);
    return list();
  },
  'rule-remove': ({ id }: OneRule) => {
    remove(String(id));
    return list();
  },
  'rule-back': ({ id }: OneRule) => {
    back(String(id));
    return list();
  },
};
