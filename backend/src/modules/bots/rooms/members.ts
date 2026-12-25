import { now } from '../../../lib/store.ts';
import type { Agent } from '../../../types/data.ts';
import { botOf, makeRoom, saveBots } from '../repository.ts';
import type { NewBot, NewRoom } from '../types.ts';

const known = (ids?: string[]) => [...new Set(ids || [])].filter(botOf);

export function create(
  { name, description, memberAgentIds }: NewRoom,
  createAgent: (fields: NewBot) => Agent,
): Agent {
  const room = createAgent({ name: name || 'Room', description, purpose: description, title: name });
  makeRoom(room);
  room.memberAgentIds = known(memberAgentIds);
  saveBots();
  return room;
}

export function setMembers(roomId: string, ids?: string[]) {
  const room = botOf(roomId);
  if (!room) return null;
  room.memberAgentIds = known(ids).filter(id => id !== roomId);
  room.updatedAtMs = now();
  saveBots();
  return room;
}
