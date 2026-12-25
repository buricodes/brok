import { notch } from '../state/NotchStore.ts';
import { tell } from '../state/post.ts';

export function stopJob(agentId: string) {
  void tell('/rpc/BotService/InterruptAgentRun', { agentId });
  notch.change({ botView: null });
  notch.flash('Stopped');
}
