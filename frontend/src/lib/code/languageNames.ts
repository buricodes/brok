const NAMES = {
  js: 'js javascript mjs cjs jsx ts tsx typescript mts',
  py: 'py python python3',
  sh: 'sh bash zsh shell console terminal fish dockerfile docker makefile',
  go: 'go golang',
  rust: 'rust rs',
  swift: 'swift',
  c: 'c h cpp c++ cc hpp cs csharp java kotlin kt scala dart php objc objective-c groovy glsl',
  rb: 'rb ruby elixir ex',
  sql: 'sql postgres postgresql mysql sqlite psql',
  json: 'json jsonc json5 ndjson',
  css: 'css scss less sass',
  html: 'html xml svg vue svelte htm plist',
  yaml: 'yaml yml toml ini env conf',
};

const TITLES: Record<string, string> = {
  js: 'JavaScript',
  javascript: 'JavaScript',
  mjs: 'JavaScript',
  cjs: 'JavaScript',
  jsx: 'JavaScript',
  ts: 'TypeScript',
  tsx: 'TypeScript',
  typescript: 'TypeScript',
  py: 'Python',
  python: 'Python',
  sh: 'Terminal',
  bash: 'Terminal',
  zsh: 'Terminal',
  shell: 'Terminal',
  console: 'Terminal',
  terminal: 'Terminal',
  golang: 'Go',
  rs: 'Rust',
  cpp: 'C++',
  'c++': 'C++',
  cs: 'C#',
  csharp: 'C#',
  kt: 'Kotlin',
  rb: 'Ruby',
  yml: 'YAML',
  md: 'Markdown',
  diff: 'Changes',
  patch: 'Changes',
  docker: 'Dockerfile',
  objc: 'Objective-C',
};

const IN_CAPITALS = new Set('html css json sql xml svg yaml toml ini php glsl csv scss'.split(' '));
const PLAIN = new Set(['', 'text', 'txt', 'plaintext']);
type Family = keyof typeof NAMES;

const FAMILY_OF = new Map(
  (Object.keys(NAMES) as Family[]).flatMap(family =>
    NAMES[family].split(' ').map(name => [name, family] as const),
  ),
);

export const familyOf = (language: string) => FAMILY_OF.get(language);

export function titleOf(language: string) {
  if (Object.hasOwn(TITLES, language)) return TITLES[language] ?? '';
  if (IN_CAPITALS.has(language)) return language.toUpperCase();
  return PLAIN.has(language) ? 'Text' : language.charAt(0).toUpperCase() + language.slice(1);
}
