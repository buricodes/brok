import { accessOf, reviewSettings } from './repository.ts';

export const REVIEW = 1;
export const READ_ONLY = 2;
export const RUN_EVERYTHING = 3;

export function modeOf() {
  const { isEnabled, approvalMode } = reviewSettings();
  return isEnabled ? approvalMode || REVIEW : RUN_EVERYTHING;
}

export function modeWith(access?: string) {
  if (access === 'full') return RUN_EVERYTHING;
  if (access === 'ask' || access === 'auto') return REVIEW;
  return modeOf();
}

export const readOnly = () => modeOf() === READ_ONLY;

export function runsEverything(agentId: string) {
  const access = accessOf(agentId);
  return access ? access === 'full' : modeOf() === RUN_EVERYTHING;
}
