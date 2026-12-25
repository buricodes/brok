import type { Models, Ollama } from '@shared/models.ts';
import { ButtonLink } from '@/components/Button.tsx';
import { Dot } from '@/components/Dot.tsx';
import { useKeptState } from '@/lib/useKeptState.ts';
import { SettingsSection } from '../../SettingsSection.tsx';
import type { ModelChanges } from '../useModelChanges.ts';
import { MemoryBar } from './MemoryBar.tsx';
import { ModelServer } from './ModelServer.tsx';
import { OpenModelRow } from './OpenModelRow.tsx';

interface OpenModelsProps {
  ollama: Ollama;
  server: Models['server'];
  changes: ModelChanges;
}

export function OpenModels({ ollama, server, changes }: OpenModelsProps) {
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
      {ollama.running ? (
        <ModelList ollama={ollama} changes={changes} />
      ) : (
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
  const shown = models.find(model => model.id === looked) ?? models.find(model => model.ready) ?? models[0];
  return (
    <>
      {shown && <MemoryBar model={shown} models={models} memory={memGB} />}
      <div className="mt-6">
        {models.map(model => (
          <OpenModelRow
            key={model.id}
            model={model}
            memory={memGB}
            download={pull}
            onLook={() => setLooked(model.id)}
            onDownload={() => {
              setLooked(model.id);
              changes.download(model.id);
            }}
            onStop={changes.stopDownload}
          />
        ))}
      </div>
    </>
  );
}
