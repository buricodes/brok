import type { CodeLook } from './types.ts';

type LanguageName =
  'js' | 'py' | 'sh' | 'go' | 'rust' | 'swift' | 'c' | 'rb' | 'sql' | 'json' | 'css' | 'html' | 'yaml';
type SpecialPart = [look: CodeLook, pattern: string];
export interface Language {
  comments: string;
  strings: string[];
  keywords: Set<string>;
  ignoresCase?: boolean;
  first?: SpecialPart;
  later?: SpecialPart;
}

const wordsOf = (list: string) => new Set(list.split(' '));
export const NUMBER = '\\b(?:0[xXbBoO][\\da-fA-F_]+|\\d[\\d_]*(?:\\.\\d+)?(?:[eE][+-]?\\d+)?)\\w*';
const DOUBLE_QUOTED = '"(?:\\\\.|[^"\\\\\\n])*"?';
const SINGLE_QUOTED = "'(?:\\\\.|[^'\\\\\\n])*'?";
const BACKTICKED = '`(?:\\\\[\\s\\S]|[^`\\\\])*`?';
const SLASH_COMMENT = '\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?(?:\\*\\/|$)';
const HASH_COMMENT = '(?<![\\w$&{])#[^\\n]*';
export const VALUES = wordsOf('true false null undefined None True False nil NaN Infinity NULL TRUE FALSE');
const C_WORDS =
  'break case catch class const continue default do else enum export extends finally for if implements import in instanceof interface new package private protected public return static super switch this throw throws try typeof void while yield async await from of let var function delete';
export const LANGUAGES: Record<LanguageName, Language> = {
  js: {
    comments: SLASH_COMMENT,
    strings: [DOUBLE_QUOTED, SINGLE_QUOTED, BACKTICKED],
    keywords: wordsOf(C_WORDS + ' as type readonly declare namespace abstract keyof satisfies get set'),
  },
  py: {
    comments: HASH_COMMENT,
    strings: ['"""[\\s\\S]*?(?:"""|$)', "'''[\\s\\S]*?(?:'''|$)", DOUBLE_QUOTED, SINGLE_QUOTED],
    keywords: wordsOf(
      'and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case self',
    ),
  },
  sh: {
    comments: HASH_COMMENT,
    strings: [DOUBLE_QUOTED, "'[^']*'?"],
    keywords: wordsOf(
      'if then else elif fi for while do done case esac function in return export local sudo cd echo exit set source',
    ),
    first: ['property', '\\$\\{?\\w+\\}?|(?<=\\s)--?[a-zA-Z][\\w-]*'],
  },
  go: {
    comments: SLASH_COMMENT,
    strings: [DOUBLE_QUOTED, SINGLE_QUOTED, BACKTICKED],
    keywords: wordsOf(
      'break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var string int error bool',
    ),
  },
  rust: {
    comments: SLASH_COMMENT,
    strings: [DOUBLE_QUOTED, "'(?:\\\\.|[^'\\\\\\n])'"],
    keywords: wordsOf(
      'as async await break const continue crate dyn else enum extern fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait type unsafe use where while',
    ),
  },
  swift: {
    comments: SLASH_COMMENT,
    strings: ['"""[\\s\\S]*?(?:"""|$)', DOUBLE_QUOTED],
    keywords: wordsOf(
      'actor as async await break case catch class continue default defer do else enum extension for func guard if import in init inout internal is let mutating nonisolated override private protocol public repeat return self Self some static struct super switch throw throws try var where while any',
    ),
  },
  c: {
    comments: SLASH_COMMENT,
    strings: [DOUBLE_QUOTED, SINGLE_QUOTED],
    keywords: wordsOf(
      C_WORDS +
        ' auto bool char double float int long short signed unsigned struct union sizeof using namespace template virtual override final string val fun object when data internal sealed foreach echo',
    ),
    first: ['keyword', '^\\s*#\\s*\\w+'],
  },
  rb: {
    comments: HASH_COMMENT,
    strings: [DOUBLE_QUOTED, SINGLE_QUOTED],
    keywords: wordsOf(
      'alias and begin break case class def do else elsif end ensure for if in module next not or redo require rescue retry return self super then undef unless until when while yield',
    ),
    first: ['property', '(?<!:):\\w+|@\\w+'],
  },
  sql: {
    comments: '--[^\\n]*|\\/\\*[\\s\\S]*?(?:\\*\\/|$)',
    strings: [SINGLE_QUOTED, DOUBLE_QUOTED],
    ignoresCase: true,
    keywords: wordsOf(
      'select from where insert into values update set delete create table alter drop index view join left right inner outer full on as and or not null is in between like order by group having limit offset union all distinct case when then else end primary key foreign references default unique with returning exists cascade if begin commit',
    ),
  },
  json: {
    comments: SLASH_COMMENT,
    strings: [],
    keywords: wordsOf(''),
    first: ['property', DOUBLE_QUOTED + '(?=\\s*:)'],
    later: ['string', DOUBLE_QUOTED],
  },
  css: {
    comments: '\\/\\*[\\s\\S]*?(?:\\*\\/|$)',
    strings: [DOUBLE_QUOTED, SINGLE_QUOTED],
    keywords: wordsOf(''),
    first: ['keyword', '@[\\w-]+|![a-z]+'],
    later: ['property', '--[\\w-]+|[\\w-]+(?=\\s*:[^:{}]*[;}\\n])'],
  },
  html: {
    comments: '<!--[\\s\\S]*?(?:-->|$)',
    strings: ['(?<==)"[^"]*"?', "(?<==)'[^']*'?"],
    keywords: wordsOf(''),
    first: ['keyword', '<\\/?[\\w:!-]+|\\/?>'],
    later: ['property', '[\\w:@.-]+(?==["\'])'],
  },
  yaml: {
    comments: HASH_COMMENT,
    strings: [DOUBLE_QUOTED, SINGLE_QUOTED],
    keywords: wordsOf('yes no on off'),
    first: ['property', '^[ \\t]*(?:- +)?[\\w./-]+(?=\\s*[:=])|^\\s*\\[[^\\]\\n]+\\]'],
  },
};
