import { cn } from '@/lib/cn.ts';
import { appLogo } from '@/lib/logos/apps.ts';

const NARROWEST = 0.6;
const WIDEST = 1.9;
const LETTER_SHARE = 0.55;

interface AppLogoProps {
  kind: string;
  name?: string | null;
  size: number;
  isPlain?: boolean;
  className?: string;
}

export function AppLogo({ kind, name, size, isPlain, className }: AppLogoProps) {
  const logo = appLogo(kind);
  if (!logo)
    return (
      <span
        data-logo
        style={{ width: size, height: size, fontSize: Math.round(size * LETTER_SHARE) }}
        className={cn(
          isPlain ? 'block truncate' : 'grid flex-none place-items-center font-mark text-text',
          className,
        )}
      >
        {([...(name || '?')][0] ?? '?').toUpperCase()}
      </span>
    );
  const [drawing, ratio] = logo;
  const stretch = Math.sqrt(Math.min(WIDEST, Math.max(NARROWEST, ratio)));
  return (
    <img
      data-logo={kind.split('~')[0]}
      src={`data:image/svg+xml;base64,${drawing}`}
      alt=""
      style={{ width: `${(size * stretch).toFixed(1)}px`, height: `${(size / stretch).toFixed(1)}px` }}
      className={cn('block flex-none rounded-none', className)}
    />
  );
}
