import type { PicturedBot } from '@/components/BotFace.tsx';

export interface TeamBot extends PicturedBot {
  room?: boolean;
  paused?: boolean;
}
export interface Team {
  bots: TeamBot[];
  mainBot: string;
  working: string[];
  ideas: { text: string; botId: string; note: string }[];
}

const MOST_TO_PICK = 9;
const MOST_BESIDE_MAIN = 6;

export const botOf = (team: Team, id: string): TeamBot =>
  team.bots.find(bot => bot.id === id) ?? { id, name: 'Bot', color: '', shape: '' };

const helpersOf = ({ bots, mainBot }: Team) => bots.filter(bot => !bot.room && bot.id !== mainBot);

export const botsToPick = (team: Team) =>
  [botOf(team, team.mainBot), ...helpersOf(team)].slice(0, MOST_TO_PICK);

export function crewOf(team: Team) {
  const crew = helpersOf(team).slice(0, MOST_BESIDE_MAIN);
  crew.splice(Math.ceil(crew.length / 2), 0, botOf(team, team.mainBot));
  return crew;
}
