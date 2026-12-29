import path from 'node:path';
import * as Config from '../../../config/config.ts';
import { browserUrlFor } from '../../browser/index.ts';
import { lookUrlFor, urlFor } from '../../tools/index.ts';
import * as Platform from '../../../lib/platform.ts';
import * as Privacy from '../../privacy/index.ts';
import * as Plugins from '../../plugins/index.ts';
import { PORT } from '../../../lib/rpc.ts';
import { claudePrompt } from '../prompt/index.ts';
import { guardedEnvironment } from './ownSettings.ts';
import type { ClaudeTurn } from '../types.ts';

const FALLBACK: Record<string, string> = { opus: 'sonnet', sonnet: 'opus', haiku: 'sonnet' };
const NEVER_OFFERED = ['mcp__browser__browser_run_code', 'mcp__browser__browser_run_code_unsafe'];
const LOCAL_TOOLS = 'Bash,Read,Write,Edit,Glob,Grep,WebFetch';

const secretRules = () => {
  const files = [
    'config.json',
    'brok-db.json',
    'keys.json',
    'team.key',
    'mascot.token',
    'window.key',
    'logins.enc',
    'apps.enc',
    'signins.enc',
    'google.enc',
  ]
    .map(name => `/${path.join(Platform.DATA, name)}`)
    .concat(
      `/${path.join(Platform.DATA, 'claude-accounts')}/**`,
      `/${path.join(Platform.DATA, 'claude-local')}/**`,
      `/${path.join(Platform.DATA, 'day')}/**`,
      `/${path.join(Platform.DATA, 'watch')}/**`,
      `/${path.join(Platform.DATA, 'folder-copies')}/**`,
      `/${path.join(Platform.DATA, 'pages')}/**`,
      `/${path.join(Platform.DATA, 'Partitions')}/**`,
      `/${path.join(Platform.DATA, 'runs')}/**`,
      `/${path.join(Platform.DATA, 'bin')}/**`,
      `/${path.join(Platform.DATA, 'meetings')}/**`,
      `/${path.join(Platform.DATA, 'meeting-audio')}/**`,
      '~/.claude*/.credentials.json',
      '~/.ssh/id_*',
      '~/.aws/credentials',
      '~/Library/Keychains/**',
    );
  return [
    ...files.flatMap(file => [`Read(${file})`, `Edit(${file})`]),
    ...[
      'security find-generic-password',
      'security find-internet-password',
      'security dump-keychain',
      'security export',
      'secret-tool lookup',
      'printenv',
    ].map(command => `Bash(${command}:*)`),
  ];
};

const servers = (agentId: string, hasComputer: boolean) => ({
  brok: { type: 'http', url: urlFor(agentId, PORT) },
  ...(hasComputer ? { browser: { type: 'http', url: browserUrlFor(agentId, PORT) } } : {}),
  ...Plugins.forBot(agentId),
});

const settingsFor = (agentId: string) =>
  JSON.stringify({
    permissions: { deny: secretRules() },
    env: guardedEnvironment(),
    disableAllHooks: false,
    disableSkillShellExecution: true,
    hooks: Privacy.hooksFor(lookUrlFor(agentId, PORT)),
  });

export function claudeArguments({
  agent,
  brain,
  hasComputer,
  fresh,
  session,
}: ClaudeTurn & { session?: string | null }) {
  const blocked = [...NEVER_OFFERED, ...Plugins.blockedTools(agent.id)];
  const local = brain.lane === 'local';
  return [
    '-p',
    ...['--input-format', 'stream-json'],
    '--replay-user-messages',
    ...['--output-format', 'stream-json'],
    '--verbose',
    '--include-partial-messages',
    ...['--append-system-prompt', Privacy.cleanFor(agent.id, claudePrompt(agent, fresh, brain, hasComputer))],
    ...['--permission-mode', 'manual'],
    ...['--permission-prompt-tool', 'mcp__brok__approve'],
    ...['--allowedTools', 'mcp__brok'],
    ...['--mcp-config', JSON.stringify({ mcpServers: servers(agent.id, hasComputer) })],
    ...['--settings', settingsFor(agent.id)],
    ...['--disallowedTools', ...blocked],
    ...(local ? ['--strict-mcp-config', '--tools', LOCAL_TOOLS] : []),
    ...(!local && Config.get().useChrome ? ['--chrome'] : []),
    ...(session ? ['--resume', session] : []),
    ...['--model', brain.model],
    ...(FALLBACK[brain.model] ? ['--fallback-model', FALLBACK[brain.model]!] : []),
  ];
}
