import type { Place, SettingName } from './frame.ts';

interface FoundSettingsProps {
  found: SettingName[];
  places: Place[];
  onGo: (place: string) => void;
}

export function FoundSettings({ found, places, onGo }: FoundSettingsProps) {
  if (!found.length)
    return (
      <div>
        <p className="px-10 py-8 text-pretty text-dim">No setting has that name. Try a shorter word.</p>
      </div>
    );
  return (
    <div>
      {found.map(({ words, place }) => (
        <button
          key={words}
          type="button"
          onClick={() => onGo(place)}
          className="relative mb-2 flex h-46 w-full items-center gap-10 rounded-button px-10 text-nav transition-[color] duration-120 ease-[ease] hover:text-brightest"
        >
          <span className="block min-w-0">
            <span className="block truncate">{words}</span>
            <small className="block text-label text-dim">{places.find(({ id }) => id === place)?.name}</small>
          </span>
        </button>
      ))}
    </div>
  );
}
