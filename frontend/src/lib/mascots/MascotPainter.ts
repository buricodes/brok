import type { MascotName } from '@shared/faces/index.ts';
import { drawFloor } from './floor.ts';
import type { MovingPose } from './MascotMotion.ts';
import {
  ACCENTS,
  modelNamed,
  type MascotModel,
  type ModelFace,
  type ModelPart,
  type Spot,
} from './models.ts';
import { paintFrom, type Paint } from './paint.ts';
import { around, bendOf, placeOf } from './rigs.ts';
import { FRAGMENT, VERTEX } from './shaders.ts';

interface ReadyPart extends ModelPart {
  shape: WebGLVertexArrayObject;
  corners: number;
  face: ModelFace | undefined;
}
interface ReadyModel extends MascotModel {
  ready: ReadyPart[];
  smiles: boolean;
}
export interface Drawing {
  mascot: MascotName;
  color: string;
  size: number;
  pixels: number;
}

const VERTEX_BYTES = 12;
const NORMAL_AT = 8;
const FILL = 1.29;
const SMALL = 48;
const GLOWS_FROM = 18;
const SPARKS_FROM = 30;
const GLOW = 0.16;
const GLOW_WIDTHS = [40, 14];
const FADES_FROM = 0.7;
const FACE_KINDS = { ink: 1, screen: 2, lens: 3 };
const ORIGIN: Spot = [0, 0, 0];
const CREAM_SPAN = [1.8, 2.4] as const;

const bytesOf = (text: string) => Uint8Array.from(atob(text), letter => letter.charCodeAt(0));

function made<Thing>(thing: Thing | null): Thing {
  if (!thing) throw new Error('The graphics card could not make what a mascot needs.');
  return thing;
}

