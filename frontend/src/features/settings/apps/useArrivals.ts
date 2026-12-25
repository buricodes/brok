import { useEffect, useState } from 'react';
import type { App } from '@shared/apps.ts';

const CHEER_MS = 1500;

export function useArrivals(apps: App[], onArrived: (app: App) => void) {
  const [seen, setSeen] = useState(apps);
  const [arrived, setArrived] = useState<string[]>([]);

  if (apps !== seen) {
    const waited = new Set(seen.filter(app => app.wait).map(app => app.id));
    const fresh = apps.filter(app => waited.has(app.id) && app.state === 'in' && !app.wait);
    setSeen(apps);
    if (fresh.length) setArrived([...arrived, ...fresh.map(app => app.id)]);
    fresh.forEach(onArrived);
  }

  useEffect(() => {
    if (!arrived.length) return;
    const timer = setTimeout(() => setArrived([]), CHEER_MS);
    return () => clearTimeout(timer);
  }, [arrived]);

  return arrived;
}
