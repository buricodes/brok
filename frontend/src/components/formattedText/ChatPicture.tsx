import { useState } from 'react';
import { throughBrok } from '@/lib/outsidePicture.ts';
import { safeAddress } from '@/lib/safeAddress.ts';
import { useWindowActions } from '@/lib/windowActions.ts';

interface ChatPictureProps {
  address: string;
  name: string;
}

export function ChatPicture({ address, name }: ChatPictureProps) {
  const { lookCloser } = useWindowActions();
  const [isMissing, setIsMissing] = useState(false);
  const link = safeAddress(address);
  if (isMissing && link)
    return (
      <a href={link} target="_blank" rel="noreferrer">
        {name || address}
      </a>
    );
  const picture = throughBrok(address) || undefined;
  return (
    <img
      src={picture}
      alt={name}
      data-look={picture}
      onClick={() => picture && lookCloser(picture, 'image', name)}
      className="block h-auto max-h-420 w-auto max-w-picture cursor-zoom-in rounded-bubble"
      onError={() => setIsMissing(true)}
    />
  );
}
