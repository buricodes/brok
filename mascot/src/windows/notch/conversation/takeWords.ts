import type { PendingItem } from '@shared/notch.ts';
import { prepareSpeech } from '@/lib/sound/speech.ts';
import { answerAsk } from '../asks/asks.ts';
import { finishTyping } from '../dictation/finishTyping.ts';
import { listening } from '../listening/listening.ts';
import { notch } from '../state/NotchStore.ts';
import { enter, rest } from '../state/phase.ts';
import { sendToBrok } from '../state/post.ts';
import { answerIn, isGoodbye } from '../talk/words.ts';
import { speakFirst } from '../voice/lane.ts';
import { play } from '../voice/player.ts';
import {
  CLICK_TO_TALK,
  isStillComing,
  leaveConversation,
  restConversation,
  waitForReply,
} from './conversation.ts';
import { stopInstructing } from '../macWork/instruct.ts';
import { canBeShort, runShortCommand } from '../macWork/shortCommand.ts';
import { dropEarly } from '../macWork/startEarly.ts';
import { talk } from './talk.ts';
import { noteSaid } from './talkRecord.ts';

const ANSWERS = {
  approval: { yes: 'Done, allowed.', no: 'Okay, denied.' },
  memory: { yes: 'Got it, I will remember that.', no: 'Okay, I will not keep that.' },
};

async function answerAloud(item: PendingItem, answer: 'yes' | 'no', said: string) {
  leaveConversation();
  enter('thinking', `“${said}”`);
  await answerAsk(item, answer === 'yes');
  const line = ANSWERS[item.kind === 'memory' ? 'memory' : 'approval'][answer];
  const speech = prepareSpeech(line);
  await speakFirst(async () => {
    enter('speaking', line);
    await play(speech);
    rest();
  });
}

function sendWords(said: string) {
  const { isConversation, news } = notch.state;
  void sendToBrok(news.main ?? '', `[voice] ${said}`);
  if (isConversation) waitForReply();
  if (news.mac) notch.flash('Told Brok');
}

async function doShortOrSend(said: string) {
  const isDone = await runShortCommand(said);
  if (!isDone) return sendWords(said);
  if (notch.state.phase !== 'thinking') return;
  enter('idle', CLICK_TO_TALK);
  if (!notch.state.isConversation) return;
  talk.isFollowUp = true;
  void listening.start();
}

export function takeWords(said: string) {
  const { isDictating, isCommand, isConversation } = notch.state;
  const { answersFor, discardsNext } = talk;
  Object.assign(talk, { answersFor: null });
  stopInstructing();
  notch.change({ isDictating: false, isCommand: false });
  if (isDictating) return void finishTyping(said, isCommand);
  Object.assign(talk, { isFollowUp: false, discardsNext: false });
  if (discardsNext || !said || (isConversation && isGoodbye(said))) {
    dropEarly();
    if (said) leaveConversation();
    else if (isConversation && !isStillComing()) restConversation();
    return enter('idle', CLICK_TO_TALK);
  }
  const answer = answersFor && answerIn(said);
  if (answer) dropEarly();
  if (answer) return void answerAloud(answersFor, answer, said);
  if (isConversation) noteSaid('you', said);
  enter('thinking', 'Thinking…');
  if (canBeShort(said)) void doShortOrSend(said);
  else sendWords(said);
}
