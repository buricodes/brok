const OPEN = '\u0000';
const CLOSE = '\u0001';
const MARK = `${OPEN}(\\d+)${CLOSE}`;

export const ONLY_MARK = new RegExp(`^${MARK}$`);
const ANY_MARK = new RegExp(MARK, 'g');

export const withoutMarks = (text: string) => text.replaceAll(OPEN, '').replaceAll(CLOSE, '');

export class Kept<Value> {
  #values: Value[] = [];

  keep(value: Value) {
    return `${OPEN}${this.#values.push(value) - 1}${CLOSE}`;
  }

  at(place: string | undefined) {
    return this.#values[Number(place)];
  }

  putBack(text: string): (string | Value)[] {
    const parts: (string | Value)[] = [];
    let end = 0;
    for (const mark of text.matchAll(ANY_MARK)) {
      const value = this.at(mark[1]);
      if (mark.index > end) parts.push(text.slice(end, mark.index));
      if (value !== undefined) parts.push(value);
      end = mark.index + mark[0].length;
    }
    if (end < text.length) parts.push(text.slice(end));
    return parts;
  }
}
