import type { RowBody } from '@shared/chat.ts';

export type StepKind =
  | 'test'
  | 'down'
  | 'install'
  | 'build'
  | 'run'
  | 'edit'
  | 'read'
  | 'search'
  | 'websearch'
  | 'web'
  | 'talk'
  | 'plan'
  | 'app'
  | 'other';

interface KindWords {
  icon: StepIconName;
  doing: string;
  now: string;
  before: string;
}
export type StepIconName =
  | 'read'
  | 'run'
  | 'edit'
  | 'search'
  | 'web'
  | 'down'
  | 'check'
  | 'cross'
  | 'test'
  | 'build'
  | 'talk'
  | 'plan'
  | 'more'
  | 'stop'
  | 'chevron'
  | 'spark';

const words = (icon: StepIconName, doing: string, now = '', before = now): KindWords => ({
  icon,
  doing,
  now,
  before,
});

export const KIND_WORDS: Record<StepKind, KindWords> = {
  test: words('test', 'testing', 'Running', 'Ran'),
  down: words('down', 'downloading', 'Downloading with', 'Downloaded with'),
  install: words('down', 'installing', 'Installing with', 'Installed with'),
  build: words('build', 'building', 'Building with', 'Built with'),
  run: words('run', 'running commands', 'Running', 'Ran'),
  edit: words('edit', 'coding', 'Editing', 'Edited'),
  read: words('read', 'reading', 'Reading', 'Read'),
  search: words('search', 'looking through files', 'Searching', 'Searched'),
  websearch: words('search', 'researching', 'Searching the web for', 'Searched the web for'),
  web: words('web', 'browsing', 'On', 'Visited'),
  talk: words('talk', 'checking with a Bot', 'Asking', 'Asked'),
  plan: words('plan', 'planning', 'Updating the plan', 'Updated the plan'),
  app: words('spark', 'working in your apps', 'In'),
  other: words('spark', 'working'),
};

const COMMANDS: [RegExp, StepKind][] = [
  [
    /\b(npm (run )?test|pnpm test|yarn test|jest|vitest|pytest|go test|cargo test|node --test|mocha|playwright test|rspec|phpunit)\b/,
    'test',
  ],
  [/\b(curl|wget|ollama pull|git clone|docker pull|huggingface-cli download|hf download|yt-dlp)\b/, 'down'],
  [
    /\b(npm (i|install|ci)|pnpm (i|install|add)|yarn (add|install)|brew install|pip3? install|uv (pip|add|sync)|cargo install|apt(-get)? install|gem install)\b/,
    'install',
  ],
  [
    /\b(npm run build|pnpm build|yarn build|make\b|tsc\b|cargo build|go build|xcodebuild|swift build|vite build|next build|node-gyp|package-mascot|electron-packager)\b/,
    'build',
  ],
];

const TOOLS: [RegExp, StepKind][] = [
  [/^(useApp|appTools)$/, 'app'],
  [/^(editFile|writeFile|editNotebook)$/, 'edit'],
  [/^readFile$/, 'read'],
  [/^(findFiles|searchFiles)$/, 'search'],
  [/^searchWeb$/, 'websearch'],
  [/^readWebPage$|^browser|^playwright|navigate|screenshot|click/i, 'web'],
  [/^(delegateTask|messageBot|askBot)$/, 'talk'],
  [/^(updatePlan|task|listTasks)$/, 'plan'],
];

const kindIn = (list: [RegExp, StepKind][], text: string) =>
  list.find(([pattern]) => pattern.test(text))?.[1];

export function stepKindOf({ name = '', detail, summary }: RowBody): StepKind {
  if (name === 'runCommand') return kindIn(COMMANDS, detail?.cmd || summary || '') ?? 'run';
  return kindIn(TOOLS, name) ?? 'other';
}
