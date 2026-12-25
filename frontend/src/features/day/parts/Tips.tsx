import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { cn } from '@/lib/cn.ts';

interface Tip {
  content: ReactNode;
  x: number;
  y: number;
}
type ShowTip = (tip: Tip | null) => void;

const TipContext = createContext<ShowTip>(() => undefined);
const EDGE = 8;

export function useTip() {
  const show = useContext(TipContext);
  return useCallback(
    (content: ReactNode) => ({
      onMouseMove: (event: MouseEvent) => {
        event.stopPropagation();
        show({ content, x: event.clientX, y: event.clientY });
      },
    }),
    [show],
  );
}

export function TipArea({ className, children }: { className: string; children: ReactNode }) {
  const [tip, setTip] = useState<Tip | null>(null);
  const [isShown, setIsShown] = useState(false);
  const show = useCallback((next: Tip | null) => {
    if (next) setTip(next);
    setIsShown(!!next);
  }, []);
  const area = useMemo(() => children, [children]);
  return (
    <TipContext value={show}>
      <div data-report className={className} onMouseMove={() => show(null)} onMouseLeave={() => show(null)}>
        {area}
      </div>
      <TipBox tip={tip} isShown={isShown} />
    </TipContext>
  );
}

function TipBox({ tip, isShown }: { tip: Tip | null; isShown: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = box.current;
    if (!element || !tip) return;
    const { offsetWidth: width, offsetHeight: height } = element;
    const right = tip.x + 14;
    const below = tip.y + 16;
    element.style.left = `${right + width > window.innerWidth - EDGE ? tip.x - width - 14 : right}px`;
    element.style.top = `${below + height > window.innerHeight - EDGE ? tip.y - height - 12 : below}px`;
  }, [tip]);
  return (
    <div
      ref={box}
      role="tooltip"
      className={cn(
        'tip-motion pointer-events-none fixed z-50 max-w-300 min-w-180 rounded-row bg-day-tip px-11 py-9 text-day-tip-size text-chip-text-lit shadow-day-tip',
        !isShown && 'translate-y-2 opacity-0',
      )}
    >
      {tip?.content}
    </div>
  );
}

export const TipTitle = ({ children }: { children: ReactNode }) => (
  <div className="flex items-center gap-6 font-semibold">{children}</div>
);
export const TipWords = ({ children }: { children: ReactNode }) => (
  <div className="mt-2 line-clamp-2 wrap-anywhere text-chip-text">{children}</div>
);
export const TipTimes = ({ children }: { children: ReactNode }) => (
  <div className="mt-4 text-tip-times tabular-nums">{children}</div>
);
