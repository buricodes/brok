import type { Arrangement, BotGroup, BotPlace } from '../../../shared/arrangement.ts';
import { rid } from '../../lib/store.ts';
import { botOf, saveArrangement, savedArrangement } from './repository.ts';

const MOST_PINS = 6;
const MOST_GROUPS = 20;

const isThere = (id: string) => !!botOf(id);
const isShown = (id: string) => !botOf(id)?.hidden;
const without = (ids: string[], id: string) => ids.filter(each => each !== id);
const isCalled = (group: BotGroup, name: string) => group.name.toLowerCase() === name.toLowerCase();

export function current(): Arrangement {
  const { pins, groups } = savedArrangement();
  return {
    pins: pins.filter(isThere),
    groups: groups
      .map(group => ({ ...group, botIds: group.botIds.filter(isThere) }))
      .filter(({ botIds }) => botIds.length > 0),
  };
}

function keep(arrangement: Arrangement) {
  saveArrangement({ ...arrangement, groups: arrangement.groups.filter(({ botIds }) => botIds.length > 0) });
  return current();
}

const takeOut = ({ pins, groups }: Arrangement, botId: string): Arrangement => ({
  pins: without(pins, botId),
  groups: groups.map(group => ({ ...group, botIds: without(group.botIds, botId) })),
});

function pin({ pins, groups }: Arrangement, botId: string, before?: string): Arrangement {
  if (pins.filter(isShown).length >= MOST_PINS)
    throw new Error(`${MOST_PINS} Bots fit at the top. Take one away first.`);
  const at = before ? pins.indexOf(before) : -1;
  return { groups, pins: at < 0 ? [...pins, botId] : pins.toSpliced(at, 0, botId) };
}

function join(arrangement: Arrangement, botId: string, isWanted: (group: BotGroup) => boolean) {
  const group = arrangement.groups.find(isWanted);
  if (!group) return null;
  const joined = { ...group, isClosed: false, botIds: [...group.botIds, botId] };
  return { ...arrangement, groups: arrangement.groups.map(each => (each === group ? joined : each)) };
}

function startGroup(arrangement: Arrangement, botId: string, name: string) {
  if (arrangement.groups.length >= MOST_GROUPS) throw new Error(`${MOST_GROUPS} groups are the most.`);
  const group = { id: rid('grp_'), name, botIds: [botId], isClosed: false };
  return { ...arrangement, groups: [...arrangement.groups, group] };
}

function placeIn(rest: Arrangement, botId: string, place: BotPlace) {
  switch (place.kind) {
    case 'list':
      return rest;
    case 'top':
      return pin(rest, botId, place.before);
    case 'group':
      return join(rest, botId, ({ id }) => id === place.groupId);
    case 'new-group':
      return join(rest, botId, group => isCalled(group, place.name)) ?? startGroup(rest, botId, place.name);
  }
}

export function put(botId: string, place: BotPlace) {
  if (!isThere(botId)) throw new Error('No such Bot');
  const arranged = placeIn(takeOut(current(), botId), botId, place);
  if (!arranged) throw new Error('That group is gone');
  return keep(arranged);
}

function changeGroup(groupId: string, change: Partial<BotGroup>) {
  const { pins, groups } = current();
  return keep({
    pins,
    groups: groups.map(group => (group.id === groupId ? { ...group, ...change } : group)),
  });
}

export const fold = (groupId: string, isClosed: boolean) => changeGroup(groupId, { isClosed });
export function rename(groupId: string, name: string) {
  const isTaken = current().groups.some(group => group.id !== groupId && isCalled(group, name));
  if (isTaken) throw new Error(`You already have a group called ${name}`);
  return changeGroup(groupId, { name });
}
export function takeApart(groupId: string) {
  const { pins, groups } = current();
  return keep({ pins, groups: groups.filter(({ id }) => id !== groupId) });
}
