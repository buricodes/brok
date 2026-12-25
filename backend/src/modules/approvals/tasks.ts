const tasks = new Map<string, string>();

export const setTask = (agentId: string, text: unknown) => tasks.set(agentId, String(text || ''));
export const taskOf = (agentId: string) => tasks.get(agentId) || '';
