export const oneLine = (text: unknown, max = Infinity) =>
  String(text ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)
    .trim();

export class FilmStopped extends Error {
  declare shown: string;
  constructor(shown: string, forBot = shown) {
    super(forBot);
    this.shown = shown;
  }
}

export const sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));
