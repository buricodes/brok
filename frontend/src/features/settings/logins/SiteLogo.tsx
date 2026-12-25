import { useQuery } from '@tanstack/react-query';
import { AppLogo } from '@/components/AppLogo.tsx';
import { appLogo } from '@/lib/logos/apps.ts';
import { SITE_DRAWINGS } from './siteDrawings.ts';

const SIZE = 26;

const iconAddress = (name: string) => `/brok/day/icon?k=${encodeURIComponent(name)}`;

function loadIcon(name: string) {
  return new Promise<boolean>(resolve => {
    const icon = new Image();
    icon.onload = () => resolve(true);
    icon.onerror = () => resolve(false);
    icon.src = iconAddress(name);
  });
}

export function SiteLogo({ name }: { name: string }) {
  const id = name.toLowerCase().replace(/[^a-z0-9]/g, '');
  const drawing = SITE_DRAWINGS[id];
  if (drawing)
    return (
      <svg width={SIZE} height={SIZE} viewBox="0 0 24 24" fill={drawing.color} aria-hidden="true">
        <path d={drawing.shape} />
      </svg>
    );
  if (!appLogo(id)) return <VisitedSiteLogo name={name} />;
  return <AppLogo isPlain kind={id} name={name} size={SIZE} />;
}

function VisitedSiteLogo({ name }: { name: string }) {
  const { data: isFound } = useQuery({
    queryKey: ['site-icon', name],
    queryFn: () => loadIcon(name),
    staleTime: Infinity,
    gcTime: Infinity,
  });
  if (isFound)
    return <img src={iconAddress(name)} alt="" width={SIZE} height={SIZE} className="rounded-small" />;
  return (
    <svg
      width="23"
      height="23"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c3 3 3.500 6 3.500 9s-.5 6-3.500 9c-3-3-3.500-6-3.500-9S9 6 12 3z" />
    </svg>
  );
}
