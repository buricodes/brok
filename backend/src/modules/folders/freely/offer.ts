import path from 'node:path';
import * as Transcript from '../../../lib/transcript.ts';
import { ActionFacts } from '../../approvals/index.ts';
import type { ToolInput } from '../../approvals/types.ts';
import type { FreelyCard } from '../../../../../shared/folders.ts';
import { db } from '../../../lib/store.ts';
import { jobOf } from '../jobs/current.ts';
import { allFolders, folderAt, folderOf, saveFolders } from '../repository.ts';
import type { KeptFolder } from '../types.ts';
import { projectOf } from '../where.ts';
import { canFence } from './fence.ts';

const TYPE = 'freely-card';
const ENOUGH = 3;
const LONGEST = 70;
const MOST_SHOWN = 8;

function inWords(agentId: string, tool: string, input: ToolInput) {
  if (tool !== 'Bash') return `Change ${path.basename(ActionFacts.fileOf(agentId, input))}`;
  const words = String(input.description || 'Run a command').trim();
  return words.length > LONGEST ? `${words.slice(0, LONGEST - 1).trimEnd()}…` : words;
}

const cardIn = (agentId: string, folderId: string) =>
  (db.transcripts[agentId] ?? []).findLast(
    ({ body }) =>
      body.message?.type === TYPE && (body.message.freely as FreelyCard | undefined)?.folderId === folderId,
  );

function changeCard(agentId: string, folderId: string, news: Partial<FreelyCard>) {
  const row = cardIn(agentId, folderId);
  const freely = row?.body.message?.freely as FreelyCard | undefined;
  if (row && freely)
    Transcript.update(agentId, row, { message: { type: TYPE, freely: { ...freely, ...news } } });
}

function offer(agentId: string, folder: KeptFolder, asked: string[]) {
  if (folder.offeredTo?.includes(agentId)) return;
  folder.offeredTo = [...(folder.offeredTo ?? []), agentId];
  saveFolders();
  const freely: FreelyCard = {
    folderId: folder.id,
    folder: folder.name,
    asked: asked.slice(-MOST_SHOWN),
    isOn: false,
  };
  Transcript.append(agentId, { kind: 'send-message', message: { type: TYPE, freely } });
}

export function asked(agentId: string, tool: string, input: ToolInput, isAllowed: boolean) {
  const place = projectOf(agentId, tool, input);
  const folder = place && folderAt(place);
  if (!folder || !canFence() || folder.freeFor.includes(agentId)) return;
  const job = jobOf(agentId);
  if (!job.folders.get(folder.id)?.before && !folder.looks.length) return;
  const before = job.asked.get(folder.id) ?? [];
  const list = isAllowed ? [...before, inWords(agentId, tool, input)] : [];
  job.asked.set(folder.id, list);
  if (list.length >= ENOUGH) offer(agentId, folder, list);
}

export function setFreely(agentId: string, folderId: string, isOn: boolean) {
  const folder = folderOf(folderId);
  if (!db.agents[agentId]) throw new Error('That Bot is not there any more.');
  if (isOn && !canFence()) throw new Error('This only works on a Mac.');
  folder.freeFor = folder.freeFor.filter(id => id !== agentId);
  if (isOn) folder.freeFor.push(agentId);
  saveFolders();
  changeCard(agentId, folderId, { isOn });
}

export const freeFolders = () =>
  allFolders().flatMap(folder =>
    folder.freeFor
      .filter(id => db.agents[id])
      .map(botId => ({ folderId: folder.id, folder: folder.name, place: folder.path, botId })),
  );

const SHOW =
  'When you build or change something the user can see in a browser, call show_work as your last step before your final message, also after small changes.';

export function promptNote(agentId: string) {
  const places = allFolders().filter(({ freeFor }) => freeFor.includes(agentId));
  if (!places.length) return SHOW;
  return `${SHOW}\n\nThe user lets you work without asking in: ${places.map(({ path: place }) => place).join(', ')}. Start every command there with cd <that folder> && so it counts. Such commands are offline (except a plain npm install of packages, which runs without install scripts) and can only change that folder. If one truly needs the internet or something outside the folder, put " # outside" at the end and the user is asked. Deleting files you did not make and publishing always ask.`;
}
