import { DRAWING_BACK } from './drawingLook.ts';

const GAP = 24;
const SHARPNESS = 3;
const LONGEST_SIDE = 6000;

export interface DrawingFile {
  address: string;
  width: number;
  height: number;
}

export function drawingFile(picture: SVGSVGElement): DrawingFile {
  const copy = picture.cloneNode(true) as SVGSVGElement;
  const [, , wide = 0, high = 0] = (copy.getAttribute('viewBox') ?? '').split(/[\s,]+/).map(Number);
  const [width, height] = [Math.ceil(wide), Math.ceil(high)];
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  copy.setAttribute('width', String(width));
  copy.setAttribute('height', String(height));
  copy.style.background = DRAWING_BACK;
  const file = new Blob([new XMLSerializer().serializeToString(copy)], { type: 'image/svg+xml' });
  return { address: URL.createObjectURL(file), width, height };
}

export async function drawingAsPng(picture: SVGSVGElement) {
  const { address, width, height } = drawingFile(picture);
  try {
    const image = new Image();
    image.src = address;
    await image.decode();
    const scale = Math.min(SHARPNESS, LONGEST_SIDE / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = (width + GAP * 2) * scale;
    canvas.height = (height + GAP * 2) * scale;
    const pen = canvas.getContext('2d');
    if (!pen) throw new Error('That did not work');
    pen.fillStyle = DRAWING_BACK;
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.drawImage(image, GAP * scale, GAP * scale, width * scale, height * scale);
    return canvas.toDataURL('image/png').split(',')[1] ?? '';
  } finally {
    URL.revokeObjectURL(address);
  }
}
