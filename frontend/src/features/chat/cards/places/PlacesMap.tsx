import { useMemo, type CSSProperties } from 'react';
import type { Place, PlacesFound, Spot } from '@shared/handyCards.ts';
import { between, pointOf, zoomFor, type Point } from '@shared/mapMath.ts';
import { placedAt, StreetMap } from '@/components/streetMap/StreetMap.tsx';
import { cn } from '@/lib/cn.ts';
import { hasMoved } from '@/lib/hasMoved.ts';
import { OutsidePhoto } from '../shared/OutsidePhoto.tsx';

const SIZE = { width: 760, height: 276 };
const ROOM = { width: 420, height: 150 };

interface Pin {
  place: Place;
  number: number;
  at: Point;
  centre: Point;
}

function layOut({ list, from }: PlacesFound) {
  const known = list.flatMap((place, number) => (place.spot ? { place, number, spot: place.spot } : []));
  const spots: Spot[] = known.map(({ spot }) => spot);
  const zoom = zoomFor([...spots, ...(from ? [from.spot] : [])], ROOM);
  const you = from && pointOf(from.spot, zoom);
  const pins: Pin[] = known.map(({ place, number, spot }) => {
    const at = pointOf(spot, zoom);
    return { place, number, at, centre: you ? between(at, you) : at };
  });
  return { zoom, you, pins };
}

const wayOf = ({ walk }: Place, zoom: number, start: Point) =>
  walk?.path
    .map(spot => pointOf(spot, zoom))
    .map(({ x, y }, step) => `${step ? 'L' : 'M'}${(x - start.x).toFixed(1)} ${(y - start.y).toFixed(1)}`)
    .join('');

interface PlacesMapProps {
  places: PlacesFound;
  chosen: number;
  onChoose: (number: number) => void;
}

export function PlacesMap({ places, chosen, onChoose }: PlacesMapProps) {
  const { zoom, you, pins } = useMemo(() => layOut(places), [places]);
  const first = pins[0];
  if (!first) return null;
  const start = first.centre;
  const { centre } = pins.find(({ number }) => number === chosen) ?? first;
  return (
    <StreetMap
      {...{ zoom, centre }}
      centres={pins.map(pin => pin.centre)}
      size={SIZE}
      className="h-276 group-data-new/found:animate-lift-quick"
    >
      <svg aria-hidden="true" className="absolute size-1 overflow-visible">
        {pins.map(({ place, number }) => (
          <path
            key={number}
            d={wayOf(place, zoom, start)}
            className={cn('map-way', number !== chosen && 'opacity-0')}
          />
        ))}
      </svg>
      {you && (
        <span
          title={places.from?.name}
          style={placedAt(you, start)}
          className="absolute size-16 -translate-1/2 rounded-half bg-white shadow-map-you"
        />
      )}
      {pins.map(({ place, number, at }, order) => (
        <button
          key={number}
          type="button"
          aria-label={place.name}
          aria-pressed={number === chosen}
          onPointerMove={event => hasMoved(event) && onChoose(number)}
          onClick={() => onChoose(number)}
          style={{ ...placedAt(at, start), '--place': order } as CSSProperties}
          className={cn(
            'map-pin-motion absolute -m-23 size-46 rounded-half group-data-new/found:animate-map-pin',
            number === chosen && 'z-1 scale-142',
          )}
        >
          <OutsidePhoto
            address={place.picture}
            name={place.name}
            className={cn('size-46 rounded-half', number === chosen ? 'shadow-map-chosen' : 'shadow-map-pin')}
          />
        </button>
      ))}
    </StreetMap>
  );
}
