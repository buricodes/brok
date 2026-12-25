import { render } from '@testing-library/react';
import { vi } from 'vitest';
import type { SuggestedBot } from '@shared/helpers.ts';
import type { SetupItem, SetupJob, Welcome } from '@shared/welcome.ts';
import type { WelcomeHandle } from './desk/window.ts';
import { WelcomePage } from './WelcomePage.tsx';

export const setupItem = (more: Partial<SetupItem> = {}): SetupItem => ({
  ready: false,
  any: false,
  how: '',
  auto: ['Open the page', 'Paste the key'],
  hand: ['Make a key', 'Paste it here'],
  cmd: '',
  note: '',
  none: '',
  cannot: false,
  key: '',
  address: false,
  job: null,
  after: '',
  ...more,
});

export const setupJob = (more: Partial<SetupJob> = {}): SetupJob => ({
  state: 'run',
  at: 0,
  warn: '',
  error: '',
  done: 0,
  total: 0,
  ...more,
});

export const READY = setupItem({ ready: true, any: true });

export const welcomeWith = (items: Partial<Welcome['items']> = {}, more: Partial<Welcome> = {}): Welcome => ({
  fresh: true,
  welcomed: false,
  mac: true,
  here: 'this Mac',
  brain: 'claude',
  items: {
    brain: setupItem(),
    voice: setupItem({ key: 'Deepgram key' }),
    notes: setupItem({ auto: [], hand: [] }),
    email: setupItem({ key: 'App password', address: true }),
    ...items,
  },
  about: { folder: null, vaults: [], met: false },
  local: 13,
  mem: 24,
  providers: [{ id: 'openai', name: 'OpenAI' }],
  ...more,
});

export const TOPICS = [
  { id: 'quill', name: 'Quill', shape: 'star', color: 'blue', topic: 'Email', words: 'orders? by email' },
  { id: 'prep', name: 'Prep', shape: 'hex', color: 'green', topic: 'Meetings', words: 'meetings?' },
];

export const suggested = (id: string, more: Partial<SuggestedBot> = {}): SuggestedBot => ({
  id,
  name: id,
  shape: 'star',
  color: 'blue',
  purpose: 'Helps',
  what: 'Keeps watch.',
  first: 'Look around',
  apps: [],
  mail: false,
  made: false,
  because: '',
  agentId: '',
  ...more,
});

export function showWelcome(start: Welcome, more: { item?: string; pickFolders?: undefined } = {}) {
  let handle: WelcomeHandle | undefined;
  const calls = {
    onShowPlace: vi.fn(() => Promise.resolve()),
    onTeamChanged: vi.fn(() => Promise.resolve()),
    onSaid: vi.fn(),
    onLeaving: vi.fn(),
    onGoHome: vi.fn(() => Promise.resolve()),
    onInterview: vi.fn(() => Promise.resolve()),
  };
  const view = render(
    <WelcomePage
      start={start}
      topics={TOPICS}
      mainBot="brok"
      hasLights={false}
      interview={{ title: 'Get to know me', words: 'Six questions' }}
      team={() => [{ id: 'brok', name: 'Brok', shape: 'teardrop', color: 'magenta', isMain: true }]}
      onReady={ready => (handle = ready)}
      {...calls}
      {...more}
    />,
  );
  return { ...calls, unmount: view.unmount, key: (event: KeyboardEvent) => handle?.key(event) };
}
