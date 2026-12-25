import { now } from '../../lib/store.ts';
import { put } from './repository.ts';
import { jobOf, taskOf } from './running.ts';
import type { Job, PlanInput, PlanStep, Task } from './types.ts';

const MOST_STEPS = 20;
const STEP_LENGTH = 160;
const STATES: Record<string, string> = { in_progress: 'now', completed: 'done' };

const shorten = (text: unknown) => String(text || '').slice(0, STEP_LENGTH);
const byText = (plan: PlanStep[] = []) => new Map(plan.map(step => [step.t, step] as const));

function setPlan(agentId: string, job: Job, plan: PlanStep[]) {
  const task = taskOf(agentId);
  const before = byText(task?.plan || job.plan);
  for (const step of plan) if (step.s === 'done') step.at = before.get(step.t)?.at || now();
  job.plan = plan;
  if (task) put(agentId, task, { plan });
}

const fromTodos = (todos: NonNullable<PlanInput['todos']>) =>
  todos.slice(0, MOST_STEPS).map(({ content, activeForm, status }) => ({
    t: shorten(content),
    v: shorten(activeForm),
    s: STATES[status!] || 'next',
  }));

function withStep(plan: PlanStep[], job: Job, { subject, activeForm }: PlanInput) {
  job.made = (job.made || 0) + 1;
  const step = { id: String(job.made), t: shorten(subject), v: shorten(activeForm), s: 'next' };
  return [...plan, step].slice(-MOST_STEPS);
}

function withUpdate(plan: PlanStep[], { taskId, status }: PlanInput) {
  const id = String(taskId);
  if (status === 'deleted') return plan.filter(step => step.id !== id);
  return plan.map(step => (step.id === id ? { ...step, s: STATES[status!] || step.s } : step));
}

export function planTool(agentId: string, name: string, input: PlanInput = {}) {
  const job = jobOf(agentId);
  if (!job) return;
  if (name === 'TodoWrite' && Array.isArray(input.todos))
    return setPlan(agentId, job, fromTodos(input.todos));
  const plan = taskOf(agentId)?.plan || job.plan || [];
  if (name === 'TaskCreate' && input.subject) setPlan(agentId, job, withStep(plan, job, input));
  if (name === 'TaskUpdate' && input.taskId) setPlan(agentId, job, withUpdate(plan, input));
}

function stateAt(position: number, current: number) {
  if (position < current) return 'done';
  return position === current ? 'now' : 'next';
}

export function stepsFrom({ plan }: Task, steps: unknown, step: unknown) {
  const isNew = Array.isArray(steps);
  const texts = isNew
    ? steps.slice(0, MOST_STEPS).map(one => String(one?.text ?? one).slice(0, STEP_LENGTH))
    : (plan || []).map(({ t }) => t);
  const current = Number(step) || (isNew ? 1 : 0);
  if (!texts.length || !current) return plan;
  const before = byText(plan);
  return texts.map((text, index) => {
    const state = stateAt(index + 1, current);
    return { t: text, s: state, ...(state === 'done' ? { at: before.get(text)?.at || now() } : {}) };
  });
}
