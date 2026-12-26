import { useState } from 'react';
import type { PlacesFound } from '@shared/handyCards.ts';
import { ScreenReaderStatus } from '@/components/ScreenReaderStatus.tsx';
import type { ChatTools } from '../../chat.ts';
import type { CardProps } from '../Card.tsx';
import { FoundFrame } from '../shared/FoundFrame.tsx';
import { useIsNew } from '../shared/useIsNew.ts';
import { ChosenPlace } from './ChosenPlace.tsx';
import { PlacesMap } from './PlacesMap.tsx';

const SEEN_AFTER_MS = 2500;

export function PlacesCard({ row, around }: CardProps) {
  const isNew = useIsNew(row.id, row.b.timestampMs, SEEN_AFTER_MS);
  const places = row.b.message?.places;
  if (!places?.list.length) return null;
  return (
    <FoundFrame isNew={isNew}>
      <ShownPlaces places={places} tools={around.tools} />
    </FoundFrame>
  );
}

function ShownPlaces({ places, tools }: { places: PlacesFound; tools: ChatTools }) {
  const [chosen, setChosen] = useState(0);
  const place = places.list[chosen];
  if (!place) return null;
  return (
    <>
      <PlacesMap places={places} chosen={chosen} onChoose={setChosen} />
      <ScreenReaderStatus>{place.name}</ScreenReaderStatus>
      <ChosenPlace key={chosen} {...{ places, place, chosen, tools }} onChoose={setChosen} />
    </>
  );
}
