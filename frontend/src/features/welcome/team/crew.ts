import type { Outside, TeamMember } from '../desk/window.ts';

const MOST = 7;
const LONGEST = 110;
const ABOUT_BROK =
  'is yours from the start. Say what you need in plain words, and Brok does it or finds a Bot for it.';

export const crewOf = ({ team }: Outside) =>
  team()
    .sort((one, other) => Number(other.isMain) - Number(one.isMain))
    .slice(0, MOST);

export function introductionOf({ isMain, purpose }: TeamMember) {
  if (isMain) return ABOUT_BROK;
  if (!purpose) return 'is on your team.';
  return `is here for this: ${purpose.replace(/\.$/, '').slice(0, LONGEST)}.`;
}
