import { MascotStage, type MascotWish } from './MascotStage.ts';

export type { MascotMood } from './moods.ts';
export type { MascotWish };

let stage: MascotStage | null = null;
let canDraw: boolean | null = null;

function hasGraphicsCard() {
  const context = document
    .createElement('canvas')
    .getContext('webgl2', { failIfMajorPerformanceCaveat: true });
  context?.getExtension('WEBGL_lose_context')?.loseContext();
  return !!context;
}
export function canDrawMascots() {
  canDraw ??= typeof WebGL2RenderingContext !== 'undefined' && hasGraphicsCard();
  return canDraw;
}
export function mascots() {
  stage ??= new MascotStage();
  return stage;
}
export const hearVoice = (level: number) => stage?.setVoice(level);
