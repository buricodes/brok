import type { PropsWithChildren } from 'react';
import type { KeyService } from '@shared/keys.ts';
import { Button } from '@/components/Button.tsx';
import { Switch } from '@/components/Switch.tsx';
import { TextField } from '@/components/TextField.tsx';
import { savedOrTyped, wordsOf } from '@/lib/saving.ts';
import { useMedia, type KeyChanges, type MediaKind } from './useKeys.ts';

const MEDIA_JOBS = [
  { kind: 'image', job: 'pictures', title: 'Make pictures with this key' },
  { kind: 'video', job: 'video', title: 'Make videos with this key' },
] as const;

export interface ManageKeyActions {
  asked: string;
  changes: KeyChanges;
  onAsk: (id: string) => void;
  onWant: (service: string) => void;
  onGoTo: (page: string) => void;
  onSaid: (message: string) => void;
}

interface ManageKeyProps extends ManageKeyActions {
  service: KeyService;
  onRemoved: () => void;
}

export function ManageKey({ service, onRemoved, ...actions }: ManageKeyProps) {
  const { asked, changes, onAsk, onWant, onGoTo, onSaid } = actions;
  const { id, name, url, does } = service;

  function remove() {
    if (asked !== id) return onAsk(id);
    onAsk('');
    changes.remove(id).then(onRemoved, problem => onSaid(wordsOf(problem)));
  }

  return (
    <div className="grid gap-10 ps-46 pb-14">
      {does.includes('thinking') && (
        <ManageLine title="Choose which Bots think with it">
          <Button onClick={() => onGoTo('models')}>Open Models</Button>
        </ManageLine>
      )}
      <MediaLines service={service} changes={changes} onSaid={onSaid} />
      {id === 'deepgram' && (
        <ManageLine title="Choose Brok's voice">
          <Button onClick={() => onGoTo('voice')}>Open Voice</Button>
        </ManageLine>
      )}
      <Line>
        <a href={url} target="_blank" rel="noreferrer" className="min-w-0 flex-1">
          {`See it on ${name}`}
        </a>
        <Button onClick={() => onWant(id)}>Replace key</Button>
        <Button look="danger" onClick={remove}>
          {asked === id ? `Remove ${name} key` : 'Remove'}
        </Button>
      </Line>
    </div>
  );
}

function MediaLines({ service, changes, onSaid }: Pick<ManageKeyProps, 'service' | 'changes' | 'onSaid'>) {
  const media = useMedia().data?.providers.find(({ id }) => id === service.id);
  if (!media) return null;

  async function saveModel(kind: MediaKind, model: string) {
    const saved = await changes.chooseModel(service.id, kind, model);
    onSaid('Saved');
    return saved;
  }
  const makeWith = (kind: MediaKind, isOn: boolean) =>
    changes.makeWith(kind, isOn ? service.id : 'auto').catch(problem => onSaid(wordsOf(problem)));

  return MEDIA_JOBS.map(({ kind, job, title }) => (
    <ManageLine key={kind} title={title}>
      <TextField
        label={`Model for ${job}`}
        value={media[`${kind}Model`]}
        onSave={model => savedOrTyped(model, () => saveModel(kind, model), onSaid)}
        className="w-220"
      />
      <Switch label={title} isOn={service.uses.includes(job)} onChange={isOn => void makeWith(kind, isOn)} />
    </ManageLine>
  ));
}

const Line = ({ children }: PropsWithChildren) => (
  <div className="flex min-h-34 items-center gap-12 max-roomy:flex-wrap">{children}</div>
);

const ManageLine = ({ title, children }: PropsWithChildren<{ title: string }>) => (
  <Line>
    <span className="min-w-0 flex-1">{title}</span>
    {children}
  </Line>
);
