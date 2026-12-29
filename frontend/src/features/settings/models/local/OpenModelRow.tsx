import type { Download, OpenModel } from '@shared/models.ts';
import { Button } from '@/components/Button.tsx';
import { Dot } from '@/components/Dot.tsx';
import { Icon } from '@/components/Icon.tsx';
import { Logo } from '@/components/Logo.tsx';
import { TextButton } from '@/components/TextButton.tsx';
import { cn } from '@/lib/cn.ts';
import { useFocusAfterSwap } from '@/lib/useFocusAfterSwap.ts';
import { makerLogo } from '../logos.ts';
import { fitOf, progressInWords } from './memory.ts';

const FITS = {
  'too-big': { word: 'Too big', tone: 'off' },
  tight: { word: 'Tight', tone: 'tight' },
  fits: { word: 'Fits', tone: 'good' },
  roomy: { word: 'Room to spare', tone: 'good' },
} as const;

interface OpenModelRowProps {
  model: OpenModel;
  memory: number;
  download: Download | null;
  onLook: () => void;
  onDownload: () => void;
  onStop: () => void;
}

export function OpenModelRow({ model, memory, download, onLook, onDownload, onStop }: OpenModelRowProps) {
  const { word, tone } = FITS[fitOf(model.need, memory)];
  const own = download?.id === model.id ? download : null;
  const problem = own?.error;
  const actions = useFocusAfterSwap(!!own && !problem);
  return (
    <div
      onPointerEnter={onLook}
      className="group/model relative flex min-h-56 items-center gap-14 border-b border-rule py-9 last:border-b-0 before:pointer-events-none before:absolute before:-inset-x-8 before:inset-y-0 before:rounded-field before:transition-colors before:duration-120 before:content-[''] hover:before:bg-chip-hover max-roomy:flex-wrap"
    >
      <Logo name={makerLogo(model.id)} />
      <button type="button" onClick={onLook} className="min-w-0 flex-1">
        <b className="font-strong wrap-anywhere">{model.id}</b>
        <small className={cn('block text-note wrap-anywhere', problem ? 'text-problem' : 'text-dim')}>
          {problem || (model.gb ? `${model.gb} GB. ${model.note}` : model.note)}
        </small>
      </button>
      <span className="inline-flex w-112 flex-none items-center gap-7 text-action leading-20 text-muted">
        {model.need > 0 && (
          <>
            <Dot tone={tone} />
            {word}
          </>
        )}
      </span>
      <div {...actions} className="flex w-210 flex-none items-center justify-end gap-10 text-detail">
        <ModelState
          model={model}
          canRun={model.need <= memory}
          download={download}
          onDownload={onDownload}
          onStop={onStop}
        />
      </div>
    </div>
  );
}

interface ModelStateProps extends Pick<OpenModelRowProps, 'model' | 'download' | 'onDownload' | 'onStop'> {
  canRun: boolean;
}

function ModelState({ model, canRun, download, onDownload, onStop }: ModelStateProps) {
  const own = download?.id === model.id ? download : null;
  if (model.ready)
    return (
      <span className="flex items-center gap-7 text-detail">
        <Icon name="tick" className="size-16 text-ok" />
        {model.tools ? 'Ready' : 'Chat only'}
      </span>
    );
  if (own && !own.error)
    return (
      <>
        <DownloadProgress download={own} />
        <TextButton onClick={onStop}>Stop</TextButton>
      </>
    );
  if (model.wants) return <span className="text-dim">{`Needs ${model.wants}`}</span>;
  if (!canRun) return <span className="text-dim">Needs more memory</span>;
  return (
    <Button disabled={!!download && !download.error} onClick={onDownload}>
      {own ? 'Try again' : 'Download'}
    </Button>
  );
}

function DownloadProgress({ download }: { download: Download }) {
  const { done, total } = download;
  return (
    <div className="min-w-0 flex-1">
      <div className="h-4 overflow-hidden rounded-bar bg-track">
        <i
          className="block h-full origin-left rounded-bar bg-pink-mid transition-transform duration-350 ease-glide"
          style={{ transform: `scaleX(${total ? (done / total).toFixed(3) : 0})` }}
        />
      </div>
      <small className="block text-note wrap-anywhere text-dim tabular-nums">
        {progressInWords(download)}
      </small>
    </div>
  );
}
