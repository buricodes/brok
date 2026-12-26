import type { Around, Thing } from '@/features/finder/index.ts';
import type { Bot } from '@shared/window.ts';
import { shortcutName } from '@/lib/commandKey.ts';
import { SETTING_NAMES } from '../settings/places.ts';
import { chatStore } from '../state/chatStore.ts';
import { findStore } from '../state/find.ts';
import { isChatOpen } from '../state/place.ts';
import { sidePanel } from '../state/sidePanel.ts';
import { chatBotOf, latestFirst, team } from '../state/team.ts';
import { changeLook, makeRoom, pauseBot } from './bots.tsx';
import { interview, openChat, openedBot, startFresh } from './chat.ts';
import { addFiles } from './files.ts';
import { openLook, openWelcome, toggleShortcuts } from './overlays.ts';
import { openPlace } from './places.ts';
import { openSettings } from './settings.ts';
import { nameOfSettings } from '../settings/names.ts';

const PLACES = [
  { name: 'Tasks', place: 'tasks' },
  { name: 'Routines', place: 'routines', also: 'watching schedule' },
  { name: 'Pages', place: 'pages', also: 'dashboard' },
  { name: 'Inbox', place: 'inbox', also: 'feed brief' },
  { name: 'Meeting notes', place: 'meeting', also: 'calls' },
  { name: 'Library', place: 'library', also: 'files documents pictures tables videos' },
  { name: 'Your day', place: 'day', also: 'time focus' },
  { name: 'Brain', place: 'brain', also: 'map memory' },
  { name: 'About you', place: 'about', also: 'email address phone birthday details forms' },
];

const toDo = (name: string, also: string, run: () => unknown, note = ''): Thing => ({
  ...{ group: 'Do', name, note, also, icon: 'add', run },
});

function noteOn(bot: Bot) {
  if (team.isWorking(bot.id)) return 'Working now';
  if (bot.hidden) return 'Hidden';
  return bot.room ? 'Room' : '';
}
const everyBot = () =>
  latestFirst(team.state.agents).map((bot): Thing => ({
    ...{ group: 'Bots', name: bot.name, also: bot.purpose, bot: chatBotOf(bot), note: noteOn(bot) },
    run: () => openChat(bot.id),
  }));

function aboutOpenBot(bot: Bot): Thing[] {
  if (bot.room) return [];
  return [
    toDo(`Open the computer of ${bot.name}`, 'browser screen', () => sidePanel.open('computer')),
    toDo(`About ${bot.name}`, 'details skills', () => sidePanel.open('info')),
    toDo(`Change the look of ${bot.name}`, 'face shape colour', () => changeLook(bot)),
  ];
}
function inOpenChat(bot: Bot): Thing[] {
  const canPause = !bot.room && bot.id !== team.mainBot;
  const pause = `${bot.paused ? 'Resume' : 'Pause'} ${bot.name}`;
  return [
    toDo('Find in this chat', 'search', findStore.open, shortcutName('F', ' ')),
    toDo('Add files', 'attach upload', addFiles),
    ...aboutOpenBot(bot),
    toDo(`New conversation with ${bot.name}`, 'clear fresh', () => startFresh(bot.id)),
    ...(canPause ? [toDo(pause, 'stop', () => pauseBot(bot))] : []),
  ];
}

const inSettings = () =>
  SETTING_NAMES.map(({ words, place }): Thing => {
    const title = nameOfSettings(place);
    return {
      ...{ group: 'Settings', name: words, note: title === words ? '' : title, icon: 'go' },
      run: () => openSettings(place),
    };
  });

export function readThings(): Around {
  const bot = isChatOpen() ? openedBot() : undefined;
  const things: Thing[] = [
    ...everyBot(),
    toDo('New Bot', 'hire create', () => openPlace('hire'), shortcutName('N', ' ')),
    toDo('New room', 'group create', makeRoom),
    toDo('Start a meeting', 'record notes call', () => openPlace('meeting')),
    ...(bot ? inOpenChat(bot) : []),
    toDo('Let Brok get to know you', 'interview questions', interview),
    toDo('Make it yours', 'look theme colours letters text size dark light', openLook),
    toDo('Shortcuts', 'keyboard keys', toggleShortcuts, shortcutName('/', ' ')),
    toDo('Getting started', 'help set up tour', () => openWelcome()),
    ...PLACES.map(({ name, place, also }): Thing => ({
      ...{ group: 'Go to', name, also, icon: 'go' },
      run: () => openPlace(place),
    })),
    ...inSettings(),
  ];
  return {
    ...{ things, mainBot: team.mainBot, mainName: team.nameOf(team.mainBot) ?? 'Brok' },
    chatWith: bot ? chatStore.state.botId : '',
  };
}
