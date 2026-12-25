import { useEffectEvent, useLayoutEffect, useRef } from 'react';
import { callBrok } from '@/lib/api.ts';
import { drawingAsPng, drawingFile } from '@/lib/drawings/drawingPicture.ts';
import { doneSchema } from '@/lib/saving.ts';
import { useWindowActions, type WindowActions } from '@/lib/windowActions.ts';
import { SmallButton } from '../SmallButton.tsx';
import { TellingButton } from '../TellingButton.tsx';

const LOOKED_AT_MS = 10_000;

interface FinishedDrawingProps {
  picture: SVGSVGElement;
  source: string;
  onShown: (picture: SVGSVGElement) => void;
}

function openLarge(picture: SVGSVGElement, lookCloser: WindowActions['lookCloser']) {
  const { address } = drawingFile(picture);
  lookCloser(address, 'drawing', 'Drawing');
  setTimeout(() => URL.revokeObjectURL(address), LOOKED_AT_MS);
}

export function FinishedDrawing({ picture, source, onShown }: FinishedDrawingProps) {
  const { lookCloser } = useWindowActions();
  const place = useRef<HTMLDivElement>(null);
  const shown = useEffectEvent(onShown);
  useLayoutEffect(() => {
    const copy = picture.cloneNode(true) as SVGSVGElement;
    place.current?.replaceChildren(copy);
    shown(copy);
  }, [picture]);
  const save = async () => callBrok('save-drawing', { data: await drawingAsPng(picture) }, doneSchema);
  return (
    <>
      <div ref={place} role="img" aria-label="Drawing" className="overflow-x-auto py-6 *:mx-auto *:block" />
      <div className="-ml-9 flex flex-wrap">
        <TellingButton done="Saved in Downloads" onPress={save}>
          Save as a picture
        </TellingButton>
        <SmallButton onClick={() => openLarge(picture, lookCloser)}>Look closer</SmallButton>
        <TellingButton done="Copied" onPress={() => navigator.clipboard.writeText(source)}>
          Copy its text
        </TellingButton>
      </div>
    </>
  );
}
