import * as Platform from '../../lib/platform.ts';
import { TOOLS as ABOUT_YOU } from '../aboutYou/index.ts';
import * as Apps from '../apps/index.ts';
import { Phone } from '../computers/index.ts';
import { TOOLS as CHECKS } from '../checks/index.ts';
import * as DayLog from '../day/index.ts';
import { TeamTools } from '../bots/index.ts';
import { TOOLS as FILMS } from '../film/index.ts';
import { TOOLS as FOLDERS } from '../folders/index.ts';
import * as GoogleFiles from '../google/index.ts';
import { TOOLS as HANDY } from '../handy/index.ts';
import { TOOLS as LINKS } from '../links/index.ts';
import * as Signins from '../logins/index.ts';
import * as MacControl from '../mac/index.ts';
import { AppleApps, Coding, Focus } from '../mac/index.ts';
import type { ToolSpec } from '../models/types.ts';
import * as Pages from '../pages/index.ts';
import { Lighter } from '../routines/index.ts';
import { TOOLS as POSTED } from '../posted/index.ts';
import { TOOLS as PULLS } from '../pulls/index.ts';
import * as Steps from '../skills/index.ts';
import { TOOLS as TALKS } from '../talks/index.ts';
import * as Watch from '../watches/index.ts';
import { TOOLS as X_POSTS } from '../x/index.ts';
import { OWN_TOOLS } from './botTools/index.ts';
import { FOR_SMALL_MODELS } from './few.ts';
import type { BotTool } from './types.ts';

const NEEDS_MODEL = new Set(['use_mac', 'ask_for_mac_step']);
const ONLY_IN_CLAUDE_CODE = new Set(['approve', 'sign_in', 'read_link']);
const ONLY_ON_MAC = new Set([
  'draft_imessage',
  'read_imessages',
  'see_screen',
  'look_here',
  'use_mac',
  'ask_for_mac_step',
  'show_card',
  'edit_card',
  'my_day',
  'find_seen',
  ...AppleApps.TOOLS.map(tool => tool.name),
]);

const EVERY_TOOL: BotTool[] = [
  ...OWN_TOOLS,
  ...AppleApps.TOOLS,
  ...Focus.TOOLS,
  ...TeamTools.TOOLS,
  ...Phone.TOOLS,
  ...Steps.TOOLS,
  ...MacControl.TOOLS,
  ...Coding.TOOLS,
  ...DayLog.TOOLS,
  ...Apps.TOOLS,
  ...Signins.TOOLS,
  ...GoogleFiles.TOOLS,
  ...Lighter.TOOLS,
  ...Watch.TOOLS,
  ...Pages.TOOLS,
  ...X_POSTS,
  ...TALKS,
  ...FILMS,
  ...HANDY,
  ...POSTED,
  ...PULLS,
  ...ABOUT_YOU,
  ...FOLDERS,
  ...CHECKS,
  ...LINKS,
];
const TOOLS = Platform.MAC ? EVERY_TOOL : EVERY_TOOL.filter(tool => !ONLY_ON_MAC.has(tool.name));

export const findTool = (name?: string) => TOOLS.find(tool => tool.name === name);
export const offered = () => (MacControl.able() ? TOOLS : TOOLS.filter(tool => !NEEDS_MODEL.has(tool.name)));
export const toolSpecs = (isSmall = false): ToolSpec[] =>
  offered()
    .filter(tool => !ONLY_IN_CLAUDE_CODE.has(tool.name))
    .filter(tool => !isSmall || FOR_SMALL_MODELS.has(tool.name))
    .map(({ name, description, inputSchema }) => ({ name, description, inputSchema }));
