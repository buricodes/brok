interface FocusRingProps {
  size: number;
  stroke: number;
  share: number;
  label: string;
}

export function FocusRing({ size, stroke, share, label }: FocusRingProps) {
  const middle = size / 2;
  const circle = {
    cx: middle,
    cy: middle,
    r: (size - stroke) / 2,
    fill: 'none',
    strokeWidth: stroke,
  };
  const shown = Math.max(0, Math.min(100, share));
  return (
    <svg
      className="dk-ring"
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={label}
    >
      <circle className="track" {...circle} />
      {shown > 0 && (
        <circle
          className="arc"
          {...circle}
          pathLength={100}
          strokeDasharray={100}
          strokeDashoffset={100 - shown}
          transform={`rotate(-90 ${middle} ${middle})`}
        />
      )}
    </svg>
  );
}
