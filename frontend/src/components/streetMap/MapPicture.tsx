import { useState, type CSSProperties } from 'react';

export function MapPicture({ address, style }: { address: string; style: CSSProperties }) {
  const [isMissing, setIsMissing] = useState(false);
  if (isMissing) return null;
  return (
    <img
      src={address}
      alt=""
      draggable={false}
      onError={() => setIsMissing(true)}
      className="absolute size-256 max-w-none select-none"
      style={style}
    />
  );
}
