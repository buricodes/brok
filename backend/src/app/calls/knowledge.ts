import * as Memory from '../../modules/memory/index.ts';
import * as Skills from '../../modules/skills/index.ts';
import { onCall } from './service.ts';
import type { ForBot } from './service.ts';

type SavedSkill = ForBot & Parameters<typeof Skills.save>[1];
const saveSkill = (skill: SavedSkill) => ({ skill: Skills.save(skill.agentId, skill) });

onCall('ListAgentSkills', ({ agentId }: ForBot) => ({
  skills: Skills.list(agentId).map(({ id, name, description, body }) => ({
    id,
    name,
    description,
    body,
    source: 'bot',
  })),
}));
onCall('AddAgentSkill', saveSkill);
onCall('UpdateAgentSkill', saveSkill);
onCall('RemoveAgentSkill', ({ agentId, name }: ForBot & { name: string }) => {
  Skills.remove(agentId, name);
  return {};
});

onCall('ListUserBotMemories', () => ({
  memories: Memory.confirmed().map(memory => ({
    factId: memory.id,
    text: memory.text,
    learnedAtMs: BigInt(memory.createdAt),
  })),
}));
