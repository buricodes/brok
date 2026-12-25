type Kinds = [kind: string, words: RegExp][];
const COMMANDS: Kinds = [
  [
    'test',
    /\b(npm|pnpm|yarn|bun) (run )?test|\b(jest|vitest|pytest|playwright test|go test|cargo test|node --test)\b/,
  ],
  [
    'down',
    /\b(ollama pull|wget|aria2c|yt-dlp|git clone|hf download|huggingface-cli download)\b|\bcurl\b.*\s-[a-zA-Z]*[oO]\b/,
  ],
  [
    'build',
    /\b(npm|pnpm|yarn|bun) (i|ci|install|add|run build)\b|\b(pip3?|brew|cargo|gem) (install|build)\b|\b(make|xcodebuild|docker build|tsc|vite build)\b/,
  ],
  [
    'files',
    /\b(find|ls|du|md5|md5sum|shasum|sha256sum|cksum|fdupes|grep|rg|mdfind|cat|head|tail|wc|stat|tree|sort|cp|mv)\b/,
  ],
];
const TOOLS: Kinds = [
  ['app', /^(useApp|appTools|connectApp)$/],
  ['mail', /email|mail/i],
  ['talk', /message|delegate|askBot|imessage|whatsapp/i],
  ['media', /image|video|screenshot|seeScreen/i],
  ['web', /web|browse|navigate|^click|url|computer/i],
  ['code', /^(edit|write)|notebook|draft|save/i],
  ['files', /read|find|search|open|list|library/i],
  ['plan', /plan|task|routine/i],
];
const WORDS: Record<string, string> & { other: string } = {
  test: 'testing',
  down: 'downloading',
  build: 'building',
  files: 'looking through files',
  run: 'running things',
  mail: 'checking email',
  talk: 'talking to the team',
  media: 'working on pictures',
  web: 'browsing',
  code: 'writing',
  plan: 'planning',
  app: 'working in your apps',
  think: 'thinking',
  other: 'working',
};
const match = (list: Kinds, text: string) => list.find(([, words]) => words.test(text))?.[0];

export const stepKind = (name: string, command = '') =>
  name === 'runCommand' ? match(COMMANDS, command) || 'run' : match(TOOLS, name) || 'other';
export const stepWord = (kind: string) => WORDS[kind] || WORDS.other;
