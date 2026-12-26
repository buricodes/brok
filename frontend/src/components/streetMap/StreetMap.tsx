import { useMemo, type CSSProperties, type ReactNode } from 'react';
import { piecesFor, type Point, type Size } from '@shared/mapMath.ts';
import { cn } from '@/lib/cn.ts';
import { MapPicture } from './MapPicture.tsx';

interface StreetMapProps {
  zoom: number;
  centre: Point;
  centres: Point[];
  size: Size;
  className: string;
  children: ReactNode;
}

function addressOf(name: string) {
  const [zoom, across, down] = name.split('/');
  return `/brok/app/map-piece?z=${zoom}&x=${across}&y=${down}`;
}

export const placedAt = ({ x, y }: Point, start: Point): CSSProperties => ({
  left: x - start.x,
  top: y - start.y,
});

export function StreetMap({ zoom, centre, centres, size, className, children }: StreetMapProps) {
  const start = centres[0] ?? centre;
  const { width, height } = size;
  const places = centres.map(({ x, y }) => `${x} ${y}`).join();
  const pieces = useMemo(() => {
    const points = places.split(',').map(each => {
      const [x = 0, y = 0] = each.split(' ').map(Number);
      return { x, y };
    });
    return piecesFor(points, zoom, { width, height });
  }, [places, zoom, width, height]);
  return (
    <div className={cn('relative overflow-hidden rounded-bubble bg-map', className)}>
      <div
        className="map-ground-motion absolute inset-s-1/2 top-1/2 size-0"
        style={{ transform: `translate(${start.x - centre.x}px, ${start.y - centre.y}px)` }}
      >
        <div aria-hidden="true" className="map-night absolute size-0">
          {pieces.map(({ key, name, ...point }) => (
            <MapPicture key={key} address={addressOf(name)} style={placedAt(point, start)} />
          ))}
        </div>
        {children}
      </div>
      <a
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noreferrer"
        className="absolute inset-e-10 bottom-7 text-tiny text-caption no-underline text-shadow-map hover:text-brightest"
      >
        © OpenStreetMap
      </a>
    </div>
  );
}
