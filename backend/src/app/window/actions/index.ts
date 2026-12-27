import { OPS as APPS } from '../../../modules/apps/index.ts';
import { Reminders, Rules, Tricks } from '../../../modules/approvals/index.ts';
import * as BotFiles from '../../../modules/bots/sharing/index.ts';
import { OPS as CHECKS } from '../../../modules/checks/index.ts';
import { OPS as MAIL_CARDS } from '../../../modules/email/index.ts';
import { OPS as FILMS } from '../../../modules/film/index.ts';
import { OPS as FOLDERS } from '../../../modules/folders/index.ts';
import { OPS as GOOGLE_FILES } from '../../../modules/google/index.ts';
import { OPS as HELPERS } from '../../../modules/hire/index.ts';
import { OPS as LIBRARY } from '../../../modules/library/index.ts';
import { OPS as LINKS } from '../../../modules/links/index.ts';
import { OPS as SIGN_INS } from '../../../modules/logins/index.ts';
import { OPS as MEETINGS } from '../../../modules/meetings/index.ts';
import { Later } from '../../../modules/models/index.ts';
import { OPS as PAGES } from '../../../modules/pages/index.ts';
import { OPS as ROUTINES } from '../../../modules/routines/index.ts';
import { OPS as SETTINGS } from '../../../modules/settings/actions.ts';
import { OPS as SKILLS } from '../../../modules/skills/index.ts';
import { OPS as SAVINGS } from '../../../modules/usage/savings/index.ts';
import { OPS as AUDIO } from '../../../modules/voice/audio.ts';
import { OPS as WATCHES } from '../../../modules/watches/index.ts';
import { OPS as WELCOME } from '../../../modules/welcome/index.ts';
import { OPS as X_POSTS } from '../../../modules/x/index.ts';
import { ABOUT_YOU } from './aboutYou.ts';
import { ACCOUNT } from './account.ts';
import { ARRANGEMENT } from './arrangement.ts';
import { BOTS } from './bots.ts';
import { CARDS } from './cards.ts';
import { CHAT } from './chat.ts';
import { CHAT_FILES } from './chatFiles.ts';
import { COMPUTER } from './computer.ts';
import { FILES } from './files.ts';
import { HANDY } from './handy.ts';
import { MAIL } from './mail.ts';
import { PICTURES } from './pictures.ts';
import { POSTED } from './posted.ts';
import { PULLS } from './pulls.ts';
import { TASKS } from './tasks.ts';
import { VOICE } from './voice.ts';

export type Action = (input: never) => unknown;

const ACTIONS: Record<string, Action> = {
  ...SETTINGS,
  ...ABOUT_YOU,
  ...AUDIO,
  ...MEETINGS,
  ...WELCOME,
  ...HELPERS,
  ...APPS,
  ...SIGN_INS,
  ...GOOGLE_FILES,
  ...WATCHES,
  ...PAGES,
  ...Later.OPS,
  ...LINKS,
  ...SAVINGS,
  ...Tricks.OPS,
  ...Rules.OPS,
  ...MAIL_CARDS,
  ...MAIL,
  ...HANDY,
  ...PICTURES,
  ...POSTED,
  ...PULLS,
  ...X_POSTS,
  ...FILMS,
  ...FOLDERS,
  ...CHECKS,
  ...LIBRARY,
  ...SKILLS,
  ...ROUTINES,
  ...Reminders.OPS,
  ...BotFiles.OPS,
  ...CHAT,
  ...CARDS,
  ...BOTS,
  ...ARRANGEMENT,
  ...COMPUTER,
  ...FILES,
  ...CHAT_FILES,
  ...TASKS,
  ...VOICE,
  ...ACCOUNT,
};

export const actionFor = (name: string) => (Object.hasOwn(ACTIONS, name) ? ACTIONS[name] : undefined);
