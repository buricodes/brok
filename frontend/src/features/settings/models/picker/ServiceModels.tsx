import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { keyModelsSchema, type Brain, type BrainWish } from '@shared/models.ts';
import { Input } from '@/components/Input.tsx';
import { TextButton } from '@/components/TextButton.tsx';
import { callBrok } from '@/lib/api.ts';
import { SERVICES } from '../../serviceLogos.ts';
import { OptionButton } from './OptionButton.tsx';
import { isChosen, serviceOptions } from './options.ts';

const FOCUS_MS = 30;

interface ServiceModelsProps {
  service: string;
  current: Brain | null;
  onBack: () => void;
  onChoose: (brain: BrainWish) => void;
}

export function ServiceModels({ service, current, onBack, onChoose }: ServiceModelsProps) {
  const [search, setSearch] = useState('');
  const field = useRef<HTMLInputElement>(null);
  const { data, error, isPending } = useQuery({
    queryKey: ['key-models', service],
    queryFn: () => callBrok('key-models', { id: service }, keyModelsSchema),
    gcTime: 0,
  });
  useEffect(() => {
    if (isPending) return;
    const timer = setTimeout(() => field.current?.focus({ preventScroll: true }), FOCUS_MS);
    return () => clearTimeout(timer);
  }, [isPending]);
  return (
    <>
      <div className="flex items-center gap-10 px-2 pt-2 pb-8">
        <TextButton
          onClick={onBack}
          className="before:me-6 before:text-heading before:leading-none before:content-['‹']"
        >
          {SERVICES[service]}
        </TextButton>
        <Input
          ref={field}
          aria-label="Find a model"
          placeholder="Find a model"
          value={search}
          onChange={event => setSearch(event.target.value)}
          className="flex-1"
        />
      </div>
      {!data && <p className="px-10 py-8 text-dim">{error?.message ?? 'Asking for the list…'}</p>}
      {serviceOptions(service, data?.models ?? [], search).map(({ brain, name, logo }) => (
        <OptionButton
          key={name}
          name={name}
          logo={logo}
          isChosen={isChosen(current, brain)}
          onClick={() => brain && onChoose(brain)}
        />
      ))}
    </>
  );
}
