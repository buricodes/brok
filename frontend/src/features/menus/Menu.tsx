import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/cn.ts';
import { MENU_ICONS, type MenuIconName } from './icons.tsx';

interface MenuRowProps extends Pick<ComponentProps<'button'>, 'hidden' | 'children' | 'onClick'> {
  icon?: MenuIconName;
  isChosen?: boolean;
  aside?: ReactNode;
}

export const MenuRow = ({ icon, isChosen, aside, children, hidden, onClick }: MenuRowProps) => (
  <button
    type="button"
    hidden={hidden}
    aria-current={isChosen}
    onClick={onClick}
    className={cn(
      'flex w-full items-center gap-10 rounded-button px-10 py-7 text-start text-control leading-22 transition-colors duration-100 hover:bg-fill',
      hidden && 'hidden!',
    )}
  >
    {icon && <MenuIcon name={icon} />}
    {children}
    {aside}
    {isChosen && (
      <span aria-hidden="true" className="ms-auto text-text-soft">
        ✓
      </span>
    )}
  </button>
);

export const MenuLine = () => <hr className="mx-4 my-5 border-0 border-t border-line" />;

export function MenuIcon({ name }: { name: MenuIconName }) {
  const { weight, shape } = MENU_ICONS[name];
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={weight}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="size-16 flex-none text-text-soft"
    >
      {shape}
    </svg>
  );
}
