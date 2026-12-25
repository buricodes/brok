import { db } from '../../lib/store.ts';
import * as Routines from '../../modules/routines/index.ts';
import { onCall } from './service.ts';
import type { ForBot } from './service.ts';

interface OneRoutine extends ForBot {
  automationId: string;
}
type Switched = OneRoutine & { isEnabled: boolean };

const automationsOf = (botId: string) => Routines.forAgent(botId).map(Routines.wire);
const runNow = ({ automationId }: OneRoutine) => {
  Routines.runNow(automationId);
  return {};
};

onCall('ListAgentAutomations', ({ agentId }: ForBot) => ({ automations: automationsOf(agentId) }));
onCall('ListAccountAutomations', ({ agentIds }: { agentIds: string[] }) => ({
  agents: (agentIds.length ? agentIds : Object.keys(db.agents)).map(agentId => ({
    agentId,
    automations: automationsOf(agentId),
  })),
}));
onCall('ListAgentRoutines', ({ agentId }: ForBot) => ({
  routines: Routines.forAgent(agentId).map(Routines.routineWire),
  routinePolicy: { allowCollaboratorCreation: true, viewerAllowedActions: [1, 2] },
}));
onCall('SetAgentAutomationEnabled', ({ agentId, automationId, isEnabled }: Switched) => {
  Routines.update(automationId, { isEnabled });
  return { automations: automationsOf(agentId) };
});
onCall('SetAgentRoutineEnabled', ({ automationId, isEnabled }: Switched) => ({
  routine: Routines.routineWire(Routines.update(automationId, { isEnabled })!),
}));
onCall('DeleteAgentAutomation', ({ agentId, automationId }: OneRoutine) => {
  Routines.remove(automationId);
  return { automations: automationsOf(agentId) };
});
onCall('RunAgentAutomationNow', runNow);
onCall('RerunAgentAutomationFromCard', runNow);
