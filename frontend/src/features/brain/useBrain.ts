import { useEffect, useEffectEvent, useRef, useState, type RefObject } from 'react';
import { brainNewsSchema, brainSchema, type BrainNews, type BrainNode } from '@shared/brain.ts';
import { getFromBrok } from '@/lib/api.ts';
import { Sky } from './sky/Sky.ts';

const NEWS_EVERY = 1500;
const RELOAD_EVERY = 120_000;

const loadMap = () => getFromBrok('/brok/brain', brainSchema);
const loadNews = (since = 0) => getFromBrok(`/brok/brain/live?since=${since}`, brainNewsSchema);

export function useBrain(canvas: RefObject<HTMLCanvasElement | null>, onNews: () => void) {
  const [botBoxes] = useState(() => new Map<string, HTMLElement>());
  const [nodes, setNodes] = useState<BrainNode[]>([]);
  const [running, setRunning] = useState<string[]>([]);
  const sky = useRef<Sky | null>(null);
  const tellPage = useEffectEvent(onNews);

  useEffect(() => {
    if (!canvas.current) return;
    const drawn = new Sky(canvas.current, botBoxes);
    sky.current = drawn;
    let isOver = false;
    let timer = 0;
    let version = '';
    const resize = () => drawn.resize();
    const watcher = new ResizeObserver(resize);
    watcher.observe(canvas.current);
    resize();

    async function load() {
      const map = await loadMap();
      if (isOver) return;
      drawn.take(map);
      setNodes(map.nodes);
    }
    function tell(news: BrainNews) {
      setRunning(news.running);
      if (version && news.ver !== version) load().catch(() => {});
      version = news.ver;
      drawn.tell(news);
      tellPage();
    }
    async function askForNews(since: number) {
      const news = await loadNews(since).catch(() => null);
      if (isOver) return;
      if (news) tell(news);
      timer = window.setTimeout(() => void askForNews(news?.now ?? since), NEWS_EVERY);
    }
    async function begin() {
      await load();
      if (isOver) return;
      drawn.start();
      const first = await loadNews().catch(() => null);
      if (!isOver) await askForNews(first?.now ?? 0);
    }
    begin().catch(() => {});
    const reload = setInterval(() => load().catch(() => {}), RELOAD_EVERY);
    return () => {
      isOver = true;
      drawn.stop();
      watcher.disconnect();
      clearTimeout(timer);
      clearInterval(reload);
    };
  }, [canvas, botBoxes]);

  return { sky, nodes, running, botBoxes };
}
