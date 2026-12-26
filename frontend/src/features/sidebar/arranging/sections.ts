import type { Arrangement } from '@shared/arrangement.ts';
import type { SidebarBot } from '../sidebar.ts';

export interface GroupOfBots {
  id: string;
  name: string;
  isClosed: boolean;
  bots: SidebarBot[];
}
export interface Sections {
  top: SidebarBot[];
  list: SidebarBot[];
  groups: GroupOfBots[];
}

export function sectionsOf(bots: SidebarBot[], { pins, groups }: Arrangement): Sections {
  const shown = new Map(bots.filter(({ isHidden }) => !isHidden).map(bot => [bot.id, bot]));
  const pick = (ids: string[]) => ids.flatMap(id => shown.get(id) ?? []);
  const placed = new Set([...pins, ...groups.flatMap(({ botIds }) => botIds)]);
  return {
    top: pick(pins),
    list: [...shown.values()].filter(({ id }) => !placed.has(id)),
    groups: groups
      .map(({ botIds, ...group }) => ({ ...group, bots: pick(botIds) }))
      .filter(({ bots }) => bots.length > 0),
  };
}
