const CIRCLE = { cx: 28, cy: 28, r: 25, fill: 'none', strokeWidth: 6 };

export function Ring({ percent, label }: { percent: number; label: string }) {
  const filled = Math.max(0, Math.min(100, percent));
  return (
    <svg
      width="56"
      height="56"
      viewBox="0 0 56 56"
      role="img"
      aria-label={label}
      className="block flex-none overflow-visible"
    >
      <circle {...CIRCLE} className="stroke-track-dark" />
      {filled > 0 && (
        <circle
          {...CIRCLE}
          pathLength="100"
          strokeDasharray="100"
          strokeDashoffset={100 - filled}
          transform="rotate(-90 28 28)"
          strokeLinecap="round"
          className="animate-arc stroke-pink-mid transition-[stroke-dashoffset] duration-900 ease-out motion-reduce:animate-none"
        />
      )}
    </svg>
  );
}
