import type { BotLook } from '@shared/usage.ts';

export interface TeamMember extends BotLook {
  avatarUrl?: string;
}

export const listed = (names: string[]) =>
  names.length === 1 ? String(names[0]) : `${names.slice(0, -1).join(', ')} and ${String(names.at(-1))}`;

const MOST_NAMED = 4;

export function whoMayUse(team: TeamMember[], botIds: string[]) {
  const names = team.filter(bot => botIds.includes(bot.id)).map(bot => bot.name);
  if (!names.length) return 'Nobody yet';
  if (names.length === 1) return team.length === 1 ? String(names[0]) : `Only ${names[0]}`;
  if (names.length === team.length) return 'Every Bot';
  return names.length > MOST_NAMED ? `${names.length} Bots` : listed(names);
}
