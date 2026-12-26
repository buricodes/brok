import { screen } from 'electron';
import type { z } from 'zod';
import type { FocusedField, FocusedWindow, MacApp } from '../native/types.ts';
import { OFF_LIMITS } from './limits.ts';
import type { liveSchema } from './schema.ts';
import type { HandsNeeds, Tools } from './types.ts';

export async function live({ ask, job }: Tools, { n, x, y }: z.output<typeof liveSchema>) {
  const app = job.currentApp();
  if (!app) return { app: null };
  job.app = app;
  const { pid, name, bundleId } = app;
  const focused = await ask('focused', { pid });
  const target = n === undefined ? null : await ask('where', { n });
  const under = x === undefined ? null : await ask('at', { x, y, pid });
  return { app: { name, bundleId, pid }, offLimits: OFF_LIMITS.has(bundleId), focused, target, under };
}

async function readFront({ ask }: Tools, front: MacApp | null) {
  const nothing: { field: FocusedField; window: FocusedWindow } = { field: {}, window: {} };
  if (!front || OFF_LIMITS.has(front.bundleId)) return nothing;
  const field = await ask('focused', { pid: front.pid });
  const window = await ask('focus', { pid: front.pid }).catch((): FocusedWindow => ({}));
  return { field, window };
}

const pathOf = (document = '') =>
  /^file:/i.test(document) ? decodeURIComponent(document.replace(/^file:\/\//i, '')) : '';

export async function pointed(tools: Tools, pointing: NonNullable<HandsNeeds['pointing']>) {
  const mouse = screen.getCursorScreenPoint();
  const under = await tools.ask('at', mouse);
  const owner = tools.askNow('running').find(app => app.pid === under.pid);
  const front = tools.job.appInFront();
  const { field, window } = await readFront(tools, front);
  return {
    mouse,
    app: owner?.name || '',
    offLimits: !!owner && OFF_LIMITS.has(owner.bundleId),
    under: under.own ? null : { role: under.role || '', label: under.label || '' },
    selected: field.selected || '',
    selectedIn: field.selected && front ? front.name : '',
    document: pathOf(window.document),
    documentIn: front?.name || '',
    during: (pointing() || [])
      .filter(item => !OFF_LIMITS.has(item.bundleId))
      .map(({ bundleId, ...item }) => item),
  };
}
