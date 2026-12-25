import { clipboard } from 'electron';
import { z } from 'zod';
import { openBar } from '../bar/index.ts';
import { saveSnippet } from '../dictation/index.ts';
import { tellNotch, tellNotchLater } from '../notch/index.ts';
import type { Sender } from '../send/index.ts';
import { setTranslate } from '../translate/index.ts';
import { anything } from '../lib/read.ts';
import { LONGEST, putBack, rewrite, undo } from './rewrite.ts';
import type { RightClickJob } from './rewrite.ts';
import { bringForward, hide, isShowing, showPill, takeMouse, tellHere } from './window.ts';

const LONGEST_NAME = 60;
const LONGEST_SHOWN = 400;

export type Action = (data: unknown) => unknown;

export interface JobKeeper {
  current: () => RightClickJob;
  next: () => () => boolean;
}

const sendSchema = z.object({ botId: z.string(), words: anything });
const sizeSchema = z.object({ height: anything });
const openSchema = z.object({ botId: anything, messageId: anything });

const sendActions = (sender: Sender, { current }: JobKeeper): Record<string, Action> => ({
  send() {
    const { app, title, at, looked, chosen } = current();
    return sender.fromMenu({ app, title, at, looked, raw: chosen.text });
  },
  sendGo(data) {
    const { botId, words } = sendSchema.parse(data);
    return sender.send(botId, words);
  },
  sendClose: () => sender.close(),
  sendSize: data => sender.resize(sizeSchema.parse(data).height),
  sendOpen(data) {
    const { botId, messageId } = openSchema.parse(data);
    sender.openChat(botId, messageId);
  },
});

const textActions = ({ current, next }: JobKeeper): Record<string, Action> => {
  const write = (how: string) => () => rewrite(current(), how, next());
  return {
    better: write('better'),
    shorter: write('shorter'),
    translate: write('translate'),
    putBack: () => putBack(current()),
    undo,
    ask() {
      hide();
      openBar({ text: current().chosen.text.slice(0, LONGEST), app: current().app.name });
    },
    askHere() {
      hide();
      openBar({ here: true, app: current().app.name });
    },
    speak() {
      hide();
      tellNotchLater('read-out', current().chosen.text.slice(0, LONGEST));
    },
  };
};

function keepSnippet(name: unknown, text: string) {
  const short = String(name || '')
    .trim()
    .slice(0, LONGEST_NAME);
  const isSaved = saveSnippet(short, text.slice(0, LONGEST));
  hide();
  if (isSaved) showPill({ state: 'done', text: 'Saved. Say it while dictating.' });
  else showPill({ state: 'bad', text: 'It could not be saved.' });
}

const otherActions = ({ current }: JobKeeper): Record<string, Action> => ({
  snippet() {
    bringForward(true);
    tellHere('snippet', { text: current().chosen.text.slice(0, LONGEST_SHOWN) });
  },
  saveSnippet: name => keepSnippet(name, current().chosen.text),
  copy(text) {
    clipboard.writeText(String(text || ''));
    hide();
    showPill({ state: 'done', text: 'Copied' });
  },
  talk() {
    hide();
    tellNotch('talk');
  },
  translateChat() {
    hide();
    setTranslate(true);
  },
  close(asked) {
    if (isShowing(asked)) hide();
  },
  over: isOver => takeMouse(!!isOver),
});

export const createActions = (sender: Sender, keeper: JobKeeper): Record<string, Action> => ({
  ...sendActions(sender, keeper),
  ...textActions(keeper),
  ...otherActions(keeper),
});
