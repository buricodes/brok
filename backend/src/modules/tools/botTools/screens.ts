import { HandOff } from '../../approvals/index.ts';
import * as Computers from '../../computers/index.ts';
import { Vision } from '../../computers/index.ts';
import { WHICH_SCREEN, type WantedScreen } from '../../computers/vision.ts';
import type { BotTool } from '../types.ts';
import { text } from '../../../lib/toolInput.ts';

const LONGEST_INSTRUCTION = 300;
const ENDINGS: Record<string, string> = {
  handed_back: 'The user finished and handed your computer back. Look at the page again before you continue.',
  dismissed:
    'The user dismissed the request without taking over. Do not ask again for this step; tell them what is blocked and stop.',
};

export const requestTakeover: BotTool = {
  name: 'request_takeover',
  description:
    'Hand your computer to the user for a step only a human can do: logging in, a captcha, a 2FA or verification code, a payment confirmation, or a cookie or consent wall you cannot get past. Leave the browser on the exact page first. Pass one short instruction of what they should do (for example: Log in to X with your account, and click Save if the browser offers to save the password). Waits until they press Done, then returns; take a fresh look at the page before continuing. Never ask for passwords in chat instead.',
  inputSchema: {
    type: 'object',
    required: ['instruction'],
    properties: { instruction: text('One short sentence telling the user what to do on your computer') },
  },
  run: async (agentId: string, { instruction }: { instruction?: unknown }) => {
    if (!(await Computers.status(agentId))?.vncUrl)
      return 'Your computer is not running, so the user cannot take over. Ask them with ask_user instead.';
    const wish = String(instruction || 'Please finish this step on my computer.');
    const ending = await HandOff.request(agentId, wish.slice(0, LONGEST_INSTRUCTION));
    return (
      ENDINGS[ending] ?? 'The user did not take over in time. Tell them briefly what is blocked and stop.'
    );
  },
};

export const seeScreen: BotTool = {
  name: 'see_screen',
  description:
    "Take a picture of what the user means on their screen and look at it. By itself it takes only the one window they mean: where they selected text, where their mouse rested while they spoke, or the window they are using. Pass app or screen when they name one. If it shows the wrong thing, ask which one they mean, do not go through every screen. Use only when the user asks you to look at, read, check or help with something on their screen (for example: what's this error, look at my screen, what do you think of this page). Never use it on your own initiative.",
  inputSchema: { type: 'object', properties: WHICH_SCREEN },
  run: async (_agentId: string, input: WantedScreen) => {
    const screens = await Vision.captureWanted(input);
    const pictures = screens.map(({ label, file }) => `${label}:\n${Vision.imageMarker(file)}`);
    return `Taken just now:\n${pictures.join('\n\n')}`;
  },
};
