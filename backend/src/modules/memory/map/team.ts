import type { Agent } from '../../../types/data.ts';
import { agentById, emailAccounts, inboxItems, memoriesOnMap, routines, tasksOf } from '../repository.ts';
import type { MapDraft } from './draft.ts';

const MOST_NEWS = 60;

export function addBots({ main, add, link }: MapDraft, bots: Agent[]) {
  for (const bot of bots)
    add({
      id: bot.id,
      type: 'bot',
      name: bot.name,
      purpose: bot.purpose || '',
      main: bot.id === main,
      color: bot.faceColor || bot.avatarColor || '',
      shape: bot.avatarShape || '',
    });
  for (const { id } of bots) if (id !== main) link(main, id, 'team');
}

export function addRooms({ add, link }: MapDraft, rooms: Agent[]) {
  for (const { id, name, description, memberAgentIds } of rooms) {
    add({ id, type: 'room', name, detail: description || 'A group chat' });
    for (const member of memberAgentIds || []) link(id, member, 'hub');
  }
}

export function addMemories({ main, add, link, addHub }: MapDraft) {
  const memories = memoriesOnMap();
  const you = addHub('you', 'About you', main, `${memories.length} things Brok remembers about you`);
  for (const { id, text, agentId, createdAt } of memories) {
    add({ id, type: 'memory', name: 'Memory', detail: text, at: createdAt });
    link(you, id);
    if (agentById(agentId)) link(agentId, id, 'leaf');
  }
}

export function addRoutines({ add, link, addHub }: MapDraft) {
  for (const { id, agentId, name, isEnabled, schedule, runs } of routines()) {
    const bot = agentById(agentId);
    if (!bot) continue;
    const hub = addHub(
      `routines:${agentId}`,
      `${bot.name}'s routines`,
      agentId,
      `${bot.name}'s scheduled work`,
    );
    const detail = (isEnabled ? '' : 'Paused. ') + (schedule || '');
    add({ id, type: 'routine', name, detail, at: runs?.at(-1)?.startedAt });
    link(hub, id);
    link(agentId, id, 'own');
  }
}

export function addInbox({ main, add, link, addHub }: MapDraft) {
  const items = inboxItems().slice(0, MOST_NEWS);
  if (!items.length) return;
  const hub = addHub('inbox', 'Inbox', main, `${items.length} recent updates from the team`);
  for (const { id, title, botName, message, at, section, botId } of items) {
    add({ id, type: 'note', name: title || botName, detail: message, at, section });
    link(agentById(botId) ? botId : hub, id);
  }
}

export function addEmail({ main, add, link, addHub }: MapDraft) {
  const accounts = emailAccounts();
  if (!accounts.length) return;
  const hub = addHub('email', 'Email', main, `${accounts.length} connected mailboxes`);
  accounts.forEach(({ address, provider }, index) => {
    const detail = address || provider || 'Email account';
    link(hub, add({ id: `mail:${index}`, type: 'item', name: 'Mailbox', detail }));
  });
}

export function addTasks({ add, link, addHub }: MapDraft, bots: Agent[]) {
  for (const { id: botId, name: botName } of bots) {
    const tasks = tasksOf(botId);
    if (!tasks.length) continue;
    const hub = addHub(`tasks:${botId}`, `${botName}'s tasks`, botId, `${botName}'s tasks`);
    for (const { id, name, description } of tasks)
      link(hub, add({ id, type: 'item', name, detail: description || '' }));
  }
}
