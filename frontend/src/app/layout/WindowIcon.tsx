const SHAPES = {
  plus: { weight: 2, line: 'M12 5v14M5 12h14' },
  wider: { weight: 1.8, line: 'M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7' },
  close: { weight: 2, line: 'M6 6l12 12M18 6 6 18' },
};

export function WindowIcon({ name }: { name: keyof typeof SHAPES }) {
  const { weight, line } = SHAPES[name];
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={weight}
      aria-hidden="true"
      className="size-18"
    >
      <path d={line} />
    </svg>
  );
}
