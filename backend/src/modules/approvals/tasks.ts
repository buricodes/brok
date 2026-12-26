const tasks = new Map<string, string>();

const OUTSIDE = /<(outside_content_\w+)>[\s\S]*?(<\/\1>|$)/g;

export const setTask = (agentId: string, text: unknown) =>
  tasks.set(agentId, String(text || '').replace(OUTSIDE, '(something from outside)'));
export const taskOf = (agentId: string) => tasks.get(agentId) || '';
