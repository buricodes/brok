interface Helper {
  title: string;
  startedAt: number;
}
const running = new Map<string, Map<string, Helper>>();

export function isChildOf(parentId: string, childId: string) {
  return !!running.get(parentId)?.has(childId);
}
export function add(parentId: string, childId: string, title?: string) {
  if (!running.has(parentId)) running.set(parentId, new Map());
  running.get(parentId)!.set(childId, { title: String(title || '').slice(0, 80), startedAt: Date.now() });
}
export function remove(parentId: string, childId: string) {
  running.get(parentId)?.delete(childId);
  if (running.get(parentId)?.size === 0) running.delete(parentId);
}
export function clearChild(childId: string) {
  for (const [parentId, helpers] of running) {
    helpers.delete(childId);
    if (helpers.size === 0) running.delete(parentId);
  }
}
export function forParent(parentId: string) {
  return [...(running.get(parentId)?.entries() || [])].map(([childId, helper]) => ({ childId, ...helper }));
}
export function track(parentId: string, childId: string, title?: string) {
  if (isChildOf(childId, parentId)) remove(childId, parentId);
  else add(parentId, childId, title);
}
