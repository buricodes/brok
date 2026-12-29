import type { Models, Ollama, OpenModel } from '@shared/models.ts';
import { ButtonLink } from '@/components/Button.tsx';
import { Dot } from '@/components/Dot.tsx';
import { useKeptState } from '@/lib/useKeptState.ts';
import { SettingsSection } from '../../SettingsSection.tsx';
import type { ModelChanges } from '../useModelChanges.ts';
import { MemoryBar } from './MemoryBar.tsx';
import { ModelServer } from './ModelServer.tsx';
import { OpenModelRow } from './OpenModelRow.tsx';

const keyOf = ({ id, source = '' }: OpenModel) => `${source}:${id}`;

interface OpenModelsProps {
  ollama: Ollama;
  found: OpenModel[];
  server: Models['server'];
  changes: ModelChanges;
}

export function OpenModels({ ollama, found, server, changes }: OpenModelsProps) {
  const shown = [...found, ...(ollama.running ? ollama.models : [])];
  return (
    <SettingsSection
      title="Open models on this computer"
      description={`Pick one to see how it fits in your ${ollama.memGB} GB of memory before you download it.`}
      control={
        ollama.running ? (
          <span className="flex items-center gap-7 text-action leading-20 whitespace-nowrap text-dim">
            <Dot />
            {`Ollama ${ollama.version} is running`}
          </span>
        ) : (
          <ButtonLink href="https://ollama.com/download">Get Ollama</ButtonLink>
        )
      }
    >
      {shown.length > 0 && <ModelList ollama={{ ...ollama, models: shown }} changes={changes} />}
      {!ollama.running && (
        <p className="mt-14 max-w-section text-detail text-pretty text-dim">
          Ollama runs open models on this computer. Install it and open it, then come back here.
        </p>
      )}
      <ModelServer server={server} onConnect={changes.connectServer} />
    </SettingsSection>
  );
}

function ModelList({ ollama, changes }: Pick<OpenModelsProps, 'ollama' | 'changes'>) {
  const { models, memGB, pull } = ollama;
  const [looked, setLooked] = useKeptState('models.looked-at', '');
  const measured = models.filter(model => model.need > 0);
  const shown =
    measured.find(model => keyOf(model) === looked) ?? measured.find(model => model.ready) ?? measured[0];
  return (
    <>
      {shown && <MemoryBar model={shown} models={measured} memory={memGB} />}
      <div className="mt-6">
        {models.map(model => (
          <OpenModelRow
            key={keyOf(model)}
            model={model}
            memory={memGB}
            download={pull}
            onLook={() => setLooked(keyOf(model))}
            onDownload={() => {
              setLooked(keyOf(model));
              changes.download(model.id);
            }}
            onStop={changes.stopDownload}
          />
        ))}
      </div>
    </>
  );
}
