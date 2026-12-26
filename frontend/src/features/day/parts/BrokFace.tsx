export function BrokFace({ size }: { size: number }) {
  return (
    <span
      data-night=""
      className="inline-block flex-none"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 40 40" className="block size-full overflow-visible fill-page">
        <circle cx="20" cy="20.5" r="15.6" className="fill-brok" />
        <rect x="19.5" y="11.7" width="3.8" height="7.4" rx="1.9" transform="rotate(-35 21.4 15.4)" />
        <rect x="27.1" y="8.6" width="3.2" height="6.9" rx="1.6" transform="rotate(-35 28.7 12.05)" />
      </svg>
    </span>
  );
}
