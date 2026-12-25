export interface TranslatedLine {
  id: string;
  side: 'you' | 'them' | 'note';
  en: string;
  text?: string;
}

export interface FoundLine {
  id: string;
  side: 'you' | 'them';
  text: string;
}

const TRIES = 3;
const LINES_KEPT = 12;
const LINES_SHOWN = 4;

export const translation = { isOn: false, language: '' };

export class Conversation {
  isFirstLook = true;
  pid = 0;
  #items: TranslatedLine[] = [];
  #seen = new Set<string>();
  #tries = new Map<string, number>();
  #hasWarned = false;

  get shown() {
    return this.#items.slice(-LINES_SHOWN);
  }

  isSeen(text: string) {
    return this.#seen.has(text);
  }

  skip(lines: FoundLine[]) {
    for (const { text } of lines) this.#seen.add(text);
  }

  warn(en: string) {
    if (this.#hasWarned) return false;
    this.#hasWarned = true;
    this.#items.push({ id: 'warn', side: 'note', en });
    return true;
  }

  keep(lines: FoundLine[], translated: Map<string, string>) {
    for (const line of lines) {
      const en = translated.get(line.id);
      if (en) {
        this.#seen.add(line.text);
        this.#items.push({ ...line, en });
      } else this.#countTry(line.text);
    }
    this.#items = this.#items.filter(item => item.side !== 'note').slice(-LINES_KEPT);
  }

  #countTry(text: string) {
    const tries = (this.#tries.get(text) || 0) + 1;
    this.#tries.set(text, tries);
    if (tries >= TRIES) this.#seen.add(text);
  }
}
