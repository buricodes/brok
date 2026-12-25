import * as Config from '../../../config/config.ts';
import type { Config as Settings } from '../../../types/config.ts';
import type { Answer, StepTalk, ToolSpec } from '../types.ts';
import { providerOf, type Provider } from '../providers.ts';
import { askAnthropic } from './anthropicStep.ts';
import { askOpenAi } from './openAiStep.ts';

export interface StepAsked {
  provider: Provider;
  settings: Settings;
  talk: StepTalk;
  tools: ToolSpec[];
}

export const askModel = (asked: StepAsked): Promise<Answer> =>
  asked.provider.anthropic ? askAnthropic(asked) : askOpenAi(asked);

export function step(talk: StepTalk, tools: ToolSpec[]): Promise<Answer> {
  const settings: Settings = { ...Config.get(), ...talk.brain };
  if (talk.model) settings.apiModel = talk.model;
  return askModel({ provider: providerOf(settings), settings, talk, tools });
}
