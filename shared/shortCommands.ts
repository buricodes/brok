const PLAIN_COMMANDS = [
  'down',
  'up',
  'more',
  'top',
  'bottom',
  'next',
  'previous',
  'back',
  'forward',
  'newTab',
  'nextTab',
  'previousTab',
  'reopenTab',
  'zoomIn',
  'zoomOut',
  'zoomReset',
] as const;
export type ShortCommand = (typeof PLAIN_COMMANDS)[number];

const BEFORE = '(?:(?:hey|okay|ok|now|and|please|brok|just|can you|a (?:bit|little)|further|keep) )*';
const AFTER = '(?: (?:a (?:bit|little)(?: more)?|more|again|further|please|now|brok))*';

const WORDS: Record<ShortCommand, string> = {
  down: '(?:(?:scroll|scrolling|go|move|page) )?(?:further )?(?:down|lower)',
  up: '(?:(?:scroll|scrolling|go|move|page) )?(?:further )?(?:up|higher)',
  more: '(?:a (?:bit|little) )?more|keep (?:going|scrolling)',
  top: '(?:(?:scroll|go) )?(?:back )?(?:up )?to the (?:very )?(?:top|start)(?: of the page)?',
  bottom: '(?:(?:scroll|go) )?(?:down )?to the (?:very )?(?:bottom|end)(?: of the page)?',
  next: '(?:(?:go )?to )?(?:the )?next(?: (?:one|page|slide|picture|photo|image))?',
  previous: '(?:(?:go )?to )?(?:the )?previous(?: (?:one|page|slide|picture|photo|image))?',
  back: '(?:go )?back(?: (?:one|a) page)?',
  forward: 'go forward|(?:go )?forward (?:one|a) page',
  newTab: '(?:open )?(?:a )?new tab',
  nextTab: '(?:(?:go|switch) to )?(?:the )?next tab',
  previousTab: '(?:(?:go|switch) to )?(?:the )?previous tab',
  reopenTab: 'reopen (?:the |that )?(?:last |closed |last closed )?tab',
  zoomIn: 'zoom in',
  zoomOut: 'zoom out',
  zoomReset: 'reset (?:the )?zoom',
};

const COMMANDS = PLAIN_COMMANDS.map(command => ({
  command,
  pattern: new RegExp(`^${BEFORE}(?:${WORDS[command]})${AFTER}$`),
}));

const NAMED =
  /^(?:(?:hey|okay|ok|now|please|brok|just|can you) )*(?:click|press|tap)(?: on)? (?:the )?(.+?)(?: (?:button|link|tab))?(?: (?:please|now|brok))*$/;
const NOT_A_NAME =
  /^(?:it|this|that|there|here|one|them|enter|return|escape|space|tab|play|pause|\d+)$|\b(?:and|then|until|when|if|or|after|in the|in my|times|key|command|control|option|shift|first|second|third|last)\b/;
const LONGEST_NAME_WORDS = 5;

export const plain = (said: string) =>
  said
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

export function shortCommandIn(said: string): ShortCommand | null {
  const words = plain(said);
  return COMMANDS.find(({ pattern }) => pattern.test(words))?.command ?? null;
}

export function controlNamedIn(said: string): string | null {
  const name = NAMED.exec(plain(said))?.[1];
  if (!name || NOT_A_NAME.test(name) || name.split(' ').length > LONGEST_NAME_WORDS) return null;
  return name;
}

export const isGentle = (said: string) => /\b(?:bit|little)\b/.test(plain(said));
