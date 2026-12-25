import { Fragment } from 'react';

const STEP_MS = 22;
const LAST_MS = 900;

interface SpokenWordsProps {
  text: string;
  isOneByOne?: boolean;
}

export function SpokenWords({ text, isOneByOne }: SpokenWordsProps) {
  return text.split(' ').map((word, place) => (
    <Fragment key={place}>
      {place > 0 && ' '}
      <span
        className="animate-said"
        style={isOneByOne ? { animationDelay: `${Math.min(place * STEP_MS, LAST_MS)}ms` } : undefined}
      >
        {word}
      </span>
    </Fragment>
  ));
}
