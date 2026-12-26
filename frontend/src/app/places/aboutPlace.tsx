import { AboutPage } from '@/features/about/index.ts';
import { useStore } from '@/lib/Store.ts';
import { note } from '../state/note.ts';
import { team } from '../state/team.ts';

export function AboutPlace() {
  const { main, agents, name } = useStore(team);
  return <AboutPage bots={agents.filter(bot => !bot.room)} mainBot={main} userName={name} onSaid={note} />;
}
