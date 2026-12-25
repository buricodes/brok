import type { App, AppRules, Apps } from '@shared/apps.ts';
import type { Plugins } from '@shared/plugins.ts';

export const testApp = (id: string, more: Partial<App> = {}): App => ({
  id,
  kind: id.split('~')[0] ?? id,
  name: 'Notion',
  label: '',
  full: 'Notion',
  at: 1,
  bots: ['brok'],
  state: 'in',
  wait: false,
  fault: '',
  ...more,
});

export const testApps = (apps: App[]): Apps => ({
  apps,
  catalog: [
    { id: 'notion', name: 'Notion', words: 'notes' },
    { id: 'linear', name: 'Linear', words: 'issues' },
  ],
  main: 'brok',
  faults: {},
});

export const testPlugins = (): Plugins => ({
  servers: [{ name: 'files', target: 'npx files', bots: [], enabled: true }],
  keys: { team: true, bots: [], port: 9 },
  bots: [
    { id: 'brok', name: 'Brok' },
    { id: 'nova', name: 'Nova' },
  ],
  cli: '/made/up/brok',
  mcp: '/made/up/brok-mcp',
  onPath: true,
});

export const testRules = (): AppRules => ({
  bots: ['brok', 'nova'],
  full: [],
  tools: [
    { id: 'find', name: 'Find pages', about: '', reads: true, fresh: false },
    { id: 'write', name: 'Write a page', about: '', reads: false, fresh: true },
  ],
  rules: { brok: { find: 'always', write: 'ask' }, nova: { find: 'never', write: 'never' } },
});
