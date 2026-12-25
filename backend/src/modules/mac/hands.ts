import { mascotPost } from '../../lib/notchLink.ts';
import type { HandsAnswers } from './types.ts';

const ANSWER_MS = 30_000;

export const askHands = <Name extends keyof HandsAnswers>(
  name: Name,
  args?: object,
  timeoutMs = ANSWER_MS,
): Promise<HandsAnswers[Name]> =>
  mascotPost('/hands', { op: name, args }, { timeoutMs }).then(response => response.json());
