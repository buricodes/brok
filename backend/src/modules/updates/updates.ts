import * as Platform from '../../lib/platform.ts';
import { db, now, save } from '../../lib/store.ts';
import { Attention } from '../approvals/index.ts';
import * as Inbox from '../inbox/index.ts';
import { canInstall, REPO, runInstaller } from './installer.ts';
import type { UpdateNews } from './types.ts';
import { newer, VERSION } from './version.ts';

interface Release {
  tag_name?: string;
  body?: string;
  html_url?: string;
  published_at?: string;
}

const FIRST_LOOK_MS = 20_000;
const LOOK_EVERY_MS = 6 * 60 * 60_000;
const ANSWER_MS = 15_000;
const INSTALL_MS = 10 * 60_000;
const LONGEST_NOTES = 4000;

const saved = () => (db.update ??= {});

function remember(news: UpdateNews) {
  Object.assign(saved(), news);
  save();
}

export function state() {
  const news = saved();
  return {
    current: VERSION,
    latest: news.latest || null,
    notes: news.notes || '',
    url: news.url || '',
    publishedAt: news.publishedAt || null,
    checkedAt: news.checkedAt || null,
    available: !!news.latest && newer(news.latest, VERSION),
    installing: !!news.installing,
    canInstall: canInstall(),
    error: news.error || null,
  };
}

function announce(latest: string) {
  remember({ toldFor: latest });
  const message = `Brok ${latest} is out (you have ${VERSION}). Open Settings, General, or click the update button in the sidebar to install it.`;
  (Inbox.add as (item: object) => unknown)({
    botId: db.settings.mainAgentId,
    section: 'heads',
    title: 'Update available',
    message,
    key: `update:${latest}`,
    level: 'attention',
  });
  Attention.pushAlert({
    botId: db.settings.mainAgentId,
    botName: 'Brok',
    title: `Brok ${latest} is ready`,
    message: 'A new version of Brok is ready to install.',
    kind: 'info',
    level: 'info',
  });
  Platform.notify(`Brok ${latest} is ready`, 'Open Brok to install the update.');
}

const askGitHub = () =>
  fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
    headers: { accept: 'application/vnd.github+json', 'user-agent': 'brok-app' },
    signal: AbortSignal.timeout(ANSWER_MS),
  });

async function look(quiet: boolean) {
  const response = await askGitHub();
  if (response.status === 404) return remember({ checkedAt: now(), error: null });
  if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
  const release = (await response.json()) as Release;
  const latest = String(release.tag_name || '').replace(/^v/, '');
  remember({
    latest,
    notes: String(release.body || '').slice(0, LONGEST_NOTES),
    url: release.html_url || '',
    publishedAt: release.published_at || null,
    checkedAt: now(),
    error: null,
  });
  const isNews = latest && newer(latest, VERSION) && saved().toldFor !== latest;
  if (isNews && !quiet) announce(latest);
}

let checking: Promise<ReturnType<typeof state>> | null = null;

export function check({ quiet = false } = {}) {
  checking ??= look(quiet)
    .catch(error => remember({ checkedAt: now(), error: error.message }))
    .then(state)
    .finally(() => {
      checking = null;
    });
  return checking;
}

export function install() {
  if (!canInstall())
    throw new Error(
      'This copy of Brok was not installed with the installer, so update it the way you set it up.',
    );
  const { installing } = saved();
  if (installing && now() - installing < INSTALL_MS) return state();
  remember({ installing: now() });
  runInstaller();
  return state();
}

export function start() {
  const news = saved();
  if (news.installing) {
    delete news.installing;
    save();
  }
  if (news.latest && !newer(news.latest, VERSION)) {
    delete news.toldFor;
    save();
  }
  setTimeout(() => check(), FIRST_LOOK_MS);
  setInterval(() => check(), LOOK_EVERY_MS);
}
