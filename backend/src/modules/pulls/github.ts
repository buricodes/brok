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
const PAGE_SIZE = 100;
const MOST_PAGES = 30;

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
  const askAll = async <Item>(address: string) => {
    const all: Item[] = [];
    for (let page = 1; page <= MOST_PAGES; page++) {
      const items = await ask<Item[]>(`${address}?per_page=${PAGE_SIZE}&page=${page}`);
      all.push(...items);
      if (items.length < PAGE_SIZE) break;
    }
    return all;
  };
  const [pull, files, comments, reviews, codeComments, about] = await Promise.all([
    ask<GitHubPull>(place),
    askAll<GitHubFile>(`${place}/files`),
    askAll<GitHubRemark>(`${home}/issues/${number}/comments`),
    askAll<GitHubRemark>(`${place}/reviews`),
    askAll<GitHubRemark>(`${place}/comments`),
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
