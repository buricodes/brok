import type { Agent } from '../../types/data.ts';

export const faceOf = (agent: Agent) => ({
  id: agent.id,
  name: agent.name,
  color: agent.faceColor || agent.avatarColor || '',
  shape: agent.avatarShape || '',
});
