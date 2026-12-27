import fs from 'node:fs';
import path from 'node:path';
import { ActionFacts } from '../../approvals/index.ts';
import type { ToolInput } from '../../approvals/types.ts';
import { keepBefore } from '../jobs/before.ts';
import { jobOf } from '../jobs/current.ts';
import { lookOf } from '../looks/keeping.ts';
import { folderAt } from '../repository.ts';
import type { FolderJob, KeptFolder } from '../types.ts';
import { projectOf, readCd } from '../where.ts';
import { commitsOnly } from './committing.ts';
import { deletesOnlyOwnWork, mentionsDeleting } from './deleting.ts';
import { downloadsOnly } from './downloading.ts';
import { canFence, fenced } from './fence.ts';

const ASKS_TO_LEAVE = /#\s*outside\s*$/;
const GOES_ONLINE =
  /(^|[\s;&|(`/])(git\s+(-\S+\s+)*(push|remote|clone|fetch|pull)|(npm|pnpm|yarn|bun)\s+(-\S+\s+)*(publish|login|adduser|unpublish|deprecate)|gh|vercel|netlify|wrangler|firebase|surge|flyctl|fly|railway|heroku|ngrok|cloudflared|rsync|scp|sftp|ssh)(?=\s|$)/;

function freedomOf(folder: KeptFolder, start: string, command: string) {
  const steps = ActionFacts.parts(command) ?? [];
  return { mayDownload: downloadsOnly(folder, start, steps), mayCommit: commitsOnly(folder, steps) };
}

function isTooRisky(command: string) {
  if (ASKS_TO_LEAVE.test(command) || GOES_ONLINE.test(command)) return true;
  if (ActionFacts.mentionsRisky(command)) return true;
  const steps = ActionFacts.parts(command);
  if (!steps) return ActionFacts.mentions(['git'], command) || ActionFacts.namesKeyFile(command);
  return steps.some(step => ActionFacts.isRisky(ActionFacts.commandOf(step)) && step[0] !== 'rm');
}

async function commandIn(folder: KeptFolder, job: FolderJob, input: ToolInput) {
  const command = String(input.command || '');
  const { place, rest } = readCd(command) ?? { place: folder.path, rest: command };
  if (!canFence() || isTooRisky(rest) || !fs.existsSync(place)) return null;
  const start = fs.realpathSync(path.resolve(folder.path, place));
  if (!ActionFacts.isWithin(start, folder.path)) return null;
  const before = lookOf(folder, job.before)?.tree ?? '';
  if (mentionsDeleting(rest) && !(await deletesOnlyOwnWork(folder, before, start, rest))) return null;
  const freedom = { ...freedomOf(folder, start, rest), keeps: job.keeps };
  return { ...input, command: fenced(folder, start, rest, freedom) };
}

function fileIn(agentId: string, folder: KeptFolder, input: ToolInput) {
  const file = ActionFacts.fileOf(agentId, input);
  const isLink = fs.lstatSync(file, { throwIfNoEntry: false })?.isSymbolicLink();
  const isOff = isLink || ActionFacts.runsByItself(file) || ActionFacts.namesKeyFile(file);
  return !isOff && ActionFacts.isWithin(file, folder.path) ? input : null;
}

export async function freely(agentId: string, tool: string, input: ToolInput) {
  const place = projectOf(agentId, tool, input);
  const folder = place ? folderAt(place) : undefined;
  if (!folder?.freeFor.includes(agentId)) return null;
  if (!(await keepBefore(agentId, tool, input))) return null;
  const job = jobOf(agentId).folders.get(folder.id);
  if (!job?.before || !job.keeps) return null;
  return tool === 'Bash' ? commandIn(folder, job, input) : fileIn(agentId, folder, input);
}
