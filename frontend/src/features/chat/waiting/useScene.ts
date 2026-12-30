import { useEffect, useState } from 'react';
import { hearVoice } from '@/lib/mascots/index.ts';
import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';
import { LETTER_MS, QUIET, type Moment, type Step } from './scene.ts';

const PAUSE = /[\s.,]/;
const PAUSE_LEVEL = 0.05;
const loudness = (letter: string) => (PAUSE.test(letter) ? PAUSE_LEVEL : 0.35 + Math.random() * 0.5);

export function useScene(steps: Step[]): Moment {
  const [moment, setMoment] = useState(QUIET);
  useEffect(() => {
    const timers = steps.map(step => setTimeout(() => setMoment(step.moment), step.at));
    return () => timers.forEach(clearTimeout);
  }, [steps]);
  useVoice(moment);
  return moment;
}

function useVoice({ mood, words }: Moment) {
  useEffect(() => {
    if (mood !== 'talking' || prefersLessMotion()) return;
    let place = 0;
    const timer = setInterval(() => hearVoice(loudness(words[place++] ?? ' ')), LETTER_MS);
    return () => {
      clearInterval(timer);
      hearVoice(0);
    };
  }, [mood, words]);
}
