import { newsLengthSchema, spaceClearSchema, teamAskSchema } from '../../../../../shared/postedCards.ts';
import * as Posted from '../../../modules/posted/index.ts';
import { readInput } from '../input.ts';

export const POSTED = {
  'team-ask'(input: unknown) {
    const { agentId, id } = readInput(teamAskSchema, input);
    Posted.askTeamWork(agentId, id);
  },
  'space-clear'(input: unknown) {
    const { agentId, id, count } = readInput(spaceClearSchema, input);
    Posted.clearSpace(agentId, id, count);
  },
  'news-length'(input: unknown) {
    const { agentId, id, level } = readInput(newsLengthSchema, input);
    Posted.keepNewsLength(agentId, id, level);
  },
};
