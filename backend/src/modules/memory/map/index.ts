import { agents, mainBotId } from '../repository.ts';
import { startMap } from './draft.ts';
import { addLibrary } from './library.ts';
import { addBots, addEmail, addInbox, addMemories, addRooms, addRoutines, addTasks } from './team.ts';
import { weave } from './weave.ts';

const ROOM = 2;

export function graph() {
  const map = startMap(mainBotId());
  const bots = agents().filter(({ kind }) => kind !== ROOM);
  const rooms = agents().filter(({ kind }) => kind === ROOM);
  addBots(map, bots);
  addRooms(map, rooms);
  addMemories(map);
  addLibrary(map, bots);
  addRoutines(map);
  addInbox(map);
  addEmail(map);
  addTasks(map, bots);
  weave(map);
  return { nodes: map.nodes, links: map.links, main: map.main };
}