function programFor(gl: WebGL2RenderingContext) {
  const program = made(gl.createProgram());
  const steps = [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const;
  for (const [kind, text] of steps) {
    const shader = made(gl.createShader(kind));
    gl.shaderSource(shader, text);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw new Error(gl.getProgramInfoLog(program) ?? 'The mascots could not be drawn.');
  return program;
}

const zoomOf = ({ low, high }: MascotModel) => FILL / Math.max(high[0] - low[0], high[2] - low[2]);

function fadeEdges(glow: CanvasRenderingContext2D) {
  const middle = glow.canvas.width / 2;
  const fade = glow.createRadialGradient(middle, middle, middle * FADES_FROM, middle, middle, middle);
  fade.addColorStop(0, '#000');
  fade.addColorStop(1, 'transparent');
  glow.save();
  glow.filter = 'none';
  glow.globalCompositeOperation = 'destination-in';
  glow.fillStyle = fade;
  glow.fillRect(0, 0, glow.canvas.width, glow.canvas.width);
  glow.restore();
}

export class MascotPainter {
  readonly #canvas = document.createElement('canvas');
  readonly #gl: WebGL2RenderingContext;
  readonly #program: WebGLProgram;
  readonly #places = new Map<string, WebGLUniformLocation | null>();
  readonly #models = new Map<MascotName, ReadyModel>();
  readonly #paints = new Map<string, Paint>();
  readonly #glows = GLOW_WIDTHS.map(width => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = width;
    return made(canvas.getContext('2d'));
  });

  constructor() {
    const gl = this.#canvas.getContext('webgl2', {
      preserveDrawingBuffer: true,
      powerPreference: 'low-power',
    });
    this.#canvas.height = this.#canvas.width;
    this.#gl = made(gl);
    this.#program = programFor(this.#gl);
    this.#gl.useProgram(this.#program);
    this.#gl.enable(this.#gl.DEPTH_TEST);
    this.#gl.enable(this.#gl.SCISSOR_TEST);
    this.#gl.clearColor(0, 0, 0, 0);
  }

  get isLost() {
    return this.#gl.isContextLost();
  }

  smiles(mascot: MascotName) {
    return this.#model(mascot).smiles;
  }

  draw(context: CanvasRenderingContext2D, { mascot, color, size, pixels }: Drawing, pose: MovingPose) {
    const model = this.#model(mascot);
    const paint = this.#paint(color, mascot);
    this.#clear(pixels);
    this.#aim(model, size);
    this.#gl.uniform3fv(this.#at('uGlow'), paint.glow);
    const thick = 1 + pose.squash;
    const thin = 1 / Math.sqrt(thick);
    const still = around(ORIGIN, { x: pose.nod, y: pose.lean }, [thin, thin, thick], [0, 0, pose.z]);
    const yaw = model.yaw * (pose.facesYou ? 0.55 : 1) + pose.turn;
    const turned = still.multiply(around(ORIGIN, { z: yaw }));
    for (const part of model.ready) {
      if (part.rig === 'spark' && (pose.spark < 0.04 || size < SPARKS_FROM)) continue;
      this.#drawPart(part, model, paint, pose, part.turn ? turned : still, size);
    }
    context.clearRect(0, 0, pixels, pixels);
    if (size >= GLOWS_FROM) this.#drawGlow(context, pixels);
    const zoom = zoomOf(model);
    if (size >= GLOWS_FROM) drawFloor(context, { model, color: paint.main.low, pose, zoom, pixels });
    context.drawImage(this.#canvas, 0, 0, pixels, pixels, 0, 0, pixels, pixels);
  }

  #at(name: string) {
    let place = this.#places.get(name);
    if (place === undefined) {
      place = this.#gl.getUniformLocation(this.#program, name);
      this.#places.set(name, place);
    }
    return place;
  }

  #model(mascot: MascotName) {
    const known = this.#models.get(mascot);
    if (known) return known;
    const model = modelNamed(mascot);
    const ready = model.parts.map(part => this.#load(part, model.faces));
    const loaded = { ...model, ready, smiles: model.faces[0]?.rest === 'smile' };
    this.#models.set(mascot, loaded);
    return loaded;
  }

  #load(part: ModelPart, faces: ModelFace[]): ReadyPart {
    const gl = this.#gl;
    const shape = made(gl.createVertexArray());
    gl.bindVertexArray(shape);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, bytesOf(part.verts), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.SHORT, true, VERTEX_BYTES, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.BYTE, true, VERTEX_BYTES, NORMAL_AT);
    const corners = bytesOf(part.tris);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, corners, gl.STATIC_DRAW);
    const face = faces.find(one => one.part === part.name);
    return { ...part, shape, corners: corners.length / Uint16Array.BYTES_PER_ELEMENT, face };
  }

  #paint(color: string, mascot: MascotName) {
    const key = `${color} ${mascot}`;
    const known = this.#paints.get(key);
    if (known) return known;
    const paint = paintFrom(color, ACCENTS[mascot]);
    this.#paints.set(key, paint);
    return paint;
  }

  #clear(pixels: number) {
    const gl = this.#gl;
    const canvas = this.#canvas;
    if (canvas.width < pixels) canvas.width = canvas.height = pixels;
    gl.viewport(0, canvas.height - pixels, pixels, pixels);
    gl.scissor(0, canvas.height - pixels, pixels, pixels);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  }

  #aim(model: MascotModel, size: number) {
    const { low, high } = model;
    const middle = [(low[0] + high[0]) / 2, (low[2] + high[2]) / 2] as const;
    this.#gl.uniform4f(this.#at('uView'), ...middle, zoomOf(model), size);
  }

  #drawPart(
    part: ReadyPart,
    model: ReadyModel,
    paint: Paint,
    pose: MovingPose,
    root: DOMMatrix,
    size: number,
  ) {
    const gl = this.#gl;
    const { top, low } = paint[part.role];
    const [sway, bell] = bendOf(part, pose);
    const [from, to] = part.role === 'cream' ? CREAM_SPAN : [model.low[2] + 0.05, model.high[2] - 0.1];
    gl.uniformMatrix4fv(this.#at('uPart'), false, placeOf(part, pose, root));
    gl.uniform4f(this.#at('uSway'), sway, bell, pose.spin * 2.2, 0);
    gl.uniform3fv(this.#at('uPivot'), part.pivot);
    gl.uniform3fv(this.#at('uTop'), top);
    gl.uniform3fv(this.#at('uLow'), low);
    gl.uniform2f(this.#at('uSpan'), from, to);
    gl.uniform1f(this.#at('uShine'), model.name === 'jellyfish' && part.role === 'deep' ? 1 : 0);
    gl.uniform1i(this.#at('uFace'), part.face ? FACE_KINDS[part.face.kind] : 0);
    if (part.face) this.#setFace(part.face, pose, size, model.smiles);
    gl.bindVertexArray(part.shape);
    gl.drawElements(gl.TRIANGLES, part.corners, gl.UNSIGNED_SHORT, 0);
  }

  #setFace(face: ModelFace, pose: MovingPose, size: number, smiles: boolean) {
    const gl = this.#gl;
    const isSmall = size < SMALL;
    const closeness = smiles ? 1 - Math.abs(pose.arc) : 0;
    const seat = face.gap * (1 - closeness * 0.3);
    const gap = seat + (Math.max(seat, 0.3 * face.size) - seat) * Math.max(0, pose.arc);
    const look = face.kind === 'screen' ? 0.8 : 1;
    const eyes = face.size * (isSmall ? 1.24 : 1);
    gl.uniform4f(this.#at('uSeat'), face.cx, face.cz + 0.02, gap * (isSmall ? 1.16 : 1), eyes);
    gl.uniform4f(this.#at('uAim'), face.yaw, face.c[0], face.c[1], face.front);
    if (face.screen) {
      const [kind, x, y, wide, tall, corner] = face.screen;
      gl.uniform4f(this.#at('uScreenA'), x, y, wide, tall);
      gl.uniform2f(this.#at('uScreenB'), kind === 'box' ? corner : 0, 0);
    }
    gl.uniform4f(this.#at('uEye'), pose.open, pose.arc, pose.wide, pose.tilt);
    gl.uniform4f(this.#at('uMore'), 0, pose.uneven, pose.lookX * look, pose.lookY * look);
    gl.uniform2f(this.#at('uMouth'), pose.smile, pose.talk);
  }

  #drawGlow(context: CanvasRenderingContext2D, pixels: number) {
    context.save();
    context.globalAlpha = GLOW;
    context.imageSmoothingQuality = 'high';
    for (const glow of this.#glows) {
      const { width } = glow.canvas;
      glow.clearRect(0, 0, width, width);
      glow.filter = 'blur(1.3px)';
      glow.drawImage(this.#canvas, 0, 0, pixels, pixels, 0, 0, width, width);
      fadeEdges(glow);
      context.drawImage(glow.canvas, 0, 0, pixels, pixels);
    }
    context.restore();
  }
}
