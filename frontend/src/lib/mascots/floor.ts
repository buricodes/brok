import type { MovingPose } from './MascotMotion.ts';
import type { MascotModel } from './models.ts';
import type { Rgb } from './paint.ts';

interface Floor {
  model: MascotModel;
  color: Rgb;
  pose: MovingPose;
  zoom: number;
  pixels: number;
}

const FLATNESS = 0.17;
const BELOW_FEET = 0.03;
const LEAST_LIFT = 0.35;
const POOLS = [
  { wide: 1.45, strength: 0.42 },
  { wide: 1, strength: 0.4 },
];
const SHADE = { wide: 0.72, strength: 0.5 };
const BLACK: Rgb = [0, 0, 0];

function pool(context: CanvasRenderingContext2D, radius: number, color: Rgb, strength: number) {
  const parts = color.map(part => Math.round(part * 255)).join();
  const soft = context.createRadialGradient(0, 0, 0, 0, 0, radius);
  soft.addColorStop(0, `rgba(${parts},${strength})`);
  soft.addColorStop(1, `rgba(${parts},0)`);
  context.fillStyle = soft;
  context.fillRect(-radius, -radius, radius * 2, radius * 2);
}

export function drawFloor(context: CanvasRenderingContext2D, { model, color, pose, zoom, pixels }: Floor) {
  const { low, high } = model;
  const feet = pixels / 2 + ((high[2] - low[2]) / 4 + BELOW_FEET) * zoom * pixels;
  const lift = Math.max(LEAST_LIFT, 1 - pose.z * 1.8);
  const width = (high[0] - low[0]) * 0.25 * zoom * pixels * (0.8 + 0.2 * lift);
  context.save();
  context.translate(pixels / 2, feet);
  context.scale(1, FLATNESS);
  for (const { wide, strength } of POOLS) pool(context, width * wide, color, strength * lift);
  pool(context, width * SHADE.wide, BLACK, SHADE.strength * lift);
  context.restore();
}
