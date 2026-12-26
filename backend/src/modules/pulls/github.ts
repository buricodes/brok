import { execFile } from 'node:child_process';
import type { PullLink } from '../links/index.ts';
import * as Plugins from '../plugins/index.ts';
import { get } from '../webRead/index.ts';
import type {
  GitHubFile,
  GitHubPull,
  GitHubRemark,
  GitHubRepository,
  GitHubUser,
  PullReading,
} from './types.ts';

const GITHUB_COMMAND = process.env.BROK_GH || 'gh';
const GITHUB_SITE = process.env.BROK_HUB || 'https://api.github.com';
const COMMAND_MS = 20_000;
const COMMAND_BYTES = 20e6;
const PAGE = 'per_page=100';

function runCommand(args: string[]) {
  const options = {
    timeout: COMMAND_MS,
    maxBuffer: COMMAND_BYTES,
    env: { ...process.env, PATH: Plugins.toolPath(), GH_PROMPT_DISABLED: '1' },
  };
  return new Promise<string>((resolve, reject) =>
    execFile(GITHUB_COMMAND, ['api', ...args], options, (error, output) =>
      error ? reject(error) : resolve(output),
    ),
  );
}

async function viewerName() {
  try {
    return (JSON.parse(await runCommand(['user'])) as GitHubUser).login;
  } catch {
    return '';
  }
}

async function askWebsite(address: string) {
  const answer = await get(`${GITHUB_SITE}/${address}`);
  if (answer.status !== 200) throw new Error(`GitHub answered ${answer.status}`);
  return answer.text;
}

export async function readPull({ owner, repository, number }: PullLink): Promise<PullReading> {
  const viewer = await viewerName();
  const home = `repos/${owner}/${repository}`;
  const place = `${home}/pulls/${number}`;
  const ask = async <Answer>(address: string) =>
    JSON.parse(await (viewer ? runCommand([address]) : askWebsite(address))) as Answer;
  const [pull, files, comments, reviews, codeComments, about] = await Promise.all([
    ask<GitHubPull>(place),
    ask<GitHubFile[]>(`${place}/files?${PAGE}`),
    ask<GitHubRemark[]>(`${home}/issues/${number}/comments?${PAGE}`),
    ask<GitHubRemark[]>(`${place}/reviews?${PAGE}`),
    ask<GitHubRemark[]>(`${place}/comments?${PAGE}`),
    ask<GitHubRepository>(home),
  ]);
  return { pull, files, comments, reviews, codeComments, repository: about, viewer };
}

function mergeMethod({ allow_merge_commit, allow_squash_merge }: GitHubRepository) {
  if (allow_merge_commit) return 'merge';
  return allow_squash_merge ? 'squash' : 'rebase';
}

export async function mergePull(link: PullLink, head: string, about: GitHubRepository) {
  const address = `repos/${link.owner}/${link.repository}/pulls/${link.number}/merge`;
  await runCommand([
    '--method',
    'PUT',
    address,
    '-f',
    `sha=${head}`,
    '-f',
    `merge_method=${mergeMethod(about)}`,
  ]);
}
