import { mac } from './bridge.ts';
import { takeCard } from './card/cardActions.ts';
import { cutInThen } from './conversation/conversation.ts';
import { readAloud } from './conversation/readAloud.ts';
import { sendTyped } from './conversation/sendTyped.ts';
import { startTalk } from './conversation/startTalk.ts';
import { endDictation, startCommand, startDictation } from './dictation/dictation.ts';
import { hasNothingToSay } from './macWork/instruct.ts';
import { stopMac } from './macWork/stopMac.ts';
import { takeSendNews } from './send/dropping.ts';
import { notch } from './state/NotchStore.ts';
import { takeTranslation } from './translate/translating.ts';
import { isCue, playCue, setSounds } from './voice/cues.ts';

const TOUR_MS = 12_000;

function talkOrStop() {
  const { news, isConversation, phase } = notch.state;
  const isMacWorking = news.mac && !news.mac.stopped;
  const isIdle = !isConversation && phase !== 'listening';
  if (isMacWorking && (isIdle || hasNothingToSay())) stopMac();
  else startTalk();
}

let tourTimer: ReturnType<typeof setTimeout> | undefined;
function showTour(isOn: boolean) {
  clearTimeout(tourTimer);
  document.body.dataset.tour = isOn ? '1' : '0';
  notch.change({ tourUntil: isOn ? Date.now() + TOUR_MS : 0 });
  if (isOn) tourTimer = setTimeout(() => showTour(false), TOUR_MS);
}

export function listenToTheApp() {
  const app = mac();
  app.onTopOffset(offset => document.documentElement.style.setProperty('--top-offset', `${offset}px`));
  app.onTalk(talkOrStop);
  app.onTyped(sendTyped);
  app.onReadOut(readAloud);
  app.onDictateStart(start => void cutInThen(() => startDictation(start)));
  app.onCommandStart(() => void cutInThen(startCommand));
  app.onDictateStop(endDictation);
  app.onTranslate(takeTranslation);
  app.onCard(takeCard);
  app.onSendView(takeSendNews);
  app.onSounds(setSounds);
  app.onCue(name => isCue(name) && playCue(name));
  app.onPickHint(isPicking => notch.change({ isPicking: !!isPicking }));
  app.onTour(showTour);
}
