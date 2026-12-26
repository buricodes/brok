import { pullCardSchema, pullMergeSchema } from '../../../../../shared/pullWatch.ts';
import * as Pulls from '../../../modules/pulls/index.ts';
import { readInput } from '../input.ts';

export const PULLS = {
  'pull-files'(input: unknown) {
    const { agentId, id } = readInput(pullCardSchema, input);
    return Pulls.filesOf(agentId, id);
  },
  async 'pull-merge'(input: unknown) {
    const { agentId, id, head } = readInput(pullMergeSchema, input);
    await Pulls.merge(agentId, id, head);
  },
};
