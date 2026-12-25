import { useEffect, useEffectEvent, useRef, useState, type KeyboardEvent } from 'react';
import { FindSetting } from './FindSetting.tsx';
import { FoundSettings } from './FoundSettings.tsx';
import { PlaceList } from './PlaceList.tsx';
import type { SettingsFrame } from './frame.ts';

const MOST_FOUND = 9;

interface SettingsNavProps {
  frame: SettingsFrame;
  onGo: (place: string) => void;
  onFocusLost: () => void;
}

export function SettingsNav({ frame, onGo, onFocusLost }: SettingsNavProps) {
  const { visit, places, settings } = frame;
  const [typed, setTyped] = useState({ text: '', visit });
  const text = typed.visit === visit ? typed.text : '';
  const wanted = text.trim().toLowerCase();
  const found = settings.filter(({ words }) => words.toLowerCase().includes(wanted)).slice(0, MOST_FOUND);
  useFocusKept(visit, onFocusLost);

  const type = (next: string) => setTyped({ text: next, visit });
  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape' && text) {
      event.nativeEvent.stopPropagation();
      type('');
    }
    if (event.key === 'Enter' && wanted && found[0]) onGo(found[0].place);
  }

  return (
    <>
      <FindSetting text={text} onType={type} onKeyDown={onKeyDown} />
      <div>
        {wanted ? (
          <FoundSettings found={found} places={places} onGo={onGo} />
        ) : (
          <PlaceList frame={frame} onGo={onGo} />
        )}
      </div>
    </>
  );
}

function useFocusKept(visit: number, onFocusLost: () => void) {
  const shown = useRef(visit);
  const tell = useEffectEvent(onFocusLost);
  useEffect(() => {
    if (shown.current !== visit && document.activeElement === document.body) tell();
    shown.current = visit;
  }, [visit]);
}
