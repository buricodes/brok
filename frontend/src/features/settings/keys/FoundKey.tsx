import { Button } from '@/components/Button.tsx';
import { Icon } from '@/components/Icon.tsx';
import { Logo } from '@/components/Logo.tsx';
import { SERVICES } from '../serviceLogos.ts';
import { JOB_NAMES } from './services.ts';
import type { PastedKey, Saving } from './usePastedKey.ts';

const SAVE_WORDS: Record<Saving, string> = {
  'not-yet': 'Check and save',
  checking: 'Checking…',
  saved: 'Saved',
};

const inOrderDelay = (place: number) => `${60 + place * 45 - place * place * 4}ms`;
const article = (name: string) => (/^[aeiox]/i.test(name) ? 'an' : 'a');

export function FoundKey({ pasted }: { pasted: PastedKey }) {
  const { key, service, saving, save } = pasted;
  const state = saving === 'checking' ? 'Asking if it works…' : 'Not saved yet.';
  return (
    <div className="flex flex-wrap items-center gap-14 px-4 pt-18 pb-4">
      <Logo name={service && SERVICES[service.id]} />
      <div className="min-w-200 flex-1">
        <b className="block text-found font-semibold">
          {service ? `This is ${article(service.name)} ${service.name} key` : 'Brok does not know this key'}
        </b>
        <small className="text-dim">
          {service
            ? `Ends in ${key.trim().slice(-4)}. ${state}`
            : 'Check that you copied all of it, or press Add next to the service below.'}
        </small>
      </div>
      <div className="flex flex-wrap gap-8">
        {service?.does.map((job, place) => (
          <span
            key={service.id + job}
            className="inline-flex h-28 animate-appear items-center rounded-segment bg-rule px-10 text-action leading-20"
            style={{ animationDelay: inOrderDelay(place) }}
          >
            {JOB_NAMES[job]}
          </span>
        ))}
      </div>
      {service && (
        <Button look="primary" size="wide" disabled={saving !== 'not-yet'} onClick={() => void save()}>
          {saving === 'saved' && <Icon name="tick" className="size-15" />}
          <span key={saving} className="animate-swap">
            {SAVE_WORDS[saving]}
          </span>
        </Button>
      )}
    </div>
  );
}
