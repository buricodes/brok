import { notify } from '../../lib/notices.ts';
import { db, now, save } from '../../lib/store.ts';
import { Attention } from '../approvals/index.ts';
import * as Inbox from '../inbox/index.ts';
import { canInstall, REPO } from './installer.ts';
import * as Job from './job.ts';
import * as Progress from './progress.ts';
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
const TELL_DONE_MS = 24 * 60 * 60_000;
const RESTART_MS = 90_000;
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
    installing: Progress.isUnderWay(),
    progress: Progress.progress(),
    updatedAt: news.updatedAt && now() - news.updatedAt < TELL_DONE_MS ? news.updatedAt : null,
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
  notify({ title: `Brok ${latest} is ready`, message: 'Open Brok to install the update.' });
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
  if (Progress.isUnderWay()) return state();
  if (!state().available) throw new Error('You already have the latest version.');
  Progress.enter('download');
  void check({ quiet: true }).then(() => Job.run(saved().latest!));
  return state();
}

export function restartNow() {
  Job.stopWaiting();
  return state();
}

export function seen() {
  delete saved().updatedAt;
  save();
  return state();
}

function wasOlder({ lastVersion, toldFor }: UpdateNews) {
  if (lastVersion) return newer(VERSION, lastVersion);
  return !!toldFor && !newer(toldFor, VERSION);
}

function finishUpdate() {
  const news = saved();
  delete news.installing;
  delete news.stage;
  delete news.toldFor;
  news.updatedAt = now();
  Job.tidy();
}

function carryOn({ installing, stage }: UpdateNews) {
  if (!installing) return;
  if (stage === 'download' && state().available && canInstall()) {
    install();
    return;
  }
  Progress.enter('restart');
  setTimeout(() => Job.giveUp('stopped'), RESTART_MS);
}

export function start() {
  const news = saved();
  if (wasOlder(news)) finishUpdate();
  else carryOn(news);
  remember({ lastVersion: VERSION });
  setTimeout(() => check(), FIRST_LOOK_MS);
  setInterval(() => check(), LOOK_EVERY_MS);
}
