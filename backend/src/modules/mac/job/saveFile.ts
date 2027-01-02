import fs from 'node:fs';
import path from 'node:path';
import type { Step } from '../types.ts';
import { gatherPage } from './copyPage.ts';
import { fenced } from './describeScreen.ts';
import { type FileTarget, fileTarget } from './fileTarget.ts';
import { markdownToHtml, markdownToText } from './markdown.ts';
import { askBeforeSaving } from './permit.ts';
import { describeText } from './textFacts.ts';
import type { Job } from './types.ts';
import { noteWay } from './ways.ts';

const escapeTitle = (title: string) => title.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const asWebPage = (title: string, markdown: string) =>
  `<!doctype html>\n<html>\n<head>\n<meta charset="utf-8">\n<title>${escapeTitle(title)}</title>\n</head>\n<body>\n${markdownToHtml(markdown, { hasCheckboxes: true })}\n</body>\n</html>`;

function contentFor(kind: string, markdown: string, title: string) {
  if (kind === '.html') return asWebPage(title, markdown);
  return kind === '.txt' ? markdownToText(markdown) : markdown;
}

function write({ file, isThere }: FileTarget, content: string) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (!isThere) return fs.writeFileSync(file, content, { flag: 'wx' });
  const unfinished = `${file}.brok-saving`;
  fs.rmSync(unfinished, { force: true });
  fs.writeFileSync(unfinished, content, { flag: 'wx', mode: fs.statSync(file).mode });
  fs.renameSync(unfinished, file);
}

async function whatToWrite(job: Job, { text }: Step, { kind, file }: FileTarget) {
  const own = String(text || '').replace(/\r\n?/g, '\n');
  const isOwnFormat = kind === '.csv' || (kind === '.html' && /^\s*<(!doctype|html)/i.test(own));
  if (own.trim())
    return { content: isOwnFormat ? own : contentFor(kind, own, path.basename(file)), notes: '' };
  if (kind === '.csv') throw new Error('A .csv file needs text. For a page use .md.');
  const { title, url, markdown, notes } = await gatherPage(job);
  return { content: contentFor(kind, markdown, title || url), notes };
}

export async function saveFile(job: Job, step: Step) {
  const target = fileTarget(job, step.to);
  const { file, isThere, isForAgents } = target;
  const { content, notes } = await whatToWrite(job, step, target);
  if (job.stopped) return '';
  const isOwnFile = !!job.wrote?.has(file);
  if (!isOwnFile && (isThere || isForAgents)) await askBeforeSaving(job, target);
  if (job.stopped) return '';
  const whole = content.endsWith('\n') ? content : `${content}\n`;
  write(target, whole);
  if (fs.readFileSync(file, 'utf8') !== whole)
    throw new Error('The file did not come out whole. Try once more.');
  (job.wrote ||= new Set()).add(file);
  if (!job.files.includes(file)) job.files.push(file);
  noteWay(job, step);
  return `saved ${file}, read back and complete:\n${fenced([describeText(content), notes].filter(Boolean).join('\n'))}`;
}
