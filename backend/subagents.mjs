const running = new Map();

export function isChildOf(parentId, childId) {
  return !!running.get(parentId)?.has(childId);
}
export function add(parentId, childId, title) {
  if (!running.has(parentId)) running.set(parentId, new Map());
  running.get(parentId).set(childId, { title: String(title || '').slice(0, 80), startedAt: Date.now() });
}
export function remove(parentId, childId) {
  running.get(parentId)?.delete(childId);
  if (running.get(parentId)?.size === 0) running.delete(parentId);
}
export function clearChild(childId) {
  for (const [parentId, m] of running) {
    m.delete(childId);
    if (m.size === 0) running.delete(parentId);
  }
}
export function forParent(parentId) {
  return [...(running.get(parentId)?.entries() || [])].map(([childId, v]) => ({ childId, ...v }));
}
export function track(parentId, childId, title) {
  if (isChildOf(childId, parentId)) remove(childId, parentId);
  else add(parentId, childId, title);
}
