export class Signal<News> {
  #listeners = new Set<(news: News) => void>();

  listen = (listener: (news: News) => void) => {
    this.#listeners.add(listener);
    return () => void this.#listeners.delete(listener);
  };
  tell = (news: News) => this.#listeners.forEach(listener => listener(news));
}
