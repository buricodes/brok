export class FirstObject {
  #depth = 0;
  #isInString = false;
  #isEscaped = false;
  text = '';
  isWhole = false;

  take(part: string): string {
    const before = this.text.length;
    for (const letter of part) {
      if (this.isWhole) break;
      if (this.#depth || letter === '{') this.#add(letter);
    }
    return this.text.slice(before);
  }

  #add(letter: string) {
    this.text += letter;
    if (this.#isEscaped) this.#isEscaped = false;
    else if (this.#isInString && letter === '\\') this.#isEscaped = true;
    else if (letter === '"') this.#isInString = !this.#isInString;
    else if (!this.#isInString) this.#count(letter);
  }

  #count(letter: string) {
    if (letter === '{' || letter === '[') this.#depth++;
    if (letter === '}' || letter === ']') this.#depth--;
    this.isWhole = this.#depth === 0;
  }
}
