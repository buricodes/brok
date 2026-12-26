import type { MessageField } from '../field/MessageField.ts';
import { Suggestions } from '../suggesting/Suggestions.ts';
import { askedEmoji, findEmojis, type FoundEmoji } from './emojis.ts';

const LETTERS_TO_PICK_WITH_ENTER = 2;

export class EmojiSearch extends Suggestions<FoundEmoji> {
  #onPicked: () => void;

  constructor(field: () => MessageField, onPicked: () => void) {
    super(field, {
      sign: ':',
      asked: askedEmoji,
      find: findEmojis,
      isSure: asked => asked.length >= LETTERS_TO_PICK_WITH_ENTER,
    });
    this.#onPicked = onPicked;
  }

  pick({ emoji }: FoundEmoji) {
    this.write(`${emoji} `);
    this.#onPicked();
  }
}
