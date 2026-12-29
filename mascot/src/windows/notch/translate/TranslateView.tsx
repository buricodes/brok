import { BrokFace } from '../parts/BrokFace.tsx';
import { Button } from '../parts/Button.tsx';
import { nth } from '../parts/order.ts';
import { Dot } from '../parts/signs.tsx';
import { useNotch } from '../state/useNotch.ts';
import { stopTranslating } from './translating.ts';
import type { TranslatedLine } from './types.ts';

const USUAL_LANGUAGE = 'Chinese';
const LINES_SHOWN = 3;

export function TranslateView() {
  const { translation, news } = useNotch();
  const language = translation.lang || USUAL_LANGUAGE;
  const lines = translation.items.slice(-LINES_SHOWN);
  return (
    <>
      <div className="ears px-14">
        <span className="ear">
          <BrokFace size={22} mood="thinking" className="sway" />
          Translating
        </span>
        <span className="ear text-11 text-pale">
          <Dot color="#2FD27A" />
          {language} to English
        </span>
      </div>
      <div className="body flex flex-col gap-12 px-18 pt-8 pb-14">
        {lines.map((line, place) => (
          <Line key={line.id} line={line} place={place} />
        ))}
        {!lines.length && (
          <div className="in hint" style={nth(0)}>
            Open the chat. New messages show up here in English.
          </div>
        )}
        <div className="in mt-2 flex items-center gap-8" style={nth(3)}>
          <span className="hint flex-1">
            Hold ⌥ and speak English, Brok types it in {news.language || language}
          </span>
          <Button onPress={stopTranslating}>Stop</Button>
        </div>
      </div>
    </>
  );
}

function Line({ line: { side, en, text }, place }: { line: TranslatedLine; place: number }) {
  if (side === 'note')
    return (
      <div className="in hint" style={nth(place)}>
        {en}
      </div>
    );
  if (side === 'you')
    return (
      <div className="in max-w-[80%] self-end text-right" style={nth(place)}>
        <div className="text-13 leading-snug text-soft">{en}</div>
        <div className="mt-2 text-11 text-faint">You</div>
      </div>
    );
  return (
    <div className="in max-w-[88%]" style={nth(place)}>
      <div className="text-16 leading-snug tracking-body text-words">{en}</div>
      <div className="mt-3 text-[11.5px] leading-snug text-dim">{text}</div>
    </div>
  );
}
