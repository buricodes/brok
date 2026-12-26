import type { MessageField } from '../field/MessageField.ts';
import { Suggestions } from '../suggesting/Suggestions.ts';
import { askedMention, findMentions, isMentioning, type AppMention, type Mention } from './mentions.ts';

const NOTHING = { id: '', before: '' };

interface MentionParts {
  field: () => MessageField;
  onToken: (mention: Mention) => void;
  onPicked: () => void;
}

export class MentionSearch extends Suggestions<Mention> {
  #parts: MentionParts;
  #everything: { current: Mention[] };
  #connect: (app: AppMention) => void = () => {};
  #waitsFor = NOTHING;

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
    if (this.#waitsFor.before !== this.before()) this.#waitsFor = NOTHING;
    if (asked === null) return;
    const joined = everything.find(({ id }) => id === this.#waitsFor.id);
    if (joined?.type === 'app' && joined.isReady) return this.pick(joined);
    const found = findMentions(everything, asked);
    this.set({ ...this.state, found, at: Math.min(at, Math.max(0, found.length - 1)) });
  }

  pick(mention: Mention) {
    if (mention.type === 'app' && !mention.isReady) return this.#join(mention);
    this.#waitsFor = NOTHING;
    const isAtStart = !this.before().slice(0, this.before().lastIndexOf('@')).trim();
    this.write(isAtStart ? '' : `@${mention.name} `);
    if (isAtStart) this.#parts.onToken(mention);
    this.#parts.onPicked();
  }

  override press(event: { key: string }) {
    const isEmpty = isMentioning(this.state) && !this.state.found.length;
    if (!isEmpty || event.key !== 'Escape') return super.press(event);
    this.dismiss();
    return true;
  }

  leave = () => {
    if (!this.#waitsFor.id || document.hasFocus()) this.close();
  };

  #join(app: AppMention) {
    if (app.isWaiting) return;
    this.#waitsFor = { id: app.id, before: this.before() };
    this.#connect(app);
  }
}
