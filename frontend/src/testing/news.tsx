import { act } from '@testing-library/react';
import type { ReactNode } from 'react';
import { Store, useStore } from '@/lib/Store.ts';

class NewsStore<News> extends Store<News | null> {
  constructor() {
    super(null);
  }
  put(news: News) {
    this.set(news);
  }
}

export function standInNews<News>() {
  const store = new NewsStore<News>();
  function Follow({ children }: { children: (news: News) => ReactNode }) {
    const news = useStore(store);
    return news && children(news);
  }
  const put = (news: News) => {
    act(() => store.put(news));
  };
  return { Follow, put };
}
