import { cn } from '@/lib/cn.ts';
import type { Entry } from './entries.ts';

const SECTIONS: Record<string, string> = { heads: 'Heads up', done: 'Done' };
const LOOKS = {
  plain: 'bg-fill text-text-soft',
  need: 'bg-tag-need text-link-blue',
  error: 'bg-tag-error text-red',
  important: 'bg-tag-important text-important',
  good: 'bg-tag-good text-green',
};

function Tag({ look = 'plain', children }: { look?: keyof typeof LOOKS; children: string }) {
  return (
    <span
      className={cn(
        'inline-block rounded-pill px-7 align-[1px] text-tick leading-18 font-medium',
        LOOKS[look],
      )}
    >
      {children}
    </span>
  );
}

function SectionTag({ section, title }: Entry) {
  if (section === 'needs') return <Tag look="need">{title}</Tag>;
  if (section === 'errors') return <Tag look="error">Error</Tag>;
  return <Tag>{SECTIONS[section] ?? 'Update'}</Tag>;
}

export function Tags({ entry }: { entry: Entry }) {
  const { level, recoveredAt, count = 1 } = entry;
  return (
    <div className="mb-16 flex flex-wrap gap-6">
      <SectionTag {...entry} />
      {level === 'attention' && <Tag look="important">Important</Tag>}
      {!!recoveredAt && <Tag look="good">Recovered</Tag>}
      {count > 1 && <Tag>{`Happened ${count} times`}</Tag>}
    </div>
  );
}
