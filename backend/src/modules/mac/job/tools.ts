import { db } from '../../../lib/store.ts';
import * as Approvals from '../../approvals/index.ts';
import { currentJob } from './current.ts';
import * as Early from './early/early.ts';
import { runJob } from './useMac.ts';
import { text } from '../../../lib/toolInput.ts';

type AskedFirst = Parameters<typeof Approvals.askFirst>[1];

function useOwnMac(agentId: string, input: { goal?: unknown }) {
  if (agentId !== db.settings.mainAgentId)
    return "Only Brok can use the user's Mac. Use your own computer, or ask Brok with message_bot.";
  const goal = String(input.goal || '').trim();
  if (!goal) return 'Say what to do.';
  return Early.join(agentId, goal) ?? runJob(agentId, goal);
}

const readReason = (why: unknown) =>
  String(why || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160);

function askUser(agentId: string, botName: string, goal: string, why: string) {
  return Approvals.askFirst(agentId, {
    command: `use your Mac: ${goal.slice(0, 600)}`,
    summary: `Use your Mac: ${goal.slice(0, 140)}`,
    reason: why || `I need your Mac for this: ${goal.slice(0, 120)}`,
    said: `Hey, ${botName} would like me to do something on your Mac for it.${why ? ` ${why}` : ''} Is that okay?`,
    key: `mac-step:${agentId}:${goal}`,
  } as AskedFirst);
}

async function askForMacStep(agentId: string, input: { goal?: unknown; why?: unknown }) {
  const mainBot = db.settings.mainAgentId;
  const goal = String(input.goal || '').trim();
  if (process.platform !== 'darwin') return 'This only works on a Mac.';
  if (agentId === mainBot) return 'Use use_mac yourself.';
  if (!goal) return 'Say what to do.';
  if (currentJob()) return 'Brok is using the Mac for something else right now. Try again in a few minutes.';
  const botName = db.agents[agentId]?.name || 'A Bot';
  const isAllowed = await askUser(agentId, botName, goal, readReason(input.why));
  if (!isAllowed) return 'The user said no. Do it another way or tell them what you needed.';
  return runJob(mainBot!, `${botName} asked for this, and the user agreed: ${goal}`);
}

export const TOOLS = [
  {
    name: 'use_mac',
    description:
      "Use the user's own Mac for them, on their real screen: open apps and websites, click, type, read what is there, fill things in, collect information, take pictures, download attachments, point at things and draw on the screen to explain what is there, or teach them how to do something by ringing each next step for them to click themselves. It works in their own apps and browser, where they are already signed in. It is slower than a command and takes over a screen, so use it only for what needs the screen: when they ask you to do something in an app, or on a site they are signed in to (for example check Jira, reply to this email, play something in Spotify, show me where the export button is, explain this chart, teach me how to make a filter). When they say this or that, it knows what their mouse is on and what text they selected. Give one complete goal with every detail they gave you, and say what the result should be, not how to get there: it works by hand with the app's own tools, so never ask for a script or a Terminal unless the user did. Also and say exactly what to bring back. Say one short line to the user before you call it. It returns a report and the paths of any files it saved. They can watch, talk to it, or stop it. Not for files, folders, projects, code, git, installing or facts about the Mac, unless they want to see it done on screen: use a command for those. Not for web research that does not need their accounts: give that to another Bot.",
    inputSchema: {
      type: 'object',
      required: ['goal'],
      properties: {
        goal: text('The whole task in plain words, with names, wording to type and what to report back'),
      },
    },
    run: useOwnMac,
  },
  {
    name: 'ask_for_mac_step',
    description:
      "Ask Brok to do something on the user's own Mac for you (their real apps and the sites they are signed in to, not your own computer), for example read a page only they can see, download a file from their email, or fill something in where they are signed in. The user is asked first and can say no. Give one complete goal with every detail and say exactly what to bring back. Only when your own computer cannot do it.",
    inputSchema: {
      type: 'object',
      required: ['goal'],
      properties: {
        goal: text('The whole task in plain words, with names, wording to type and what to report back'),
        why: text('One short line the user hears: why you need their Mac'),
      },
    },
    run: askForMacStep,
  },
];
