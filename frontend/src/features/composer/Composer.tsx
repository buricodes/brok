import { useLayoutEffect, useRef, useState } from 'react';
import { useStore } from '@/lib/Store.ts';
import type { ComposerNews, ComposerTools } from './composer.ts';
import { AddButton, ModelButton, SendButton } from './buttons.tsx';
import { Desk } from './Desk.ts';
import { DropZone } from './drop/DropZone.tsx';
import { FilmChoice } from './FilmChoice.tsx';
import { MicButton } from './dictation/MicButton.tsx';
import { WordsField } from './field/WordsField.tsx';
import { ThingList } from './things/ThingList.tsx';

const SAID: Record<string, string> = { listening: 'Listening', polishing: 'Tidying up what you said' };

export function Composer({ news, tools }: { news: ComposerNews; tools: ComposerTools }) {
  const [desk] = useState(() => new Desk(tools));
  return <MessageBox desk={desk} news={news} />;
}

function MessageBox({ desk, news }: { desk: Desk; news: ComposerNews }) {
  const { tools, dictation } = desk;
  const { bot, isLive, model, films } = news;
  const box = useRef<HTMLTextAreaElement>(null);
  const { hasWords } = useStore(desk);
  const { phase, ghost } = useStore(dictation);
  const things = useStore(tools.shelf)[bot.id] ?? [];
  const isDictating = phase === 'listening' || phase === 'polishing';
  const hasMessage = hasWords || things.length > 0;

  useLayoutEffect(() => {
    if (box.current) return desk.open(box.current);
  }, [desk]);

  return (
    <>
      <DropZone desk={desk} bot={bot} mainBot={news.mainBot} />
      <div className="flex-none pt-8 pb-16">
        <div className="mx-auto max-w-chat px-24">
          <div
            data-composer=""
            data-voice={phase}
            className="flex min-h-44 flex-wrap items-end gap-6 rounded-composer border border-solid border-transparent bg-raised p-8 focus-within:border-line data-[voice=listening]:border-line data-[voice=polishing]:border-line"
          >
            <ThingList desk={desk} things={things} />
            <AddButton
              isDictating={isDictating}
              onPress={anchor => (isDictating ? dictation.cancel() : tools.onAdd(anchor))}
            />
            <WordsField
              ref={box}
              desk={desk}
              phase={phase}
              ghost={ghost}
              placeholder={`Message ${bot.name || 'Brok'}`}
            />
            <ModelButton model={model} onPress={tools.onModel} />
            <MicButton dictation={dictation} phase={phase} />
            <SendButton
              canSend={hasMessage}
              isStop={isLive && !hasMessage && !isDictating}
              onPress={() => void desk.sending.send()}
            />
            <span role="status" className="unseen">
              {SAID[phase]}
            </span>
          </div>
          <FilmChoice botName={bot.name} how={films} onChange={tools.onFilmHow} />
        </div>
      </div>
    </>
  );
}
