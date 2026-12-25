import { execFile } from 'node:child_process';
import * as Plugins from '../plugins/index.ts';
import { get } from '../webRead/index.ts';
import type {
  CheckCount,
  CommandLinePull,
  GitHubCheck,
  PullRequest,
  PullRequestPreview,
  PullRequestState,
  WebChangedFile,
  WebPull,
} from './types.ts';

const GITHUB_COMMAND = process.env.BROK_GH || 'gh';
const GITHUB_SITE = process.env.BROK_HUB || 'https://api.github.com';
const PULL_LINK = /^https:\/\/github\.com\/([\w.-]{1,100})\/([\w.-]{1,100})\/pull\/(\d{1,9})(?:[/?#].*)?$/;
const FIELDS = 'title,state,isDraft,additions,deletions,changedFiles,files,statusCheckRollup,number';
const COMMAND_MS = 12_000;
const COMMAND_BYTES = 8e6;
const MOST_FILES = 100;
const [NAME_LENGTH, TITLE_LENGTH, PATH_LENGTH] = [80, 200, 300];
const VERDICTS: Record<string, 'ok' | 'bad'> = {
  SUCCESS: 'ok',
  NEUTRAL: 'ok',
  SKIPPED: 'ok',
  FAILURE: 'bad',
  ERROR: 'bad',
  TIMED_OUT: 'bad',
  CANCELLED: 'bad',
  ACTION_REQUIRED: 'bad',
  STARTUP_FAILURE: 'bad',
};

export interface PullLink {
  link: string;
  owner: string;
  repository: string;
  number: string;
}
export function pullLink(link: string): PullLink | null {
  const found = PULL_LINK.exec(link);
  if (!found) return null;
  const [, owner, repository, number] = found as unknown as [string, string, string, string];
  return { link: link.replace(/(\/pull\/\d+).*$/, '$1'), owner, repository, number };
}

const cut = (text: unknown, length: number) => String(text ?? '').slice(0, length);

function countChecks(checks: GitHubCheck[]) {
  const count: CheckCount = { ok: 0, bad: 0, busy: 0, failed: '' };
  for (const check of checks) {
    const verdict = VERDICTS[String(check.conclusion || check.state || '').toUpperCase()] || 'busy';
    count[verdict] += 1;
    if (verdict === 'bad' && !count.failed) count.failed = cut(check.name || check.context, NAME_LENGTH);
  }
  return count;
}

function stateOf({ isMerged, isClosed, isDraft }: Record<string, boolean>): PullRequestState {
  if (isMerged) return 'merged';
  if (isClosed) return 'closed';
  return isDraft ? 'draft' : 'open';
}

function fromCommandLine(output: string): PullRequest {
  const pull = JSON.parse(output) as CommandLinePull;
  return {
    title: pull.title,
    state: stateOf({
      isMerged: pull.state === 'MERGED',
      isClosed: pull.state === 'CLOSED',
      isDraft: pull.isDraft,
    }),
    add: pull.additions,
    del: pull.deletions,
    count: pull.changedFiles,
    files: (pull.files || []).map(file => ({ path: file.path, add: file.additions, del: file.deletions })),
    checks: countChecks(pull.statusCheckRollup || []),
  };
}

function askCommandLine(link: string) {
  const options = {
    timeout: COMMAND_MS,
    maxBuffer: COMMAND_BYTES,
    env: { ...process.env, PATH: Plugins.toolPath(), GH_PROMPT_DISABLED: '1' },
  };
  return new Promise<PullRequest | null>(resolve =>
    execFile(GITHUB_COMMAND, ['pr', 'view', link, '--json', FIELDS], options, (error, output) => {
      if (error) return resolve(null);
      try {
        resolve(fromCommandLine(output));
      } catch {
        resolve(null);
      }
    }),
  );
}

async function askWebsite({ owner, repository, number }: PullLink): Promise<PullRequest | null> {
  const ask = async (address: string): Promise<unknown> => {
    const answer = await get(`${GITHUB_SITE}/repos/${owner}/${repository}/${address}`);
    if (answer.status !== 200) throw new Error(String(answer.status));
    return JSON.parse(answer.text);
  };
  try {
    const pull = (await ask(`pulls/${number}`)) as WebPull;
    const [files, runs] = (await Promise.all([
      ask(`pulls/${number}/files?per_page=100`).catch(() => []),
      ask(`commits/${pull.head.sha}/check-runs?per_page=100`).catch(() => ({})),
    ])) as [WebChangedFile[], { check_runs?: GitHubCheck[] }];
    return {
      title: pull.title,
      state: stateOf({ isMerged: pull.merged, isClosed: pull.state === 'closed', isDraft: pull.draft }),
      add: pull.additions,
      del: pull.deletions,
      count: pull.changed_files,
      files: files.map(file => ({ path: file.filename, add: file.additions, del: file.deletions })),
      checks: countChecks(runs.check_runs || []),
    };
  } catch {
    return null;
  }
}

export async function readPullRequest(pull: PullLink): Promise<PullRequestPreview | null> {
  const found = (await askCommandLine(pull.link)) || (await askWebsite(pull));
  if (!found) return null;
  return {
    pr: true,
    repo: `${pull.owner}/${pull.repository}`,
    number: Number(pull.number),
    ...found,
    title: cut(found.title, TITLE_LENGTH),
    files: found.files.slice(0, MOST_FILES).map(file => ({
      path: cut(file.path, PATH_LENGTH),
      add: Number(file.add) || 0,
      del: Number(file.del) || 0,
    })),
  };
}
