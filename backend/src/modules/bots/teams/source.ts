import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { get } from '../../webRead/index.ts';
import type { TeamSource } from '../types.ts';

const GITHUB = /^https:\/\/github\.com\/([^/]+)\/([^/]+)(?:\/(?:tree|blob)\/([^/]+)\/?(.*))?$/;
const TEAM_FILES = ['team.md', 'bot.md'];
const noSkill = async () => null;

async function download(link: string) {
  const { status, text } = await get(link);
  if (status < 200 || status > 299) throw new Error(`Could not download ${link} (${status})`);
  return text;
}

function placeOnGitHub(link: string) {
  const found = link.match(GITHUB);
  if (!found) return null;
  const [, owner, repository, version = '', given = ''] = found;
  const folder = given.replace(/\/(team|bot)\.md$/, '').replace(/\/$/, '');
  return {
    folder,
    root: `https://raw.githubusercontent.com/${owner}/${repository!.replace(/\.git$/, '')}/${version || 'HEAD'}/`,
  };
}
async function fromGitHub({ root, folder }: { root: string; folder: string }): Promise<TeamSource> {
  const addressOf = (file: string) => `${root}${folder ? folder + '/' : ''}${file}`;
  const [, team] = folder.match(/(?:^|\/)teams\/([^/]+)$/) || [];
  const packed = `${root}${folder.replace(/teams\/[^/]+$/, '')}packages/${team}.md`;
  const text = await download(addressOf('team.md'))
    .catch(() => download(addressOf('bot.md')))
    .catch(error => (team ? download(packed) : Promise.reject(error)));
  return {
    text,
    skill: name => download(addressOf(`skills/${name}/SKILL.md`)).catch(() => null),
  };
}

function fromDisk(given: string): TeamSource {
  const place = given.replace(/^~/, os.homedir());
  const isFolder = fs.statSync(place).isDirectory();
  const folder = isFolder ? place : path.dirname(place);
  const file = isFolder
    ? TEAM_FILES.map(name => path.join(place, name)).find(name => fs.existsSync(name))
    : place;
  if (!file) throw new Error('That folder has no team.md or bot.md');
  return {
    text: fs.readFileSync(file, 'utf8'),
    skill: async name => {
      const skill = path.join(folder, 'skills', name, 'SKILL.md');
      return fs.existsSync(skill) ? fs.readFileSync(skill, 'utf8') : null;
    },
  };
}

export async function load(source: unknown): Promise<TeamSource> {
  const given = String(source || '').trim();
  if (!given) throw new Error('Give a link, a folder or the Markdown text');
  if (given.startsWith('---')) return { text: given, skill: noSkill };
  if (!/^https?:\/\//.test(given)) return fromDisk(given);
  const place = placeOnGitHub(given);
  return place ? fromGitHub(place) : { text: await download(given), skill: noSkill };
}
