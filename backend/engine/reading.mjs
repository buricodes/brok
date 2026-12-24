import { now, save } from '../store.mjs';
import * as Approvals from '../approvals.mjs';
import * as Handover from '../handover.mjs';
import * as Jobs from '../jobs.mjs';
import * as Transcript from '../transcript.mjs';
import * as Tricks from '../tricks.mjs';
import { stallAlert, STALL_MS, WAIT_TOOLS } from './alerts.mjs';
import { endStep, startStep } from './steps.mjs';
import { clearWaiting, isWaitingForUser } from './waiting.mjs';
import { StreamedWords } from './words.mjs';

const isPending = row => row.body.status === 'pending';
const textOf = content =>
  Array.isArray(content) ? content.map(part => part.text ?? '').join('') : String(content ?? '');

export class ClaudeReading {
  constructor({ agent, transcript, fresh, local, input, showError }) {
    Object.assign(this, { agent, transcript, fresh, local, input, showError });
    this.words = new StreamedWords(transcript);
    this.steps = new Map();
    this.openCalls = new Map();
    this.results = [];
    this.model = '';
    this.startedAt = this.lastActivity = now();
    this.stallTold = false;
    this.unread = '';
  }
  get result() {
    return this.results.at(-1) ?? null;
  }
  get didNothing() {
    return !this.words.said && !this.steps.size;
  }

  read(data) {
    const lines = (this.unread + data).split('\n');
    this.unread = lines.pop();
    for (const line of lines)
      if (line.trim())
        try {
          this.event(JSON.parse(line));
        } catch {}
  }
  event(event) {
    this.lastActivity = now();
    if (event.type === 'user' && event.isReplay) {
      this.input.heard++;
      return clearWaiting(this.agent.id);
    }
    this.stallTold = false;
    if (event.type === 'system' && event.subtype === 'init') this.started(event);
    if (event.type === 'stream_event') this.streamed(event.event);
    if (event.type === 'assistant') this.answered(event);
    if (event.type === 'user') this.stepsEnded(event);
    if (event.type === 'result') this.ended(event);
  }

  started({ session_id: session, model }) {
    if (model) this.model = model;
    if (!session || this.fresh) return;
    this.agent[this.local ? 'localSession' : 'sessionId'] = session;
    save();
  }
  streamed(event) {
    if (event.type === 'content_block_delta' && event.delta?.type === 'text_delta')
      this.words.add(event.delta.text);
    if (event.type === 'content_block_stop') this.words.end();
  }
  answered({ message, parent_tool_use_id: parent }) {
    if (!this.fresh && !this.local && !parent && message?.usage)
      this.agent.contextTokens = Handover.contextOf(message.usage) || this.agent.contextTokens;
    for (const call of message?.content ?? [])
      if (call.type === 'tool_use' && !this.steps.has(call.id)) this.stepStarted(call, parent);
  }
  stepStarted(call, parent) {
    this.words.end();
    const row = startStep(this.agent.id, this.transcript, call.name, call.input, { toolCallId: call.id });
    this.steps.set(call.id, row);
    this.openCalls.set(call.id, call);
    if (!parent && !this.fresh) Jobs.planTool(this.agent.id, call.name, call.input);
  }
  stepsEnded({ message }) {
    for (const part of message?.content ?? []) {
      if (part.type !== 'tool_result' || !this.steps.has(part.tool_use_id)) continue;
      const text = textOf(part.content);
      endStep(this.transcript, this.steps.get(part.tool_use_id), !part.is_error, text);
      const call = this.openCalls.get(part.tool_use_id);
      this.openCalls.delete(part.tool_use_id);
      if (call && !part.is_error) Tricks.read(this.agent.id, call.name, call.input, text);
    }
  }
  ended(result) {
    const didNothing = this.didNothing;
    this.results.push(result);
    this.input.closeWhenRead(() => this.lastActivity);
    if (result.is_error && !result.result?.length)
      this.showError('The Bot hit an error: ' + (result.subtype || 'unknown'), didNothing);
  }

  about(pid) {
    return {
      pid,
      startedAt: this.startedAt,
      lastActAt: this.lastActivity,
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
  checkStall(pid) {
    if (this.stallTold || now() - this.lastActivity < STALL_MS) return;
    if (this.pendingSteps().some(row => WAIT_TOOLS.has(row.body.name)) || isWaitingForUser(this.agent.id))
      return;
    this.stallTold = true;
    stallAlert(this.agent.id, this.transcript, this.about(pid));
  }
  closeSteps(failed) {
    for (const row of this.pendingSteps())
      Transcript.update(this.transcript, row, {
        status: failed ? 'failed' : 'completed',
        doneMs: Date.now(),
      });
  }
  used() {
    const total = {};
    for (const { usage } of this.results)
      for (const [name, value] of Object.entries(usage || {}))
        if (typeof value === 'number') total[name] = (total[name] || 0) + value;
    return total;
  }
}
