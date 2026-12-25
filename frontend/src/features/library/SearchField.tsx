import type { Ref } from 'react';
import { Icon } from '@/components/Icon.tsx';

interface SearchFieldProps {
  field: Ref<HTMLInputElement>;
  value: string;
  onChange: (value: string) => void;
}

export function SearchField({ field, value, onChange }: SearchFieldProps) {
  return (
    <label className="mt-20 flex h-46 items-center gap-12 rounded-search bg-raised px-18 text-dim transition-shadow duration-150 ease-[ease] focus-within:shadow-search">
      <Icon name="search" className="size-16 flex-none [stroke-linecap:round]" />
      <span className="unseen">Find a file by name, Bot or what is in it</span>
      <input
        ref={field}
        type="search"
        maxLength={200}
        placeholder="Find by name, Bot or what is in it"
        autoComplete="off"
        spellCheck={false}
        value={value}
        onChange={event => onChange(event.target.value)}
        className="h-44 min-w-0 flex-1 border-0 bg-transparent text-control text-text outline-none placeholder:text-axis [&::-webkit-search-cancel-button]:opacity-70 [&::-webkit-search-cancel-button]:invert"
      />
    </label>
  );
}
