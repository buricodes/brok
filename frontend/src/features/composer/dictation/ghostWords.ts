export interface GhostWord {
  id: number;
  text: string;
  isSoft: boolean;
}
export interface Around {
  before: string;
  after: string;
}
export interface GhostText {
  lead: string;
  words: GhostWord[];
  tail: string;
  isWaiting: boolean;
}
interface Heard {
  said: string;
  partial?: string;
  changedFrom?: string;
}

export const NO_GHOST: GhostText = { lead: '', words: [], tail: '', isWaiting: false };

export const plainWords = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s']/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

function gapsOf(said: string, { before, after }: Around) {
  const needsBefore = before && said && !/\s$/.test(before);
  const needsAfter = after && said && !/^\s/.test(after);
  return [needsBefore ? ' ' : '', needsAfter ? ' ' : ''];
}

export function joined(said: string, around: Around) {
  const [gapBefore, gapAfter] = gapsOf(said, around);
  return `${around.before}${gapBefore}${said}${gapAfter}${around.after}`;
}

let latestId = 0;

export function ghostOf(old: GhostText, { said, partial = '', changedFrom }: Heard, around: Around) {
  const texts = said.match(/\S+\s*/g) ?? [];
  const firstSoft = texts.length - (partial.match(/\S+/g)?.length ?? 0);
  const known = changedFrom === undefined ? null : new Set(plainWords(changedFrom).split(' '));
  const [gapBefore, gapAfter] = gapsOf(said, around);
  return {
    lead: around.before + gapBefore,
    tail: gapAfter + around.after,
    isWaiting: !said,
    words: texts.map((text, place) => {
      const shown = old.words[place];
      const isNew = !shown || (known && !known.has(plainWords(text)));
      return { id: isNew ? ++latestId : shown.id, text, isSoft: place >= firstSoft };
    }),
  } satisfies GhostText;
}
