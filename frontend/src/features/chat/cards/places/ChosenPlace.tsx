import { useState } from 'react';
import type { Place, PlacesFound } from '@shared/handyCards.ts';
import { openDirections } from '@/lib/directions.ts';
import { openOutside } from '@/lib/openOutside.ts';
import { cn } from '@/lib/cn.ts';
import type { ChatTools } from '../../chat.ts';
import { CardButton } from '../shared/CardButton.tsx';
import { CardLink } from '../shared/CardLink.tsx';
import { OutsidePhoto } from '../shared/OutsidePhoto.tsx';
import { useCall } from '../shared/useCall.ts';
import { bookingLabel, bookingWish, factsOf } from './placeWords.ts';

interface ChosenPlaceProps {
  places: PlacesFound;
  place: Place;
  chosen: number;
  tools: ChatTools;
  onChoose: (number: number) => void;
}

export function ChosenPlace({ places: { list, people }, place, chosen, tools, onChoose }: ChosenPlaceProps) {
  const [time, setTime] = useState(place.times[0] ?? '');
  return (
    <>
      <div className="mt-14 flex min-h-158 gap-22">
        <OutsidePhoto
          address={place.picture}
          name={place.name}
          isLarge
          className="h-158 w-120 flex-none animate-lift-quick rounded-menu @card:w-236"
        />
        <div className="flex min-w-0 flex-1 animate-lift-quick flex-col justify-between gap-12">
          <About place={place} />
          {place.times.length > 0 && <Times times={place.times} time={time} onPick={setTime} />}
        </div>
        {list.length > 1 && <Others list={list} chosen={chosen} onChoose={onChoose} />}
      </div>
      <Actions {...{ place, time, people, tools }} />
    </>
  );
}

const About = ({ place }: { place: Place }) => (
  <div aria-live="polite">
    <h3 className="m-0 text-title font-semibold tracking-ask wrap-anywhere">{place.name}</h3>
    <p className="m-0 mt-3 text-control text-dim">{factsOf(place)}</p>
    <p className="m-0 mt-3 line-clamp-3 text-control text-muted">{place.about ?? place.address}</p>
  </div>
);

interface TimesProps {
  times: string[];
  time: string;
  onPick: (time: string) => void;
}

const Times = ({ times, time, onPick }: TimesProps) => (
  <div role="group" aria-label="Free times" className="-ms-10 flex flex-wrap gap-4">
    {times.map(each => (
      <button
        key={each}
        type="button"
        aria-pressed={each === time}
        onClick={() => onPick(each)}
        className={cn(
          'tone-motion h-32 rounded-pill px-11 text-body tabular-nums active:scale-96',
          each === time ? 'bg-map-time text-white' : 'text-muted hover:bg-fill hover:text-white',
        )}
      >
        {each}
      </button>
    ))}
  </div>
);

const Others = ({
  list,
  chosen,
  onChoose,
}: Pick<ChosenPlaceProps, 'chosen' | 'onChoose'> & { list: Place[] }) => (
  <div className="flex max-h-158 flex-none flex-col flex-wrap gap-8 p-4">
    {list.map((place, number) => (
      <button
        key={number}
        type="button"
        aria-label={place.name}
        title={place.name}
        aria-pressed={number === chosen}
        onClick={() => onChoose(number)}
        className={cn(
          'writing-motion rounded-row active:scale-96',
          number === chosen ? 'shadow-map-thumb' : 'opacity-55 hover:opacity-100',
        )}
      >
        <OutsidePhoto address={place.picture} name={place.name} className="size-44 rounded-row" />
      </button>
    ))}
  </div>
);

type ActionsProps = Pick<ChosenPlaceProps, 'place' | 'tools'> & { time: string; people: number | undefined };

function Actions({ place, time, people, tools }: ActionsProps) {
  const { call } = useCall(tools);
  const { address, name, phone, link, walk } = place;
  const goThere = () => openDirections(`${name}, ${address}`, !!walk);
  return (
    <div className="mt-14 flex min-h-32 flex-wrap items-center gap-8">
      {time ? (
        <>
          <CardButton look="primary" onClick={() => tools.ask(bookingWish(place, time, people))}>
            {bookingLabel(time, people)}
          </CardButton>
          <CardLink onClick={goThere}>Directions</CardLink>
        </>
      ) : (
        <CardButton onClick={goThere}>Directions</CardButton>
      )}
      {phone && (
        <CardLink title={phone} onClick={() => call(phone)}>
          Call them
        </CardLink>
      )}
      {link && <CardLink onClick={() => openOutside(link)}>Website</CardLink>}
    </div>
  );
}
