import { useState, type FormEvent } from 'react';
import { BrokFace } from '../parts/BrokFace.tsx';

interface NeverTrackedProps {
  names: string[];
  onChange: (names: string[]) => Promise<void>;
}

export function NeverTracked({ names, onChange }: NeverTrackedProps) {
  const [name, setName] = useState('');

  async function add(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) return;
    await onChange([...names, name.trim()]);
    setName('');
  }
  return (
    <div>
      <div className="text-day-words font-medium">Never tracked</div>
      <div className="text-day-label text-text-quiet">
        Time here shows as Private, with no name or title. Private browser windows are always left out.
      </div>
      <div className="mt-8 flex flex-wrap gap-6">
        {names.map(never => (
          <span
            key={never}
            className="inline-flex h-28 items-center gap-6 rounded-pill bg-quiet-fill px-10 text-day-note text-text-soft"
          >
            <i className="size-6 rounded-half bg-text-faint" />
            {never}
            <button
              type="button"
              aria-label={`Track ${never} again`}
              onClick={() => void onChange(names.filter(other => other !== never))}
              className="ms-6 cursor-pointer text-start opacity-60"
            >
              ×
            </button>
          </span>
        ))}
        <form className="inline-flex" onSubmit={event => void add(event)}>
          <input
            type="text"
            placeholder="Add an app or site"
            value={name}
            onChange={event => setName(event.target.value)}
            className="box-content min-w-140 rounded-pill border border-dashed border-dashes bg-transparent px-10 py-4 cursor-auto text-day-note text-text outline-none"
          />
        </form>
      </div>
      <div className="mt-12 flex items-start gap-12 text-day-why text-text-soft">
        <BrokFace size={18} />
        <span>
          <b className="font-semibold text-text">Everything stays on this Mac.</b> Brok keeps 90 days. To
          write your summary, Brok&apos;s model reads the day&apos;s totals and the names of your top apps and
          sites, never window titles.
        </span>
      </div>
    </div>
  );
}
