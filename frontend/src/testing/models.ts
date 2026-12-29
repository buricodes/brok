import type { Brain, Models } from '@shared/models.ts';

export const OPUS: Brain = {
  via: 'plan',
  model: 'opus',
  provider: '',
  name: 'Opus 5.6',
  where: 'on your plan',
};

export const testModels = (more: Partial<Models> = {}): Models => ({
  ollama: { running: false, version: '', memGB: 24, models: [], pull: null },
  found: [],
  claude: true,
  mode: 'claude',
  bots: [
    { id: 'brok', name: 'Brok', color: 'pink', shape: 'pebble', purpose: '', main: true, brain: OPUS },
    {
      id: 'nova',
      name: 'Nova',
      color: 'cyan',
      shape: 'star',
      purpose: 'Finds news',
      main: false,
      brain: OPUS,
    },
  ],
  defaultModel: 'opus',
  routines: null,
  planOut: { how: 'wait', model: '' },
  server: { url: '', models: [] },
  keys: [],
  names: { opus: 'Opus 5.6', sonnet: 'Sonnet 5.6', haiku: 'Haiku 5.5' },
  ...more,
});
