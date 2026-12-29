import { hearVoice, type MascotMood } from '@/lib/mascots/index.ts';
import type { Mood } from '../mood.ts';
import type { FacePlace } from '../stageLayout.ts';
import type { Side } from '../sound.ts';
import { FaceMotion } from './FaceMotion.ts';
import type { Frame, Point } from './motion.ts';
import { partsOf } from './parts.ts';
import { Sparks } from './Sparks.ts';
import { Thread } from './Thread.ts';

const LONGEST_FRAME = 0.03;
const SHORTEST_FRAME = 0.001;
const SPARK_RADIUS = 6;

export type Drags = Record<Side, Point | null>;
export interface ThreadsSource {
  mood: (time: number) => Mood;
  facePlace: (width: number) => FacePlace;
  threadTop: (side: Side) => number | null;
  words: (side: Side) => number;
  drags: Drags;
}

type OnMascotMood = (mood: MascotMood) => void;

export function animateThreads(svg: SVGSVGElement, source: ThreadsSource, onMascotMood: OnMascotMood) {
  const parts = partsOf(svg);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const sparks = new Sparks(parts.sparks);
  const face = new FaceMotion(parts);
  let time = 0;
  let born: number | null = null;
  const events = {
    onSpark: (at: Point) => sparks.light(at, SPARK_RADIUS, time),
    onSwallow: () => face.gulp(time),
  };
  const mic = new Thread(0, parts.mic, events);
  const speaker = new Thread(1, parts.speaker, events);

  function draw(now: number) {
    request = requestAnimationFrame(draw);
    if (document.hidden) return;
    const passed = Math.min(LONGEST_FRAME, Math.max(SHORTEST_FRAME, now / 1000 - time));
    time = now / 1000;
    born ??= time;
    const place = source.facePlace(svg.clientWidth);
    if (!place.width) return;
    const frame: Frame = { time, passed, isStill: calm.matches };
    const mood = source.mood(time);
    onMascotMood(mood.mascot ?? 'idle');
    hearVoice(mood.speaker.level ?? 0);
    const age = time - born;
    const threadFrame = (side: Side) => ({
      ...frame,
      age,
      face: place,
      look: mood[side],
      deviceTop: source.threadTop(side),
      drag: source.drags[side],
      words: source.words(side),
    });
    parts.beads.setAttribute('d', mic.draw(threadFrame('mic')) + speaker.draw(threadFrame('speaker')));
    sparks.draw(frame);
    if (face.joinParty(!!mood.isParty, time)) sparks.light(place, place.radius, time);
    face.draw(mood, [mic.shake, speaker.shake], place, frame);
  }
  let request = requestAnimationFrame(draw);
  return () => cancelAnimationFrame(request);
}
