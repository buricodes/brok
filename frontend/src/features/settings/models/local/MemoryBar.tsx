import type { OpenModel } from '@shared/models.ts';
import { cn } from '@/lib/cn.ts';
import { APPS_GB, memoryUse } from './memory.ts';

const PART =
  'flex items-center overflow-hidden ps-9 text-label leading-20 font-strong whitespace-nowrap not-italic memory-motion';
const TONES = { good: 'bg-pink-soft', tight: 'bg-amber', bad: 'bg-problem' };

interface MemoryBarProps {
  model: OpenModel;
  models: OpenModel[];
  memory: number;
}

export function MemoryBar({ model, models, memory }: MemoryBarProps) {
  const { id, need } = model;
  const { tone } = memoryUse(model, memory);
  const apps = (APPS_GB / memory) * 100;
  return (
    <>
      <div
        role="img"
        aria-label={`Other apps about ${APPS_GB} GB, ${id} about ${need} GB, of ${memory} GB`}
        className="mt-14 flex h-28 gap-2 overflow-hidden rounded-mem bg-field"
      >
        <i className={cn(PART, 'bg-memory-apps')} style={{ width: `${apps.toFixed(1)}%` }}>
          {`Other apps, ${APPS_GB} GB`}
        </i>
        <i
          className={cn(PART, 'text-page', TONES[tone])}
          style={{ width: `${Math.min(100 - apps, (need / memory) * 100).toFixed(1)}%` }}
        >
          {`${id}, about ${need} GB`}
        </i>
      </div>
      <div className="mt-8 grid max-w-section text-action text-pretty leading-20 text-dim tabular-nums">
        {models.map(each => (
          <p
            key={each.id}
            aria-hidden={each.id !== id}
            className={cn('col-start-1 row-start-1 min-h-20', each.id !== id && 'invisible')}
          >
            {memoryUse(each, memory).note}
          </p>
        ))}
      </div>
    </>
  );
}
