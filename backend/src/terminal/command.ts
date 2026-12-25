import fs from 'node:fs';
import * as Gateway from './gateway.ts';
import type { Reply, TeamBot } from './gateway.ts';
import { HELP } from './help.ts';
import { fail, sayWith } from './output.ts';
import type { Say } from './output.ts';
import { exportTeam, importTeam } from './teams.ts';
import { readWords } from './words.ts';
import type { Options } from './words.ts';

const LONGEST_WAIT_SECONDS = 600;
const USUAL_MESSAGES = '20';

type Command = (words: string[], options: Options, say: Say) => Promise<void>;

const describe = (bot: TeamBot) =>
  [
    bot.name,
    bot.main ? ' (lead)' : '',
    bot.room ? ' (room)' : '',
    bot.busy ? ', working' : '',
    bot.paused ? ', paused' : '',
    bot.purpose ? `: ${bot.purpose}` : '',
  ].join('');
function replyText(answer: Reply) {
  if (answer.queued) return 'Sent.';
  if (answer.timedOut) return 'Still working; check later with brok history.';
  return answer.reply || '(no reply)';
}

const bots: Command = async (_words, _options, say) => {
  const team = await Gateway.listBots();
  say(team, team.bots.map(describe).join('\n'));
};
const ask: Command = async ([bot, ...words], options, say) => {
  let text = words.join(' ');
  if (!text && !process.stdin.isTTY) text = fs.readFileSync(0, 'utf8');
  if (!bot || !text.trim()) throw new Error('usage: brok ask <bot> <message>');
  const answer = await Gateway.ask(bot, {
    text,
    wait: !options.noWait,
    timeoutSec: Number(options.timeout) || LONGEST_WAIT_SECONDS,
    from: options.from,
  });
  say(answer, replyText(answer));
  if (answer.ok === false) process.exit(1);
};
const history: Command = async ([bot], options, say) => {
  if (!bot) throw new Error('usage: brok history <bot>');
  const chat = await Gateway.history(bot, options.limit || USUAL_MESSAGES, options.q);
  say(chat, Gateway.historyText(chat));
};
const stop: Command = async ([bot], _options, say) => {
  if (!bot) throw new Error('usage: brok stop <bot>');
  say(await Gateway.stop(bot), 'Stopped.');
};

const COMMANDS: Record<string, Command> = { bots, ask, history, stop };
const TEAM_COMMANDS: Record<string, Command> = { export: exportTeam, import: importTeam };

function find(name: string, words: string[]) {
  const isTeam = name === 'team' && Object.hasOwn(TEAM_COMMANDS, words[0] ?? '');
  if (isTeam) return { command: TEAM_COMMANDS[words[0]!]!, words: words.slice(1) };
  if (!Object.hasOwn(COMMANDS, name)) throw new Error(`unknown command ${name}. Try brok help.`);
  return { command: COMMANDS[name]!, words };
}

export async function runCommand(typed: string[]) {
  const { words: all, options } = readWords(typed);
  const [name, ...rest] = all;
  if (!name || name === 'help' || options.help) return console.log(HELP);
  try {
    const { command, words } = find(name, rest);
    await command(words, options, sayWith(!!options.json));
  } catch (error) {
    fail(error, !!options.json);
  }
}
