import fs from 'node:fs';
import path from 'node:path';
import { LIBRARY } from './folders.ts';
import { groupsOf } from './groups.ts';
import type { IndexedClip, ShelfItem } from './types.ts';

type SavedIndex = (IndexedClip | null)[] | { items?: (IndexedClip | null)[] };

interface ClipOnDisk {
  file: string;
  story: Partial<ShelfItem>;
}

async function readIndex(): Promise<SavedIndex> {
  try {
    return JSON.parse(await fs.promises.readFile(path.join(LIBRARY, 'index.json'), 'utf8'));
  } catch {
    return [];
  }
}

const searchWords = (clip: IndexedClip) =>
  [clip.topics, clip.people, clip.scene, clip.emotion, clip.useWhen, clip.notes, clip.proof]
    .flat()
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

function storyOf(clip: IndexedClip, keeper: string): Partial<ShelfItem> {
  const day = Date.parse(clip.collected || '');
  return {
    ...(day ? { at: day } : {}),
    bot: keeper,
    from: String(clip.handle || ''),
    g: groupsOf(clip),
    len: Number(clip.duration_s) || 0,
    words: searchWords(clip),
  };
}

export async function indexedClips(keeper: string): Promise<ClipOnDisk[]> {
  const index = await readIndex();
  const clips = Array.isArray(index) ? index : index.items || [];
  return clips.flatMap(clip => {
    if (!clip?.file) return [];
    const file = path.resolve(LIBRARY, String(clip.file));
    return file.startsWith(LIBRARY + path.sep) ? [{ file, story: storyOf(clip, keeper) }] : [];
  });
}
