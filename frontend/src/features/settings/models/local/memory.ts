import type { Download, OpenModel } from '@shared/models.ts';

export const APPS_GB = 7;
const TIGHT_FROM = 0.7;
const FITS_FROM = 0.42;
const BYTES_IN_GB = 1e9;

export type Fit = 'too-big' | 'tight' | 'fits' | 'roomy';

export function fitOf(need: number, memory: number): Fit {
  if (need > memory) return 'too-big';
  if (need > memory * TIGHT_FROM) return 'tight';
  return need > memory * FITS_FROM ? 'fits' : 'roomy';
}

export function memoryUse({ id, need }: OpenModel, memory: number) {
  const free = Math.round(memory - APPS_GB - need);
  if (need > memory)
    return { tone: 'bad', note: `${id} needs about ${need} GB, so it cannot run here.` } as const;
  if (free < 0)
    return {
      tone: 'tight',
      note: `${id} needs about ${need} GB while it works. Close heavy apps such as Chrome first, or it will be slow.`,
    } as const;
  return {
    tone: 'good',
    note: `${id} leaves about ${free} GB free while a Bot works. You can keep your apps open.`,
  } as const;
}

export function progressInWords({ done, total, speed }: Download) {
  if (!total) return 'Starting…';
  const sizes = `${(done / BYTES_IN_GB).toFixed(1)} of ${(total / BYTES_IN_GB).toFixed(1)} GB`;
  if (speed <= 0) return sizes;
  return `${sizes}, ${Math.max(1, Math.round((total - done) / speed / 60))} min left`;
}
