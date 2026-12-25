import { vi } from 'vitest';
import type { Routine } from '@shared/routines.ts';
import type { Watch, WatchDraft } from '@shared/watches.ts';
import { showWithQueries, TEAM } from '@/testing/access.tsx';
import { RoutinesPage } from './RoutinesPage.tsx';

export const routine = (
  automationId: string,
  name: string,
  look: Partial<Routine['look']> = {},
): Routine => ({
  automationId,
  agentId: 'nova',
  name,
  triggerDescription: 'Every day at 9:00',
  enabled: true,
  look: {
    runs: [],
    when: null,
    only: '',
    passed: 0,
    on: '',
    inbox: '',
    next: 0,
    calls: [],
    hold: null,
    ...look,
  },
});

export const watch = (id: string, name: string, more: Partial<Watch> = {}): Watch => ({
  id,
  agentId: 'nova',
  name,
  kind: 'page',
  url: 'https://shop.example/a',
  app: '',
  where: 'shop.example',
  every: 30,
  often: 'every 30 minutes',
  on: true,
  cond: { is: 'lower', say: 'It gets cheaper' },
  conds: [{ is: 'lower', say: 'It gets cheaper' }],
  then: '',
  sees: '£950',
  busy: false,
  fault: null,
  lastAt: Date.now(),
  last: 0,
  marks: [0, 1],
  today: 0,
  events: [],
  createdAt: Date.now(),
  ...more,
});

export const draft: WatchDraft = {
  id: 'draft',
  status: 'ask',
  kind: 'page',
  agentId: 'brok',
  name: 'Price of a lamp',
  url: 'https://lamp.example',
  where: 'lamp.example',
  picture: 0,
  part: '',
  text: '£120',
  then: '',
  fault: '',
  parts: [],
  conds: [{ is: 'any', say: 'It changes at all' }],
  cond: { is: 'any', say: 'It changes at all' },
  every: 30,
  often: [{ m: 30, say: 'Every 30 minutes' }],
  watchId: '',
  count: null,
};

export function showRoutines() {
  const actions = {
    onPage: vi.fn(),
    onSay: vi.fn(),
    onOpenChat: vi.fn(),
    onTakeOver: vi.fn(),
    onOpenApps: vi.fn(),
    onNote: vi.fn(),
  };
  const team = () => ({ bots: TEAM.team, mainBot: TEAM.mainBot });
  const queries = showWithQueries(<RoutinesPage team={team} asked={{ agentId: '' }} {...actions} />);
  return { ...actions, queries };
}
