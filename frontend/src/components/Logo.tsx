import { makerLogo } from '@/lib/logos/makers.ts';

export function Logo({ name }: { name?: string }) {
  const picture = name && makerLogo(name);
  return (
    <div className="grid size-34 flex-none place-items-center rounded-field bg-logo text-control font-mark text-brightest shadow-logo">
      {picture ? (
        <img src={picture} width="18" height="18" alt="" className="block flex-none" />
      ) : (
        <span>{name?.[0] ?? '?'}</span>
      )}
    </div>
  );
}
