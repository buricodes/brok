import type { Bot } from '@shared/window.ts';
import type { MaybeItem } from '@/components/contextMenu/ContextMenus.ts';
import { foldGroup, placeBot, renameGroup, startGroupWith, takeGroupApart } from '../actions/arrangement.tsx';
import { team } from '../state/team.ts';
import type { Menu } from './entries.tsx';

export function arrangingItems(bot: Bot): MaybeItem[] {
  if (bot.hidden) return [];
  const { pins, groups } = team.state.arrangement;
  const isAtTheTop = pins.includes(bot.id);
  const ownGroup = groups.find(({ botIds }) => botIds.includes(bot.id));
  const others = groups.filter(group => group !== ownGroup);
  return [
    {
      label: isAtTheTop ? 'Take away from the top' : 'Keep at the top',
      icon: 'pin',
      run: () => placeBot(bot.id, { kind: isAtTheTop ? 'list' : 'top' }),
    },
    {
      label: 'Move to a group',
      icon: 'folder',
      sub: () => [
        ...others.map(({ id, name }): MaybeItem => ({
          label: `Move to ${name}`,
          icon: 'folder',
          run: () => placeBot(bot.id, { kind: 'group', groupId: id }),
        })),
        ownGroup && {
          label: 'Take out of the group',
          icon: 'less',
          run: () => placeBot(bot.id, { kind: 'list' }),
        },
        { label: 'New group…', icon: 'edit', run: () => startGroupWith(bot) },
      ],
    },
  ];
}

export function groupMenu({ dataset }: HTMLElement): Menu | null {
  const group = team.state.arrangement.groups.find(({ id }) => id === dataset.group);
  if (!group) return null;
  const { id, name, isClosed } = group;
  return {
    title: name,
    items: [
      { label: isClosed ? 'Open' : 'Close', icon: 'folder', run: () => foldGroup(id, !isClosed) },
      { label: 'Rename', icon: 'edit', run: () => renameGroup(id, name) },
      { label: 'Take the group apart', icon: 'less', run: () => takeGroupApart(id) },
    ],
  };
}
