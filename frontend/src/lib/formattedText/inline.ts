import type { Kept } from './marks.ts';
import type { Inline } from './types.ts';

type Reader = (text: string) => Inline[];
interface Rule {
  pattern: RegExp;
  read: (found: string[], readRest: Reader) => { before?: string; inline: Inline };
}

const FULL_PATH = /^(~|\/Users\/|\/tmp\/|\/private\/)\S+$/;
const FILE_LIKE = /^[\w.@~-][\w./@~+-]*$/;
const ENDING = /\.[a-z0-9]{1,5}$/i;
const KNOWN_ENDING =
  /\.(mp4|mov|webm|gif|png|jpe?g|webp|svg|pdf|md|txt|csv|json|html?|docx?|xlsx?|pptx?|mp3|wav|m4a|zip|mjs|js|ts|py)$/i;

const isPath = (code: string) =>
  FULL_PATH.test(code) ||
  (FILE_LIKE.test(code) && ENDING.test(code) && (code.includes('/') || KNOWN_ENDING.test(code)));

const RULES: Rule[] = [
  {
    pattern: /!\[([^\]\u0000\u0001]*)\]\(([^\s\u0000\u0001]+?)\)/g,
    read: ([, name = '', address = '']) => ({ inline: { kind: 'picture', address, name } }),
  },
  {
    pattern: /\[([^\]]+)\]\(((?:https?:|mailto:)[^)\s\u0000\u0001]+)\)/g,
    read: ([, words = '', address = ''], readRest) => ({
      inline: { kind: 'link', address, content: readRest(words) },
    }),
  },
  {
    pattern: /(^|[\s(])(https?:\/\/[^\s<)]+[^\s<).,;:!?'"])/g,
    read: ([, before, address = '']) => ({ before, inline: { kind: 'link', address, content: [address] } }),
  },
  {
    pattern: /\*\*([^*]+)\*\*/g,
    read: ([, words = ''], readRest) => ({ inline: { kind: 'bold', content: readRest(words) } }),
  },
  {
    pattern: /(^|[^*])\*([^*\s][^*]*)\*/g,
    read: ([, before, words = ''], readRest) => ({
      before,
      inline: { kind: 'italic', content: readRest(words) },
    }),
  },
  {
    pattern: /~~([^~]+)~~/g,
    read: ([, words = ''], readRest) => ({ inline: { kind: 'struck', content: readRest(words) } }),
  },
];

export function readInline(text: string, kept: Kept<Inline>): Inline[] {
  const withCode = text.replace(/`([^`\n]+)`/g, (_, code: string) =>
    kept.keep({ kind: 'code', text: code, isPath: isPath(code) }),
  );
  return applyRules(withCode, 0, kept);
}

function applyRules(text: string, from: number, kept: Kept<Inline>): Inline[] {
  const marked = RULES.slice(from).reduce((current, { pattern, read }, index) => {
    const readRest = (words: string) => applyRules(words, from + index + 1, kept);
    return current.replace(pattern, (...found: string[]) => {
      const { before = '', inline } = read(found, readRest);
      return before + kept.keep(inline);
    });
  }, text);
  return kept.putBack(marked);
}
