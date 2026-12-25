import type { BotLook } from '@shared/usage.ts';
import { Face } from '@/components/Face.tsx';
import { cn } from '@/lib/cn.ts';

interface BotPackageProps {
  look: BotLook;
  purpose: string;
  isShut?: boolean;
}

export function BotPackage({ look, purpose, isShut }: BotPackageProps) {
  return (
    <div className="self-start text-center">
      <div className={cn('mx-auto mb-16 size-96 broad:size-168', isShut && 'motion-safe:animate-tuck')}>
        <Face bot={look} mainBot="" className="*:scale-114" />
      </div>
      <h2 className="m-0 text-title font-semibold tracking-title text-pretty wrap-anywhere">{look.name}</h2>
      <p className="m-0 mt-4 text-pretty wrap-anywhere text-text-soft">{purpose}</p>
    </div>
  );
}
