import fs from 'node:fs';
import { ago } from './snapshot.ts';

interface ToolUse {
  name: string;
  input?: Record<string, unknown>;
}
interface SessionBlock extends ToolUse {
  type: string;
  text: string;
  is_error?: boolean;
  content?: unknown;
}
interface SessionEntry {
  type?: string;
  summary?: string;
  title?: string;
  timestamp?: string;
  isMeta?: boolean;
  message?: { content?: string | SessionBlock[] };
}
interface Story {
  lines: string[];
  title: string;
  first: string;
  turns: number;
  startedAt: number;
  lastAt: number;
}

const LONGEST_STORY = 50_000;
const LONGEST_WORDS = 3000;
const LONGEST_ANSWER = 4000;
const LONGEST_FAILURE = 200;
const LONGEST_BEGINNING = 600;
const LONGEST_TOOL = 160;

const withoutSystemNotes = (text: unknown) =>
  String(text || '')
    .replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, '')
    .replace(/<(command-[\w-]+|local-command-[\w-]+)>[\s\S]*?<\/\1>/g, '')
    .trim();

function describeTool(tool: ToolUse) {
  const input = tool.input || {};
  const subject =
    input.command ||
    input.file_path ||
    input.path ||
    input.pattern ||
    input.url ||
    input.query ||
    input.description ||
    JSON.stringify(input);
  return `  · ${tool.name}: ${String(subject).replace(/\s+/g, ' ').slice(0, LONGEST_TOOL)}`;
}

function describeFailure({ content }: SessionBlock) {
  const reason = withoutSystemNotes(typeof content === 'string' ? content : JSON.stringify(content));
  return `  (that failed: ${reason.slice(0, LONGEST_FAILURE)})`;
}

function readEntry(line: string): SessionEntry | undefined {
  try {
    return JSON.parse(line);
  } catch {
    return undefined;
  }
}

function addWords(story: Story, text: unknown) {
  const words = withoutSystemNotes(text);
  if (!words) return;
  story.lines.push(`\nUser: ${words.slice(0, LONGEST_WORDS)}`);
  story.first ||= words;
  story.turns++;
}

function addUserMessage(story: Story, content?: string | SessionBlock[]) {
  if (typeof content === 'string') return addWords(story, content);
  if (!Array.isArray(content)) return;
  for (const block of content) {
    if (block.type === 'text') addWords(story, block.text);
    if (block.type === 'tool_result' && block.is_error) story.lines.push(describeFailure(block));
  }
}

function addClaudeMessage(story: Story, content?: string | SessionBlock[]) {
  if (!Array.isArray(content)) return;
  for (const block of content) {
    if (block.type === 'text' && block.text.trim())
      story.lines.push(`Claude: ${block.text.trim().slice(0, LONGEST_ANSWER)}`);
    if (block.type === 'tool_use') story.lines.push(describeTool(block));
  }
}

function addEntry(story: Story, entry: SessionEntry) {
  if (entry.type === 'summary' && entry.summary) story.title = entry.summary;
  if (entry.type === 'ai-title' && entry.title) story.title = entry.title;
  const at = Date.parse(entry.timestamp || '') || 0;
  if (at) {
    story.startedAt ||= at;
    story.lastAt = at;
  }
  const content = entry.message?.content;
  if (entry.type === 'user' && !entry.isMeta) addUserMessage(story, content);
  if (entry.type === 'assistant') addClaudeMessage(story, content);
}

const describeStory = ({ title, startedAt, lastAt, turns }: Story) =>
  [
    `Claude Code session${title ? ` “${title}”` : ''}`,
    startedAt && `started ${new Date(startedAt).toLocaleString('en-GB')}`,
    lastAt && `last activity ${ago(lastAt)}`,
    `${turns} messages from the user`,
  ]
    .filter(Boolean)
    .join(', ');

export function readSession(file: string) {
  const story: Story = { lines: [], title: '', first: '', turns: 0, startedAt: 0, lastAt: 0 };
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const entry = readEntry(line);
    if (entry !== undefined) addEntry(story, entry);
  }
  const all = story.lines.join('\n');
  const isCut = all.length > LONGEST_STORY;
  const recent = isCut ? all.slice(-LONGEST_STORY) : all;
  const cutNote = isCut ? '\n(Earlier part left out, this is the most recent part.)\n' : '';
  return `${describeStory(story)}.\nIt began with: ${story.first.slice(0, LONGEST_BEGINNING)}\n${cutNote}${recent}`;
}
