import { askFirst } from './requests/index.ts';
import { review } from './review.ts';
import * as Rules from './rules/index.ts';
import type { AskRequest, ToolInput } from './types.ts';

interface Doing {
  agentId: string;
  tool: string;
  input: ToolInput;
  concern: string;
}

export async function askIfRisky({ agentId, tool, input, concern }: Doing, request: AskRequest) {
  if (!Rules.forKey(agentId, request.key)) {
    const { verdict, reason, said } = await review({ agentId, tool, input, app: null }, concern);
    if (verdict === 'allow') return true;
    return askFirst(agentId, { ...request, reason: reason || request.reason, said });
  }
  return askFirst(agentId, request);
}
