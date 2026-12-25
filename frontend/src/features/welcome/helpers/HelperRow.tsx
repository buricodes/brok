import type { SuggestedBot } from '@shared/helpers.ts';
import { AppLogo } from '@/components/AppLogo.tsx';
import { Face } from '@/components/Face.tsx';
import { Icon } from '@/components/Icon.tsx';
import { cn } from '@/lib/cn.ts';
import { appLogo } from '@/lib/logos/apps.ts';

const LABEL = 'block text-welcome-label leading-[inherit] text-dim';

function AppIcon({ icon }: { icon: string }) {
  if (icon === 'mail' || icon === 'calendar') return <Icon name={icon} className="size-16 flex-none" />;
  if (!appLogo(icon)) return null;
  return (
    <span className="flex-none *:size-16!">
      <AppLogo kind={icon} size={16} />
    </span>
  );
}

function About({ bot }: { bot: SuggestedBot }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,300px)] gap-18 ps-94 pe-70 pb-24 text-welcome-about text-nav max-roomy:grid-cols-[minmax(0,1fr)] max-roomy:ps-74 max-roomy:pe-0 max-roomy:pb-22">
      <p className="max-w-welcome-what text-pretty">{bot.what}</p>
      <div>
        <small className={LABEL}>Needs</small>
        {bot.apps.map(({ icon, name }) => (
          <span key={name} className="flex items-center gap-8 text-welcome-need">
            <AppIcon icon={icon} />
            {name}
          </span>
        ))}
        {!bot.apps.length && <span className="flex items-center gap-8 text-welcome-need">Nothing</span>}
        <small className={cn(LABEL, 'mt-8')}>{bot.made ? 'Made for you' : 'Ready made'}</small>
      </div>
    </div>
  );
}

function Flip({ name, isOn, onFlip }: { name: string; isOn: boolean; onFlip: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isOn}
      aria-label={`Add ${name}`}
      onClick={onFlip}
      className="grid h-44 w-52 place-items-center"
    >
      <i
        className={cn(
          'relative h-26 w-44 rounded-pill transition-colors duration-180',
          'after:absolute after:top-3 after:left-3 after:size-20 after:rounded-half after:bg-white after:transition-transform after:duration-280 after:ease-out',
          isOn ? 'bg-pink after:translate-x-18' : 'bg-switch-idle',
        )}
      />
    </button>
  );
}

interface HelperRowProps {
  bot: SuggestedBot;
  isOn: boolean;
  isOpen: boolean;
  onOpen: () => void;
  onFlip: () => void;
}

function Chevron({ isOpen }: { isOpen: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn(
        'size-14 flex-none text-close transition-[rotate] duration-260 ease-out',
        isOpen && 'rotate-180',
      )}
    >
      <path d="M5 9l7 7 7-7" />
    </svg>
  );
}

function WhoItIs({ bot, isOn, isOpen, onOpen }: Omit<HelperRowProps, 'onFlip'>) {
  const words = cn('transition-opacity duration-220', !isOn && 'opacity-60');
  return (
    <button
      type="button"
      aria-expanded={isOpen}
      onClick={onOpen}
      className="group/who grid min-h-112 grid-cols-[76px_minmax(0,1fr)_minmax(0,300px)] items-center gap-18 py-12 wrap-anywhere max-roomy:grid-cols-[56px_minmax(0,1fr)]"
    >
      <span
        className={cn(
          'block size-76 origin-bottom welcome-helper-motion group-hover/who:transform-[translateY(-5px)] max-roomy:size-56',
          !isOn && 'transform-[scale(0.86)] opacity-40',
        )}
      >
        <Face bot={bot} mainBot="" place="wk-" />
      </span>
      <span className={words}>
        <b className="flex items-center gap-8 text-welcome-helper font-semibold">
          {bot.name}
          <Chevron isOpen={isOpen} />
        </b>
        <span className="block text-nav">{bot.purpose}</span>
      </span>
      <span className={cn(words, 'text-welcome-know text-nav max-roomy:col-start-2')}>
        <small className={LABEL}>First job</small>
        {bot.first}
      </span>
    </button>
  );
}

export function HelperRow({ bot, isOn, isOpen, onOpen, onFlip }: HelperRowProps) {
  return (
    <div data-in="row" data-helper={bot.id} className="border-b border-road">
      <div className="grid grid-cols-[minmax(0,1fr)_52px] items-center gap-18">
        <WhoItIs bot={bot} isOn={isOn} isOpen={isOpen} onOpen={onOpen} />
        <Flip name={bot.name} isOn={isOn} onFlip={onFlip} />
      </div>
      <div
        className={cn(
          'grid transition-[grid-template-rows] duration-320 ease-travel',
          isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
        )}
      >
        <div inert={!isOpen} className="overflow-hidden">
          <About bot={bot} />
        </div>
      </div>
    </div>
  );
}
