import { useState } from 'react';
import type { Models } from '@shared/models.ts';
import { Button } from '@/components/Button.tsx';
import { Input } from '@/components/Input.tsx';
import { Logo } from '@/components/Logo.tsx';
import { useKeptState } from '@/lib/useKeptState.ts';
import { SettingRow } from '../../SettingRow.tsx';

interface ModelServerProps {
  server: Models['server'];
  onConnect: (url: string, key: string | undefined) => Promise<boolean>;
}

export function ModelServer({ server, onConnect }: ModelServerProps) {
  const [typedUrl, setTypedUrl] = useKeptState<string | undefined>('models.server-url', undefined);
  const [typedKey, setTypedKey] = useKeptState<string | undefined>('models.server-key', undefined);
  const [isBusy, setIsBusy] = useState(false);
  const url = typedUrl ?? server.url;
  const isConnected = !!server.url && url === server.url;
  const count = server.models.length;

  async function connect() {
    setIsBusy(true);
    if (await onConnect(url, typedKey)) {
      setTypedUrl(undefined);
      setTypedKey(undefined);
    }
    setIsBusy(false);
  }

  return (
    <SettingRow
      picture={<Logo name="LM Studio" />}
      title="Another model server"
      note={
        server.url
          ? `Connected, ${count} ${count === 1 ? 'model' : 'models'}`
          : 'LM Studio, llama.cpp, vLLM and others'
      }
    >
      <Input
        aria-label="Server address"
        placeholder="http://127.0.0.1:1234/v1"
        value={url}
        onChange={event => setTypedUrl(event.target.value)}
        className="w-230"
      />
      <Input
        type="password"
        aria-label="Server key"
        placeholder="Key, if needed"
        value={typedKey ?? ''}
        onChange={event => setTypedKey(event.target.value)}
        className="w-130"
      />
      <Button disabled={isBusy} onClick={connect}>
        {isBusy ? 'Looking…' : isConnected ? 'Check again' : 'Connect'}
      </Button>
    </SettingRow>
  );
}
