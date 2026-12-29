import type { RefObject } from 'react';
import type { PostCard, PostItem } from '@shared/postCard.ts';
import { callBrok } from '@/lib/api.ts';
import { openOutside } from '@/lib/openOutside.ts';
import { pickFiles } from '@/lib/pickFiles.ts';
import { doneSchema } from '@/lib/saving.ts';
import { uploadFile } from '@/lib/uploadFile.ts';
import type { ChatAround } from '../../chat.ts';
import { dropSave, saveSoon } from '../shared/lateSaves.ts';
import { listStateOf, postStateOf } from './postStates.ts';
import { plannedTime } from './postTimes.ts';
import { kindOf } from './postWords.ts';

const POSTABLE = '.mp4,.mov,.gif,.jpg,.jpeg,.png,.webp';
const NEW_POST_SHOWS_MS = 80;
const MINUTE = 60_000;
const TIME_PASSED = 'That time has passed. Choose another one.';

export interface PostPlace {
  rowId: string;
  card: PostCard;
  around: ChatAround;
  frame: RefObject<HTMLDivElement | null>;
}

export const saveNameOf = (rowId: string, { id }: PostItem) => rowId + id;

export class PostDesk {
  readonly kept;
  #saved: PostItem;
  #place: PostPlace;

  constructor(saved: PostItem, place: PostPlace) {
    this.#saved = saved;
    this.#place = place;
    this.kept = postStateOf(saved.id);
  }

  get #bot() {
    return this.#place.around.bot;
  }
  get #tools() {
    return this.#place.around.tools;
  }
  get #saveName() {
    return saveNameOf(this.#place.rowId, this.#saved);
  }
  get #typed() {
    const { rev, typed } = this.kept.state;
    return rev === (this.#saved.rev ?? 0) ? typed : {};
  }
  get item(): PostItem {
    const typed = this.#typed;
    const posts = this.#saved.posts.map(post => ({ ...post, text: typed[post.id] ?? post.text }));
    return { ...this.#saved, posts };
  }
  get #words() {
    return this.item.posts.map(({ text }) => text);
  }
  get #request() {
    const posts = this.item.posts.map(({ id, text }) => ({ id, text }));
    return { agentId: this.#bot.id, id: this.#place.rowId, item: this.#saved.id, posts };
  }
  #textBoxes = () => [...(this.#place.frame.current?.querySelectorAll('textarea') ?? [])];

  write(postId: string, text: string) {
    this.kept.change({ rev: this.#saved.rev ?? 0, typed: { ...this.#typed, [postId]: text } });
    const edit = this.#request;
    saveSoon(this.#saveName, () => callBrok('x-edit', edit, doneSchema));
  }

  async #ask(action: string, more: object = {}) {
    dropSave(this.#saveName);
    await callBrok(action, { ...this.#request, ...more }, doneSchema);
  }
  change = (action: string, post?: string, path = '') => this.#ask(action, { post, path });

  #openNext() {
    const { rowId, card } = this.#place;
    if (card.items.length < 2) return;
    const next = card.items.find(({ status, id }) => status === 'edit' && id !== this.#saved.id);
    listStateOf(rowId).show({ open: next?.id ?? '' });
  }

  async send() {
    const { isLater, time } = this.kept.state;
    const at = plannedTime(this.kept.state, this.#place.card);
    if (isLater && time && at < Date.now() - MINUTE) throw new Error(TIME_PASSED);
    await this.#ask('x-send', { at: at || undefined });
    this.kept.show({ isPastFault: false, isLater: false, playing: '' });
    if (at) this.#openNext();
  }

  async undo() {
    await this.change('x-undo');
    this.kept.show({ isPastFault: true });
  }

  async skip() {
    await this.change('x-skip');
    this.#openNext();
  }

  async shorten() {
    this.kept.show({ isShortening: true });
    try {
      await this.#ask('x-short');
    } finally {
      this.kept.show({ isShortening: false });
    }
  }

  async turnOn() {
    dropSave(this.#saveName);
    await callBrok('x-on', { agentId: this.#bot.id, on: true }, doneSchema);
    this.#tools.changePosting(this.#bot.id, { xOn: true });
  }

  async allowLong() {
    await this.change('x-long');
    this.#tools.changePosting(this.#bot.id, { xLong: true });
  }

  notNow() {
    this.kept.show({ isNotNow: true });
    this.#textBoxes()[0]?.focus();
  }

  async addPost() {
    await this.change('x-more');
    setTimeout(() => this.#textBoxes().at(-1)?.focus(), NEW_POST_SHOWS_MS);
  }

  async chooseClip(post: string, path: string) {
    await this.change('x-clip', post, path);
    this.kept.show({ playing: '' });
  }

  async dropClip(path: string) {
    await this.change('x-drop-clip', undefined, path);
    if (this.kept.state.playing === path) this.kept.show({ playing: '' });
  }

  async addFile(post: string) {
    const [file] = await pickFiles({ accept: POSTABLE });
    if (!file) return;
    const { path } = await uploadFile(this.#bot.id, file);
    await callBrok('x-file', { ...this.#request, post, path, name: file.name }, doneSchema);
  }

  async askForChange() {
    await this.#ask('x-ask');
    this.#tools.quote(`The ${kindOf(this.item)} for X`, this.#words.join(' '));
  }

  async copy() {
    await navigator.clipboard.writeText(this.#words.join('\n\n'));
    this.#tools.note('Copied');
  }

  checkOnX() {
    const { postName } = this.#bot;
    openOutside(postName ? `https://x.com/${postName}/with_replies` : 'https://x.com');
  }

  toggleLater() {
    const { isLater } = this.kept.state;
    this.kept.show({ isLater: !isLater, time: isLater ? '' : '20' });
  }
}
