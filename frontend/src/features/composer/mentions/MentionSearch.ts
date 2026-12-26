import type { MessageField } from '../field/MessageField.ts';
import { Suggestions } from '../suggesting/Suggestions.ts';
import { askedMention, findMentions, type AppMention, type Mention } from './mentions.ts';

interface MentionParts {
  field: () => MessageField;
  onToken: (mention: Mention) => void;
  onPicked: () => void;
}

export class MentionSearch extends Suggestions<Mention> {
  #parts: MentionParts;
  #everything: { current: Mention[] };
  #connect: (app: AppMention) => void = () => {};
  #waitsFor = '';

  constructor(parts: MentionParts) {
    const everything: { current: Mention[] } = { current: [] };
    super(parts.field, {
      sign: '@',
      asked: askedMention,
      find: asked => findMentions(everything.current, asked),
      isSure: () => true,
    });
    this.#parts = parts;
    this.#everything = everything;
  }

  know(everything: Mention[], connect: (app: AppMention) => void) {
    this.#everything.current = everything;
    this.#connect = connect;
    const { asked, at } = this.state;
    if (asked === null) return void (this.#waitsFor = '');
    const joined = everything.find(({ id }) => id === this.#waitsFor);
    if (joined?.type === 'app' && joined.isReady) return this.pick(joined);
    const found = findMentions(everything, asked);
    this.set({ ...this.state, found, at: Math.min(at, Math.max(0, found.length - 1)) });
  }

  pick(mention: Mention) {
    if (mention.type === 'app' && !mention.isReady) return this.#join(mention);
    this.#waitsFor = '';
    const isAtStart = !this.before().slice(0, this.before().lastIndexOf('@')).trim();
    this.write(isAtStart ? '' : `@${mention.name} `);
    if (isAtStart) this.#parts.onToken(mention);
    this.#parts.onPicked();
  }

  leave = () => {
    if (!this.#waitsFor || document.hasFocus()) this.close();
  };

  #join(app: AppMention) {
    if (app.isWaiting) return;
    this.#waitsFor = app.id;
    this.#connect(app);
  }
}
