import { isLead } from '../repository.ts';

export const ONLY_LEAD = 'Only Brok, the team lead, can do this. Ask Brok with message_bot.';

export const onlyLead =
  <Given, Answer>(run: (given: Given, agentId: string) => Answer) =>
  (agentId: string, given: Given): Answer | string =>
    isLead(agentId) ? run(given, agentId) : ONLY_LEAD;
