import * as WebRead from '../../webRead/index.ts';
import * as Changes from '../changes/index.ts';
import { isFeed, readFeed } from './feed.ts';
import { blockedFault, goneFault, isBlocked, isGone, signInFault, wasSentToSignIn } from './refusals.ts';
import type { PageAsked, QuickReading } from '../types.ts';

const MOST_TEXT = 200_000;
const IS_DATA = /json|text\/plain/i;
const IS_FILE = /^(image|audio|video|application\/(pdf|zip|octet))/i;

function readHtml(asked: PageAsked, url: string, status: number, html: string): QuickReading {
  const doc = WebRead.parse(html);
  if (isBlocked(status, WebRead.textOf(WebRead.at(doc, '')))) throw blockedFault();
  const isAway = wasSentToSignIn(asked.url!, url);
  const node = WebRead.locate(doc, asked.part, asked.sig, asked.number);
  if (isAway || (!node && WebRead.asksPassword(doc))) throw signInFault();
  const text = node ? WebRead.textOf(node).slice(0, MOST_TEXT) : '';
  return { doc, text, lost: !node, url, title: WebRead.titleOf(doc) };
}

export async function readQuickly(asked: PageAsked): Promise<QuickReading> {
  const { url, status, type, text } = await WebRead.get(asked.url);
  if (isGone(status)) throw goneFault();
  if (status >= 500) throw new WebRead.Fault('fail', 'The page has a problem of its own right now.');
  if (IS_DATA.test(type))
    return { text: WebRead.tidy(text).slice(0, MOST_TEXT), items: Changes.itemsIn(text), url, title: '' };
  if (IS_FILE.test(type)) throw new WebRead.Fault('link', 'That link is a file, not a page.');
  if (isFeed(text)) return { ...readFeed(text), url };
  return readHtml(asked, url, status, text);
}
