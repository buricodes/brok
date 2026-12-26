import { useState } from 'react';

export function TalkPicture({ name }: { name: string }) {
  const [isMissing, setIsMissing] = useState(false);
  if (isMissing) return null;
  return (
    <img
      src={`/brok/app/link-picture?k=${encodeURIComponent(name)}`}
      alt=""
      onError={() => setIsMissing(true)}
      className="size-full object-cover"
    />
  );
}
