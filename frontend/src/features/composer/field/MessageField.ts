export class MessageField {
  #box: HTMLTextAreaElement;

  constructor(box: HTMLTextAreaElement) {
    this.#box = box;
  }

  get words() {
    return this.#box.value;
  }
  set words(words: string) {
    this.#box.value = words;
  }

  get selection(): [from: number, to: number] {
    const { value, selectionStart, selectionEnd } = this.#box;
    return document.activeElement === this.#box
      ? [selectionStart, selectionEnd]
      : [value.length, value.length];
  }

  focus() {
    this.#box.focus({ preventScroll: true });
  }

  focusAtEnd() {
    this.#box.focus();
    this.placeCaret(this.words.length);
  }

  checkSpelling(isOn: boolean) {
    this.#box.spellcheck = isOn;
  }

  scrollToEnd() {
    this.#box.scrollTop = this.#box.scrollHeight;
  }

  placeCaret(at: number) {
    this.#box.setSelectionRange(at, at);
  }

  insert(words: string) {
    this.#box.focus();
    this.#box.setRangeText(words, this.#box.selectionStart, this.#box.selectionEnd, 'end');
  }
}
