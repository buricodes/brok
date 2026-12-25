import { drawSheet } from '../sheet/picture.ts';
import { planSheet } from '../sheet/plan.ts';
import { saveSheet, undoSheet } from '../sheet/save.ts';
import { planText } from '../text/plan.ts';
import { saveText, undoText } from '../text/save.ts';
import type { ChangeRequest, GoogleFile, Picture, Plan, SheetPlan, TextPlan, Undo } from '../types.ts';

export const planChange = (file: GoogleFile, request: ChangeRequest): Promise<Plan> =>
  file.kind === 'sheet' ? planSheet(file, request) : planText(file, request);

const isSheetPlan = (plan: Plan): plan is SheetPlan => 'parts' in plan;
const drawText = ({ spots, count }: TextPlan): Picture => ({ spots, count });

export const drawChange = async (file: GoogleFile, plan: Plan): Promise<Picture> =>
  isSheetPlan(plan) ? drawSheet(file, plan) : drawText(plan);
export const saveChange = (file: GoogleFile, plan: Plan): Promise<Undo | null> =>
  isSheetPlan(plan) ? saveSheet(file, plan) : saveText(file, plan);
export const undoChange = (file: GoogleFile, undo: Undo) =>
  undo.parts ? undoSheet(file, undo) : undoText(file, undo);
