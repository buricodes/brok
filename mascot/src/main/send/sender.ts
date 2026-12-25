import { screen } from 'electron';
import type { Point } from 'electron';
import { focusedTitle } from '../dictation/index.ts';
import { isChromium } from '../focus/index.ts';
import { OFF_LIMITS } from '../hands/index.ts';
import { messageOf, writeLog } from '../lib/log.ts';
import { askMac, askMacLater } from '../native/index.ts';
import type { UnderPointer } from '../native/types.ts';
import { holdNotch, notchDisplay, tellNotchLater } from '../notch/index.ts';
import { isOn } from '../prefs/index.ts';
import { showInWindow } from '../window/index.ts';
import { askForOffer, inPlainWords, noteOpened, sendToBot } from './ask.ts';
import { createDragWatch } from './drag.ts';
import { dropSchema, itemFromDrop } from './dropped.ts';
import type { Dropped } from './dropped.ts';
import { itemFromMenu } from './fromMenu.ts';
import { takePart } from './pictures.ts';
import type { CardWindow, FrontApp, MenuJob, NotchView, Offer, SentItem } from './types.ts';
import { createUnder } from './under.ts';

const SENT_MS = 2600;
const SLOW_MS = 260;

interface Place {
  at?: Point;
  inNotch?: boolean;
  botId?: string;
}

interface DragOrigin {
  app?: string;
  title: string;
  found: Promise<UnderPointer>;
}

export class Sender {
  readonly under = createUnder({ kitLater: askMacLater, takePicture: takePart, isBrowser: isChromium });
  readonly #window: CardWindow;
  readonly #drags = createDragWatch({
    kit: askMac,
    screen,
    display: notchDisplay,
    enabled: () => isOn('dropOnNotch'),
    blocked: () => !!(this.#isInNotch && this.#offer) || OFF_LIMITS.has(askMac('front').bundleId),
    started: at => this.#noteOrigin(at, askMac('front')),
    near: () => {
      holdNotch(true);
      this.#tellNotch({ mode: 'drop' });
    },
    away: () => {
      holdNotch(false);
      this.#tellNotch({ mode: 'dropEnd' });
    },
  });
  #offer: Offer | null = null;
  #origin: DragOrigin | null = null;
  #isInNotch = false;
  #turn = 0;
  #sentTimer: NodeJS.Timeout | undefined;

  constructor(window: CardWindow) {
    this.#window = window;
  }

  async fromMenu(job: MenuJob) {
    try {
      await this.#show(await itemFromMenu(this.under, job), { at: job.at });
    } catch (error) {
      this.#window.pill({ state: 'bad', text: messageOf(error) });
    }
  }

  async dropped(given: unknown) {
    const { botId, ...drop } = dropSchema.parse(given || {});
    const origin = this.#origin;
    const item = this.#readDrop(drop);
    holdNotch(false);
    this.#tellNotch(
      item ? { mode: 'card', height: 0 } : { mode: 'failed', text: 'That cannot be sent to a Bot.' },
    );
    this.#drags.dropped();
    if (!item) return;
    const { page } = (await origin?.found) ?? {};
    const place = {
      app: origin?.app ?? '',
      title: page?.title || origin?.title || '',
      pageUrl: page?.url || '',
    };
    await this.#show({ ...place, ...item }, { inNotch: true, botId });
  }

  async send(botId: string, words: unknown) {
    const offer = this.#offer;
    const inNotch = this.#isInNotch;
    if (!offer) return;
    const bot = offer.bots.find(each => each.id === botId);
    try {
      const { messageId, busy } = await sendToBot({ id: offer.id, botId, words });
      this.#offer = null;
      this.#window.sent({ bot, messageId, busy, inNotch });
      if (!inNotch) return;
      this.#tellNotch({ mode: 'sent', bot, busy });
      this.#sentTimer = setTimeout(() => this.#tellNotch(null), SENT_MS);
    } catch (error) {
      writeLog(`send: ${messageOf(error)}`);
      this.#window.cardFault(inPlainWords(messageOf(error)));
    }
  }

  close() {
    this.#turn++;
    this.#offer = null;
    this.#window.hide();
    if (this.#isInNotch) this.#tellNotch(null);
    this.#isInNotch = false;
  }

  resize(height: unknown) {
    if (this.#isInNotch && this.#offer) this.#tellNotch({ mode: 'card', height });
  }

  openChat(botId: unknown, messageId: unknown) {
    this.#window.hide();
    noteOpened(messageId).catch(() => {});
    showInWindow({ bot: botId });
  }

  #noteOrigin(at: Point, app: FrontApp) {
    this.#origin = { app: app.name, title: focusedTitle(), found: this.under.find(at, app) };
  }

  #readDrop(drop: Dropped) {
    try {
      return itemFromDrop(drop);
    } catch (error) {
      writeLog(`drop: ${messageOf(error)}`);
      return null;
    }
  }

  #tellNotch(view: NotchView | null) {
    clearTimeout(this.#sentTimer);
    tellNotchLater('send-view', view);
  }

  async #show(item: SentItem, { at, inNotch = false, botId = '' }: Place) {
    const turn = ++this.#turn;
    const busy = setTimeout(() => {
      if (turn === this.#turn && !inNotch) this.#window.pill({ state: 'busy', text: 'Getting it' });
    }, SLOW_MS);
    try {
      const offer = await askForOffer(item);
      if (turn !== this.#turn) return;
      this.#offer = botId ? { ...offer, pick: botId } : offer;
      this.#isInNotch = inNotch;
      this.#window.card({ offer: this.#offer, inNotch }, at);
    } catch (error) {
      writeLog(`send: ${messageOf(error)}`);
      if (turn === this.#turn) this.#sayFailed(inPlainWords(messageOf(error)), inNotch);
    } finally {
      clearTimeout(busy);
    }
  }

  #sayFailed(text: string, inNotch: boolean) {
    if (inNotch) this.#tellNotch({ mode: 'failed', text });
    else this.#window.pill({ state: 'bad', text });
  }
}
