import { now, save } from '../../../lib/store.ts';
import * as Approvals from '../../approvals/index.ts';
import * as Handover from '../handover.ts';
import * as Jobs from '../../tasks/index.ts';
import * as Transcript from '../../../lib/transcript.ts';
import { Tricks } from '../../approvals/index.ts';
import { stallAlert, STALL_MS, WAIT_TOOLS } from '../alerts.ts';
import { endStep, startStep } from '../steps.ts';
import { clearWaiting, isWaitingForUser } from '../waiting.ts';
import { StreamedWords } from '../words.ts';
import type { Agent, Row } from '../../../types/data.ts';
import type { ClaudeInput } from './input.ts';
import type { ClaudeEvent, JobReport, ReplyPart, ToolCall } from '../types.ts';

interface ReadingSetup {
  agent: Agent;
  transcript: string;
  fresh: boolean;
  local: boolean;
  input: ClaudeInput;
  showError: (message: string, didNothing: boolean) => void;
}

const isPending = (row: Row) => row.body.status === 'pending';
const textOf = (content: ReplyPart['content']) =>
  Array.isArray(content) ? content.map(part => part.text ?? '').join('') : String(content ?? '');

export class ClaudeReading {
  declare agent: Agent;
  declare transcript: string;
  declare fresh: boolean;
  declare local: boolean;
  declare input: ClaudeInput;
  declare showError: (message: string, didNothing: boolean) => void;
  declare words: StreamedWords;
  declare steps: Map<string, Row>;
  declare openCalls: Map<string, ToolCall>;
  declare results: ClaudeEvent[];
  declare model: string;
  declare startedAt: number;
  declare lastActivity: number;
  declare stallTold: boolean;
  declare unread: string;
  declare isResting: boolean;
  onAnswer: () => void = () => {};
  constructor({ agent, transcript, fresh, local, input, showError }: ReadingSetup) {
    Object.assign(this, { agent, transcript, fresh, local, input, showError });
    this.words = new StreamedWords(transcript);
    this.steps = new Map();
    this.openCalls = new Map();
    this.results = [];
    this.model = '';
    this.startedAt = this.lastActivity = now();
    this.stallTold = false;
    this.unread = '';
    this.isResting = false;
  }
  get result() {
    return this.results.at(-1) ?? null;
  }
  get didNothing() {
    return !this.words.said && !this.steps.size;
  }

  read(data: Buffer) {
    const lines = (this.unread + data).split('\n');
    this.unread = lines.pop()!;
    for (const line of lines)
      if (line.trim())
        try {
          this.event(JSON.parse(line));
        } catch {}
  }
  event(event: ClaudeEvent) {
    this.lastActivity = now();
    if (event.type === 'user' && event.isReplay) {
      this.input.heard++;
      this.isResting = false;
      return clearWaiting(this.agent.id);
    }
    this.stallTold = false;
    if (event.type === 'assistant' || event.type === 'stream_event') this.isResting = false;
    if (event.type === 'system' && event.subtype === 'init') this.started(event);
    if (event.type === 'stream_event') this.streamed(event.event!);
    if (event.type === 'assistant') this.answered(event);
    if (event.type === 'user') this.stepsEnded(event);
    if (event.type === 'result') this.ended(event);
  }

  started({ session_id: session, model }: ClaudeEvent) {
    if (model) this.model = model;
    if (!session || this.fresh) return;
    this.agent[this.local ? 'localSession' : 'sessionId'] = session;
    save();
  }
  streamed(event: NonNullable<ClaudeEvent['event']>) {
    if (event.type === 'content_block_delta' && event.delta?.type === 'text_delta')
      this.words.add(event.delta.text);
    if (event.type === 'content_block_stop') this.words.end();
  }
  answered({ message, parent_tool_use_id: parent }: ClaudeEvent) {
    if (!this.fresh && !this.local && !parent && message?.usage)
      this.agent.contextTokens = Handover.contextOf(message.usage) || this.agent.contextTokens;
    for (const call of message?.content ?? [])
      if (call.type === 'tool_use' && !this.steps.has(call.id!)) this.stepStarted(call as ToolCall, parent);
  }
  stepStarted(call: ToolCall, parent?: string | null) {
    this.words.end();
    const row = startStep(this.agent.id, this.transcript, call.name, call.input, { toolCallId: call.id });
    this.steps.set(call.id, row);
    this.openCalls.set(call.id, call);
    if (!parent && !this.fresh) Jobs.planTool(this.agent.id, call.name, call.input);
  }
  stepsEnded({ message }: ClaudeEvent) {
    for (const part of message?.content ?? []) {
      if (part.type !== 'tool_result' || !this.steps.has(part.tool_use_id!)) continue;
      const text = textOf(part.content);
      endStep(this.transcript, this.steps.get(part.tool_use_id!)!, !part.is_error, text);
      const call = this.openCalls.get(part.tool_use_id!);
      this.openCalls.delete(part.tool_use_id!);
      if (call && !part.is_error) Tricks.read(this.agent.id, call.name, call.input, text);
    }
  }
  ended(result: ClaudeEvent) {
    const didNothing = this.didNothing;
    this.results.push(result);
    this.isResting = true;
    this.onAnswer();
    if (result.is_error && !result.result?.length)
      this.showError('The Bot hit an error: ' + (result.subtype || 'unknown'), didNothing);
  }

  about(pid?: number): JobReport {
    return {
      pid,
      startedAt: this.startedAt,
      lastActAt: this.lastActivity,
      isResting: this.isResting,
      task: Approvals.taskOf(this.agent.id),
      pending: this.pendingSteps().map(({ body }) => ({
        name: body.name,
        summary: body.summary,
        since: body.timestampMs || this.startedAt,
      })),
    };
  }
  pendingSteps() {
    return [...this.steps.values()].filter(isPending);
  }
  checkStall(pid?: number) {
    if (this.isResting || this.stallTold || now() - this.lastActivity < STALL_MS) return;
    if (this.pendingSteps().some(row => WAIT_TOOLS.has(row.body.name!)) || isWaitingForUser(this.agent.id))
      return;
    this.stallTold = true;
    stallAlert(this.agent.id, this.transcript, this.about(pid));
  }
  closeSteps(failed: boolean) {
    for (const row of this.pendingSteps())
      Transcript.update(this.transcript, row, {
        status: failed ? 'failed' : 'completed',
        doneMs: Date.now(),
      });
  }
  used() {
    const total: Record<string, number> = {};
    for (const { usage } of this.results)
      for (const [name, value] of Object.entries(usage || {}))
        if (typeof value === 'number') total[name] = (total[name] || 0) + value;
    return total;
  }
}
