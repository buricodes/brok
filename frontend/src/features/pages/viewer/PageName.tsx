import { useEffect, useRef, type KeyboardEvent } from 'react';

interface PageNameProps {
  title: string;
  isNaming: boolean;
  onNamed: (title: string) => void;
}

export function PageName({ title, isNaming, onNamed }: PageNameProps) {
  if (isNaming) return <NameField title={title} onNamed={onNamed} />;
  return (
    <b title={title} className="block truncate font-semibold">
      {title}
    </b>
  );
}

function NameField({ title, onNamed }: Omit<PageNameProps, 'isNaming'>) {
  const field = useRef<HTMLInputElement>(null);
  const isLeft = useRef(false);
  useEffect(() => {
    field.current?.focus();
    field.current?.select();
  }, []);

  function finish(words: string) {
    if (isLeft.current) return;
    isLeft.current = true;
    onNamed(words.trim());
  }
  function press(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') event.currentTarget.blur();
    if (event.key !== 'Escape') return;
    event.preventDefault();
    finish('');
  }

  return (
    <input
      ref={field}
      aria-label="Name of the page"
      maxLength={80}
      defaultValue={title}
      onKeyDown={press}
      onBlur={event => finish(event.currentTarget.value)}
      className="-ms-7 h-26 w-full rounded-mem border-0 bg-fill px-7 py-0 font-semibold text-text"
    />
  );
}
