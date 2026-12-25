import { use, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { inkDrawing } from '@/lib/drawings/inkDrawing.ts';
import { keptDrawing, makeDrawing, type Drawn } from '@/lib/drawings/makeDrawing.ts';
import { ArrivalsContext } from '../Arrivals.ts';

const TRY_AGAIN_MS = 5000;

export function useDrawing(source: string, isWhole: boolean) {
  const [drawn, setDrawn] = useState<Drawn | undefined>(() => (isWhole ? keptDrawing(source) : undefined));
  const [tries, setTries] = useState(0);
  const arrivals = use(ArrivalsContext);
  const isInked = useRef(false);

  useLayoutEffect(() => {
    isInked.current = isWhole && !arrivals.isQuiet;
  }, [isWhole, arrivals]);

  useEffect(() => {
    if (!isWhole || drawn) return;
    let isGone = false;
    let timer: ReturnType<typeof setTimeout>;
    void makeDrawing(source).then(made => {
      if (isGone) return;
      if (made) setDrawn(made);
      else timer = setTimeout(() => setTries(tries + 1), TRY_AGAIN_MS);
    });
    return () => {
      isGone = true;
      clearTimeout(timer);
    };
  }, [source, isWhole, drawn, tries]);

  function inkOnce(picture: SVGSVGElement) {
    if (isInked.current) inkDrawing(picture);
    isInked.current = false;
  }
  return { drawn, inkOnce };
}
