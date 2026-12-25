import { useState } from 'react';
import type { Brain, BrainWish, ModelPlace, Models } from '@shared/models.ts';
import { ROUTINES } from '../useModelChanges.ts';
import { OptionButton } from './OptionButton.tsx';
import {
  isChosen,
  keyOptions,
  localOptions,
  planOptions,
  serverOptions,
  type ModelOption,
} from './options.ts';
import { PickerPlaces } from './PickerPlaces.tsx';
import { ServiceModels } from './ServiceModels.tsx';

interface PickerContentProps {
  models: Models;
  target: string;
  onChoose: (brain: BrainWish | null) => void;
  onAddKey: () => void;
}

function optionsAt(place: ModelPlace, models: Models, isMainBot: boolean) {
  if (place === 'plan') return planOptions(models);
  if (place === 'server') return serverOptions(models);
  return place === 'local' ? localOptions(models.ollama) : keyOptions(models, isMainBot);
}

export function PickerContent({ models, target, onChoose, onAddKey }: PickerContentProps) {
  const bot = models.bots.find(({ id }) => id === target);
  const current = target === ROUTINES ? models.routines : (bot?.brain ?? null);
  const [place, setPlace] = useState<ModelPlace>(current?.via ?? 'plan');
  const [service, setService] = useState('');

  function goTo(next: ModelPlace) {
    setPlace(next);
    setService('');
  }

  return (
    <>
      <PickerPlaces models={models} value={place} onChange={goTo} />
      <div
        data-list=""
        data-options=""
        key={place + service}
        className="max-h-340 min-h-232 overflow-auto p-8"
      >
        {target === ROUTINES && place === 'plan' && (
          <OptionButton
            name="The same model as each Bot"
            note="What most people want"
            isChosen={!models.routines}
            onClick={() => onChoose(null)}
          />
        )}
        {service ? (
          <ServiceModels
            service={service}
            current={current}
            onBack={() => setService('')}
            onChoose={onChoose}
          />
        ) : (
          <PlaceOptions
            options={optionsAt(place, models, !!bot?.main)}
            current={current}
            onOpenService={setService}
            onChoose={onChoose}
          />
        )}
        {place === 'key' && !service && <OptionButton name="Add another key" isQuiet onClick={onAddKey} />}
      </div>
    </>
  );
}

interface PlaceOptionsProps extends Pick<PickerContentProps, 'onChoose'> {
  options: ModelOption[];
  current: Brain | null;
  onOpenService: (service: string) => void;
}

function PlaceOptions({ options, current, onOpenService, onChoose }: PlaceOptionsProps) {
  return options.map(({ brain, service, name, note, logo, isOff }) => (
    <OptionButton
      key={service ?? name}
      name={name}
      note={note}
      logo={logo}
      isOff={isOff}
      isChosen={isChosen(current, brain)}
      onClick={() => (service ? onOpenService(service) : onChoose(brain ?? null))}
    />
  ));
}
