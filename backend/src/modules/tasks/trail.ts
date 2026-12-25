import fs from 'node:fs';
import path from 'node:path';
import { now } from '../../lib/store.ts';
import * as Transcript from '../../lib/transcript.ts';
import type { RowBody } from '../../types/data.ts';
import { stepKind, stepWord } from '../engine/stepKind.ts';
import { put } from './repository.ts';
import { jobOf, taskOf } from './running.ts';
import type { TaskFile, TrailStep } from './types.ts';

const MOST_STEPS = 40;
const MOST_FILES = 12;
const QUIET_TOOLS =
  /^(task|listTasks|askUser|askForm|updatePlan|taskCreate|taskUpdate|taskList|taskGet|toolSearch|notifyUser|messageBot|requestSecret|approve|remember|sendFile)$/;
const PAPERS = /\.(md|pdf|docx?|xlsx?|csv|pptx?|txt|html|png|jpe?g|gif|webp|mp4|mov|mp3|zip)$/i;

export const isQuiet = (tool: string) => QUIET_TOOLS.test(tool);

export function addStep(trail: TrailStep[], kind: string, summary: string, at: number) {
  const last = trail.at(-1);
  if (last?.k === kind) {
    last.n++;
    last.s = summary;
  } else trail.push({ k: kind, w: stepWord(kind), at, n: 1, s: summary });
}

function noteStep(trail: TrailStep[], { name, detail, summary }: RowBody) {
  const kind = stepKind(name!, detail?.cmd);
  const last = trail.at(-1);
  const before = last?.k === kind ? last.s : '';
  addStep(trail, kind, summary || before, now());
  if (trail.length > MOST_STEPS) trail.splice(0, trail.length - MOST_STEPS);
}

function fileFrom({ name, summary, detail }: RowBody) {
  if (name === 'sendFile') return summary;
  return name === 'writeFile' && PAPERS.test(detail?.file || '') ? detail!.file : '';
}

function noteFile(files: TaskFile[], body: RowBody) {
  const file = fileFrom(body);
  if (!file || !path.isAbsolute(file)) return false;
  if (files.some(known => known.path === file) || !fs.existsSync(file)) return false;
  files.push({ path: file, name: path.basename(file), at: now() });
  if (files.length > MOST_FILES) files.shift();
  return true;
}

function followStep(agentId: string, body: RowBody) {
  const job = jobOf(agentId);
  if (!job) return;
  const task = taskOf(agentId);
  const { trail, files } = task ? { trail: (task.trail ??= []), files: (task.files ??= []) } : job;
  const isStep = body.status === 'pending' && !isQuiet(body.name!);
  if (isStep) noteStep(trail, body);
  const isNews = isStep || (body.status === 'completed' && noteFile(files, body));
  if (task && isNews) put(agentId, task);
}

export const followSteps = () =>
  Transcript.onRows((agentId, rows) => {
    for (const { body } of rows) if (body.kind === 'tool-call') followStep(agentId, body);
  });
