import type { CSSProperties } from 'react';
import { Icon } from '@/components/Icon.tsx';
import { Slider } from '@/components/Slider.tsx';
import { WordButton } from '@/components/WordButton.tsx';
import { cn } from '@/lib/cn.ts';
import { ColorDots } from './ColorDots.tsx';
import {
  ACCENTS,
  BUBBLES,
  isLight,
  LETTERS,
  SIZES,
  START_LOOK,
  THEMES,
  type Letters,
  type Look,
} from './look.ts';
import { ACCENT_DOTS, bubbleDots, FONTS, THEME_DISCS } from './palettes.ts';

interface LookPanelProps {
  look: Look;
  onChange: (part: Partial<Look>) => void;
  onStartOver: () => void;
}

const NAMES: Record<Letters, string> = {
  system: 'System',
  round: 'Round',
  book: 'Book',
  typewriter: 'Typewriter',
};
const TITLE = 'm-0 text-small font-normal text-dim';
const nameOf = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

export function LookPanel({ look, onChange, onStartOver }: LookPanelProps) {
  const { theme, accent, bubble, size } = look;
  const isStart = (Object.keys(look) as (keyof Look)[]).every(part => look[part] === START_LOOK[part]);
  return (
    <section aria-label="Look" className="flex min-h-full flex-col gap-24 px-8 pb-8">
      <h2 className="m-0 text-page-title font-semibold tracking-title">Look</h2>
      <div role="group" aria-labelledby="look-themes">
        <h3 id="look-themes" className={TITLE}>
          Colours of the window
        </h3>
        <div className="mt-10 flex justify-between">
          {THEMES.map(each => (
            <button
              key={each}
              type="button"
              aria-pressed={each === theme}
              onClick={() => onChange({ theme: each })}
              style={
                {
                  '--theme-side': THEME_DISCS[each][0],
                  '--theme-bubble': THEME_DISCS[each][1],
                } as CSSProperties
              }
              className="group/theme w-44 text-center text-label text-dim aria-pressed:text-text"
            >
              <i className="look-dot-motion mb-7 block size-44 rounded-half theme-disc shadow-theme group-active/theme:scale-94 group-aria-pressed/theme:shadow-chosen-theme" />
              {nameOf(each)}
            </button>
          ))}
        </div>
      </div>
      <ColorDots
        title="Accent"
        names={ACCENTS}
        colors={ACCENT_DOTS[isLight(theme) ? 'light' : 'dark']}
        chosen={accent}
        onChoose={next => onChange({ accent: next })}
      />
      <ColorDots
        title="Your messages"
        names={BUBBLES}
        colors={bubbleDots(theme)}
        chosen={bubble}
        onChoose={next => onChange({ bubble: next })}
      />
      <div role="group" aria-labelledby="look-letters">
        <h3 id="look-letters" className={cn(TITLE, 'mb-4')}>
          Letters
        </h3>
        {LETTERS.map(each => (
          <button
            key={each}
            type="button"
            aria-pressed={each === look.letters}
            onClick={() => onChange({ letters: each })}
            style={{ fontFamily: FONTS[each] }}
            className="flex min-h-36 w-full items-center justify-between text-paste text-dim hover:text-text aria-pressed:text-text"
          >
            {NAMES[each]}
            {each === look.letters && <Icon name="tick" className="size-16 text-pink-mid" />}
          </button>
        ))}
      </div>
      <div>
        <h3 className={cn(TITLE, 'mb-8')}>Size of the text, {size}</h3>
        <Slider
          label="Size of the text"
          aria-valuetext={`${size} points`}
          tone="pink"
          {...SIZES}
          value={size}
          onSlide={next => onChange({ size: next })}
          onChange={next => onChange({ size: next })}
          className="w-full"
        />
      </div>
      <WordButton
        disabled={isStart}
        onClick={onStartOver}
        className="mt-auto -ms-8 self-start text-control text-dim disabled:opacity-0"
      >
        Back to how it was
      </WordButton>
    </section>
  );
}
