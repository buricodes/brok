import { useLayoutEffect, useRef } from 'react';
import { arriveName } from './motion.ts';

export function CardHead({ name, onClose }: { name: string; onClose: () => void }) {
  const title = useRef<HTMLElement>(null);
  const shown = useRef(name);
  useLayoutEffect(() => {
    if (shown.current !== name && title.current) arriveName(title.current);
    shown.current = name;
  }, [name]);
  return (
    <div className="shead">
      <h1>
        <span>Send to</span>
        <b ref={title}>{name}</b>
      </h1>
      <button type="button" className="x" aria-label="Close" onClick={onClose}>
        <svg
          width="12"
          height="12"
          viewBox="0 0 12 12"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M2.5 2.5l7 7M9.5 2.5l-7 7" />
        </svg>
      </button>
    </div>
  );
}
