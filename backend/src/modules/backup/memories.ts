import { db, now, rid, save } from '../../lib/store.ts';

const SHORTEST_FACT = 4;
const LONGEST_FACT = 399;

const factsIn = (text: unknown) =>
  String(text || '')
    .split('\n')
    .map(line => line.replace(/^\s*([-*•]|\d+[.)])\s*/, '').trim())
    .filter(line => line.length >= SHORTEST_FACT && line.length <= LONGEST_FACT);

export function importMemories(text: unknown, agentId: string) {
  const facts = factsIn(text);
  const known = new Set(db.memories.map(memory => memory.text.trim().toLowerCase()));
  let added = 0;
  for (const fact of facts) {
    if (known.has(fact.toLowerCase())) continue;
    db.memories.push({ id: rid('mem_'), text: fact, agentId, createdAt: now() });
    known.add(fact.toLowerCase());
    added++;
  }
  save();
  return { added, skipped: facts.length - added };
}
