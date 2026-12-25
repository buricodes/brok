import { slug } from './naming.ts';
import { changedAt, isSaved, madeAt, readSkill, readVersion, swapIn, versions } from './repository.ts';
import { tellWindow } from './saving.ts';
import type { SkillFile, SkillVersion } from './types.ts';

const MOST_SHOWN = 40;
const LONGEST_BODY = 200_000;
const CURRENT = 0;

const textOf = ({ body }: SkillFile) => body.replace(/\r/g, '').trim();

function allVersions(agentId: string, id: unknown): SkillVersion[] {
  const past = versions(agentId, id).slice(0, MOST_SHOWN).reverse();
  const earlier = past.map((version, index) => ({
    key: version,
    at: index ? past[index - 1]! : madeAt(agentId, id),
    body: textOf(readVersion(agentId, id, version)),
  }));
  const changed = changedAt(agentId, id);
  const current = {
    key: CURRENT,
    at: past.length ? Math.max(past.at(-1)!, changed) : changed,
    body: textOf(readSkill(agentId, id)),
  };
  return [...earlier, current];
}

export function story(agentId: string, id: unknown) {
  if (!isSaved(agentId, id)) throw new Error('That skill is not there any more.');
  const { name, description } = readSkill(agentId, id);
  const all = allVersions(agentId, id);
  const different = all.filter(({ key, body }, index) => key === CURRENT || body !== all[index + 1]!.body);
  return {
    id: slug(id),
    name,
    description,
    cut: versions(agentId, id).length > MOST_SHOWN,
    versions: different.map(({ key, at, body }) => ({ key, at, body: body.slice(0, LONGEST_BODY) })),
  };
}

export function useVersion(agentId: string, id: unknown, key: unknown, isUndo?: boolean) {
  const version = Number(key);
  const kept = versions(agentId, id);
  if (!isSaved(agentId, id) || !kept.includes(version)) throw new Error('That version is not kept any more.');
  const undo = Math.max(Date.now(), (kept[0] || 0) + 1);
  swapIn(agentId, id, version, isUndo ? null : undo);
  tellWindow(agentId);
  return { undo };
}

export function rollback(agentId: string, id: unknown) {
  const [newest] = versions(agentId, id);
  if (!newest) throw new Error('There is no earlier version of this skill.');
  useVersion(agentId, id, newest);
  return { restored: newest };
}
