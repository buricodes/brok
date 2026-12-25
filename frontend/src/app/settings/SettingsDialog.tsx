import { useEffect, useRef, type RefObject } from 'react';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { SettingsNav } from '@/features/settings/index.ts';
import { Icon } from '@/components/Icon.tsx';
import { callBrok } from '@/lib/api.ts';
import { useStore } from '@/lib/Store.ts';
import { openSettings } from '../actions/settings.ts';
import { Part } from '../Part.tsx';
import { dialogStore } from '../state/dialog.ts';
import { settingsStore } from '../state/settings.ts';
import { keepTabInside } from './keepTabInside.ts';
import { nameOfSettings } from './names.ts';
import { SETTINGS_PAGES } from './pages.tsx';
import { SETTING_NAMES, SETTINGS_PLACES } from './places.ts';

const weekSchema = z.looseObject({ weekly: z.looseObject({ percent: z.number().nullish() }).nullish() });

function useWeekUsed() {
  const { data } = useQuery({
    queryKey: ['usage-week'],
    queryFn: () => callBrok('usage-week', {}, weekSchema),
    staleTime: Infinity,
  });
  return data?.weekly?.percent ?? 0;
}

function keepFocusIn(dialog: HTMLElement | null) {
  if (!dialog?.contains(document.activeElement)) dialog?.focus({ preventScroll: true });
}

function useFocusInside(dialog: RefObject<HTMLElement | null>, visit: number) {
  useEffect(() => keepFocusIn(dialog.current), [dialog, visit]);
  useEffect(() => {
    const press = (event: KeyboardEvent) => dialog.current && keepTabInside(event, dialog.current);
    addEventListener('keydown', press, true);
    return () => removeEventListener('keydown', press, true);
  }, [dialog]);
}

export function SettingsDialog() {
  const { page: wanted, visit } = useStore(settingsStore);
  const page = Object.hasOwn(SETTINGS_PAGES, wanted) ? wanted : 'general';
  const dialog = useRef<HTMLDivElement>(null);
  const weekUsed = useWeekUsed();
  useFocusInside(dialog, visit);
  const frame = {
    ...{ visit, page, weekUsed, settings: SETTING_NAMES },
    places: SETTINGS_PLACES.map(place => ({ ...place, name: nameOfSettings(place.id) })),
  };
  const Page = SETTINGS_PAGES[page];
  return (
    <div
      ref={dialog}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
      className="settings-dialog"
    >
      <nav aria-label="Settings" className="settings-nav">
        <SettingsNav frame={frame} onGo={openSettings} onFocusLost={() => keepFocusIn(dialog.current)} />
      </nav>
      <div key={visit} data-settings-page="" className="settings-page">
        <div className="animate-settings-page">
          <Part name="This settings page">{Page && <Page />}</Part>
        </div>
      </div>
      <button
        type="button"
        onClick={dialogStore.close}
        aria-label="Close settings"
        className="absolute end-14 top-14 z-9 grid size-32 place-items-center rounded-button text-muted transition-[scale,background-color] duration-150 ease-out hover:bg-rule-faint active:scale-96"
      >
        <Icon name="close" className="size-14" />
      </button>
    </div>
  );
}
