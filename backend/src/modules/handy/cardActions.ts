import type { PlanItem } from '../../../../shared/handyCards.ts';
import * as Platform from '../../lib/platform.ts';
import * as Transcript from '../../lib/transcript.ts';
import { AppleApps } from '../mac/index.ts';
import { phoneIn } from './given.ts';
import { changeReminder } from './reminders.ts';

const HOUR_MS = 3_600_000;
const GONE = 'That card is not in this chat any more.';

function findRow(agentId: string, id: string) {
  const row = Transcript.find(agentId, id);
  if (!row) throw new Error(GONE);
  return row;
}

export function remindWeather(agentId: string, id: string, isWanted: boolean) {
  const row = findRow(agentId, id);
  const weather = row.body.message?.weather;
  if (!weather?.reminder) throw new Error(GONE);
  const reminder = changeReminder(agentId, weather.reminder, isWanted);
  Transcript.update(agentId, row, { message: { type: 'weather-card', weather: { ...weather, reminder } } });
}

function findItem(agentId: string, id: string, place: number) {
  const row = findRow(agentId, id);
  const plan = row.body.message?.plan;
  const item = plan?.list[place];
  if (!plan || !item) throw new Error(GONE);
  const change = (news: Partial<PlanItem>) => {
    const list = plan.list.map((each, at) => (at === place ? { ...each, ...news } : each));
    Transcript.update(agentId, row, { message: { type: 'plan-card', plan: { ...plan, list } } });
  };
  return { item, change };
}

export function remindPlan(agentId: string, id: string, place: number, isWanted: boolean) {
  const { item, change } = findItem(agentId, id, place);
  if (!item.reminder) throw new Error(GONE);
  change({ reminder: changeReminder(agentId, item.reminder, isWanted) });
}

export async function addToCalendar(agentId: string, id: string, place: number) {
  const { item } = findItem(agentId, id, place);
  if (item.isInCalendar) return;
  if (!item.start) throw new Error('This has no day and time.');
  const start = new Date(item.start).getTime();
  const end = item.end ? new Date(item.end).getTime() : start + HOUR_MS;
  await AppleApps.addToCalendar({
    title: item.title,
    start,
    end: Math.max(end, start),
    location: item.address ?? '',
    notes: item.detail ?? '',
  });
  findItem(agentId, id, place).change({ isInCalendar: true });
}

export function callNumber(given: string, isMessage = false) {
  const phone = phoneIn(given)?.replace(/[^\d+]/g, '');
  if (!phone) throw new Error('That is not a phone number.');
  Platform.open(`${isMessage ? 'sms' : 'tel'}:${phone}`);
}
