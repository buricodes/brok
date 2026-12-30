import { ipcMain, screen } from 'electron';
import type { BrowserWindow } from 'electron';
import { z } from 'zod';
import type { Marking, Pointer } from '../hands/index.ts';
import { markSchema } from '../hands/schema.ts';
import type { Frame } from '../native/types.ts';
import { anything } from '../lib/read.ts';
import { followScroll } from './followScroll.ts';
import { noteWorkingOn, stageFor, tellStage } from './stages.ts';

const MARKS_AT_ONCE = 8;
const USUAL_MARK_MS = 30_000;

const drawSchema = z.object({ add: z.array(markSchema), replace: anything });

type Kind = 'pointer' | 'marks' | 'selection';
const drawnOn: Record<Kind, BrowserWindow | null> = { pointer: null, marks: null, selection: null };
const GONE: Record<Kind, unknown> = { pointer: null, marks: { clear: true }, selection: null };

function stageAt(x: number, y: number) {
  return stageFor(screen.getDisplayNearestPoint({ x: Math.round(x), y: Math.round(y) }));
}

function moveTo(kind: Kind, stage: BrowserWindow) {
  const before = drawnOn[kind];
  if (before && before !== stage) tellStage(before, kind, GONE[kind]);
  drawnOn[kind] = stage;
  return stage.getBounds();
}

let pointerWas: Pointer | null = null;

const seenFrom = (stage: BrowserWindow, { x, y }: Pick<Pointer, 'x' | 'y'>) => {
  const origin = stage.getBounds();
  return { x: x - origin.x, y: y - origin.y };
};

export function showPointer(pointer: Pointer | null) {
  const [stageBefore, before] = [drawnOn.pointer, pointerWas];
  pointerWas = pointer;
  if (!pointer) {
    noteWorkingOn(null);
    return tellStage(stageBefore, 'pointer', null);
  }
  const stage = stageAt(pointer.x, pointer.y);
  if (!stage) return;
  drawnOn.pointer = stage;
  noteWorkingOn(stage);
  const isCrossing = !!before && !!stageBefore && stageBefore !== stage && !stageBefore.isDestroyed();
  if (isCrossing)
    tellStage(stageBefore, 'pointer', { ...pointer, ...seenFrom(stageBefore, pointer), isLeaving: true });
  const from = isCrossing ? { from: seenFrom(stage, before) } : {};
  tellStage(stage, 'pointer', { ...pointer, ...seenFrom(stage, pointer), ...from });
}

export function showMarks(marking: Marking) {
  const { clear, add = [], forMs } = marking;
  const [first] = add;
  if (clear || !first) return tellStage(drawnOn.marks, 'marks', marking);
  const { x = 0, y = 0, w = 0, h = 0 } = first;
  const stage = stageAt(x + w / 2, y + h / 2);
  if (!stage) return;
  const origin = moveTo('marks', stage);
  const local = add.map(mark => ({ ...mark, x: (mark.x ?? 0) - origin.x, y: (mark.y ?? 0) - origin.y }));
  tellStage(stage, 'marks', { ...marking, add: local });
  followScroll((forMs || USUAL_MARK_MS) + 1000, {
    stage,
    isCurrent: () => drawnOn.marks === stage,
  });
}

export function showSelection(box: (Partial<Frame> & { done?: boolean }) | null) {
  if (!box?.w) return tellStage(drawnOn.selection, 'selection', null);
  const { x = 0, y = 0, w, h = 0 } = box;
  const stage = stageAt(x + w / 2, y + h / 2);
  if (!stage) return;
  const origin = moveTo('selection', stage);
  tellStage(stage, 'selection', { ...box, x: x - origin.x, y: y - origin.y });
}

export function listenForMarks() {
  ipcMain.on('draw-marks', (_event, given) => {
    const asked = drawSchema.safeParse(given);
    if (!asked.success) return;
    showMarks({ add: asked.data.add.slice(0, MARKS_AT_ONCE), replace: !!asked.data.replace });
  });
}
