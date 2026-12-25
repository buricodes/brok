import { useState } from 'react';
import { Details, DetailsButton } from './Details.tsx';

export function OldFailure({ title, text }: { title: string; text: string }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div className="flex max-w-560 min-w-0 flex-col ps-4">
      <div className="flex items-center gap-4 text-label text-text-quiet">
        <span>{title}</span>
        <DetailsButton isSmall isOpen={isOpen} onToggle={() => setIsOpen(!isOpen)} />
      </div>
      <Details isOpen={isOpen} text={text} />
    </div>
  );
}
