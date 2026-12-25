import { useState } from 'react';
import { StepIcon } from './StepIcon.tsx';
import type { StepIconName } from './stepKinds.ts';

interface MarkProps {
  name: StepIconName;
  isNow: boolean;
  isNew: boolean;
}

export function Mark({ name, isNow, isNew }: MarkProps) {
  const [popsIn] = useState(isNew && name === 'check');
  return <StepIcon name={name} className={isNow ? 'animate-work-nudge' : popsIn ? 'animate-work-pop' : ''} />;
}
