import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as Config from '../config.mjs';
import { urlFor } from '../mcp.mjs';
import * as Platform from '../platform.mjs';
import * as Plugins from '../plugins.mjs';
import { PORT } from '../rpc.mjs';
import { claudePrompt } from './prompt.mjs';

const PLAYWRIGHT = fileURLToPath(new URL('../node_modules/@playwright/mcp/cli.js', import.meta.url));
const FALLBACK = { opus: 'sonnet', sonnet: 'opus', haiku: 'sonnet' };
const LOCAL_TOOLS = 'Bash,Read,Write,Edit,Glob,Grep,WebFetch';

const secretRules = () => {
  const files = [
    'config.json',
    'brok-db.json',
    'keys.json',
    'team.key',
    'mascot.token',
    'logins.enc',
    'apps.enc',
    'signins.enc',
    'google.enc',
  ]
    .map(f => `/${path.join(Platform.DATA, f)}`)
    .concat(
      `/${path.join(Platform.DATA, 'claude-accounts')}/**`,
      `/${path.join(Platform.DATA, 'claude-local')}/**`,
      `/${path.join(Platform.DATA, 'day')}/**`,
      `/${path.join(Platform.DATA, 'watch')}/**`,
      `/${path.join(Platform.DATA, 'pages')}/**`,
      `/${path.join(Platform.DATA, 'Partitions')}/**`,
      `/${path.join(Platform.DATA, 'meetings')}/**`,
      `/${path.join(Platform.DATA, 'meeting-audio')}/**`,
      '~/.claude*/.credentials.json',
      '~/.ssh/id_*',
      '~/.aws/credentials',
      '~/Library/Keychains/**',
    );
  return [
    ...files.flatMap(f => [`Read(${f})`, `Edit(${f})`]),
    ...[
      'security find-generic-password',
      'security find-internet-password',
      'security dump-keychain',
      'security export',
      'secret-tool lookup',
      'printenv',
    ].map(c => `Bash(${c}:*)`),
  ];
};

const browserServer = computer => ({
  command: process.execPath,
  args: [PLAYWRIGHT, '--cdp-endpoint', `http://127.0.0.1:${computer.cdp}`],
  env: { ELECTRON_RUN_AS_NODE: '1' },
});
const servers = (agentId, computer) => ({
  brok: { type: 'http', url: urlFor(agentId, PORT) },
  ...(computer?.cdp ? { browser: browserServer(computer) } : {}),
  ...Plugins.forBot(agentId),
});

export function claudeArguments({ agent, brain, computer, fresh, session }) {
  const blocked = Plugins.blockedTools(agent.id);
  const local = brain.lane === 'local';
  return [
    '-p',
    ...['--input-format', 'stream-json'],
    '--replay-user-messages',
    ...['--output-format', 'stream-json'],
    '--verbose',
    '--include-partial-messages',
    ...['--append-system-prompt', claudePrompt(agent, fresh, brain, !!computer?.cdp)],
    ...['--permission-mode', 'manual'],
    ...['--permission-prompt-tool', 'mcp__brok__approve'],
    ...['--allowedTools', 'mcp__brok'],
    ...['--mcp-config', JSON.stringify({ mcpServers: servers(agent.id, computer) })],
    ...['--settings', JSON.stringify({ permissions: { deny: secretRules() } })],
    ...(blocked.length ? ['--disallowedTools', ...blocked] : []),
    ...(local ? ['--strict-mcp-config', '--tools', LOCAL_TOOLS] : []),
    ...(!local && Config.get().useChrome ? ['--chrome'] : []),
    ...(session ? ['--resume', session] : []),
    ...['--model', brain.model],
    ...(FALLBACK[brain.model] ? ['--fallback-model', FALLBACK[brain.model]] : []),
  ];
}
