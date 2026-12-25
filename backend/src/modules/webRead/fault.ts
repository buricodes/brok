export class Fault extends Error {
  declare kind: string;
  constructor(kind: string, text: string) {
    super(text);
    this.kind = kind;
  }
}
