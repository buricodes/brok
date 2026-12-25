import type { ModelPlace, Models } from '@shared/models.ts';
import { useWeek } from '../../useUsageData.ts';

const ROW_HEIGHT = 48;

interface PickerPlacesProps {
  models: Models;
  value: ModelPlace;
  onChange: (place: ModelPlace) => void;
}

export function PickerPlaces({ models, value, onChange }: PickerPlacesProps) {
  const { data: week } = useWeek();
  const places: { value: ModelPlace; name: string; note: string }[] = [
    {
      value: 'plan',
      name: 'Claude plan',
      note: week?.weekly ? `${100 - week.weekly.percent}% left this week` : 'Included in your plan',
    },
    { value: 'key', name: 'API keys', note: 'Pay for what you use' },
    { value: 'local', name: 'This computer', note: 'Free and private' },
  ];
  if (models.server.url) places.push({ value: 'server', name: 'Your server', note: 'Its own models' });
  const chosen = Math.max(
    0,
    places.findIndex(place => place.value === value),
  );
  return (
    <div data-list="" className="relative border-e border-rule p-8">
      <div
        className="absolute inset-x-8 top-8 h-48 rounded-button bg-glide transition-transform duration-250 ease-glide"
        style={{ transform: `translateY(${chosen * ROW_HEIGHT}px)` }}
      />
      {places.map(place => (
        <button
          key={place.value}
          type="button"
          aria-pressed={place.value === value}
          onClick={() => onChange(place.value)}
          className="relative block h-48 w-full rounded-button px-10 py-5"
        >
          {place.name}
          <small className="block text-tiny text-dim">{place.note}</small>
        </button>
      ))}
    </div>
  );
}
