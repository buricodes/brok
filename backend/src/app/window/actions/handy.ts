import {
  callNumberSchema,
  handyReminderSchema,
  planItemSchema,
  planReminderSchema,
} from '../../../../../shared/handyCards.ts';
import * as Handy from '../../../modules/handy/index.ts';
import { readInput } from '../input.ts';

export const HANDY = {
  'weather-remind'(input: unknown) {
    const { agentId, id, isWanted } = readInput(handyReminderSchema, input);
    Handy.remindWeather(agentId, id, isWanted);
  },
  'plan-remind'(input: unknown) {
    const { agentId, id, place, isWanted } = readInput(planReminderSchema, input);
    Handy.remindPlan(agentId, id, place, isWanted);
  },
  async 'plan-calendar'(input: unknown) {
    const { agentId, id, place } = readInput(planItemSchema, input);
    await Handy.addToCalendar(agentId, id, place);
  },
  'call-number'(input: unknown) {
    const { phone, isMessage } = readInput(callNumberSchema, input);
    Handy.callNumber(phone, isMessage);
  },
};
