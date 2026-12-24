export const oneLine = (text, max = Infinity) =>
  String(text ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)
    .trim();

export class FilmStopped extends Error {
  constructor(shown, forBot = shown) {
    super(forBot);
    this.shown = shown;
  }
}

export const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
