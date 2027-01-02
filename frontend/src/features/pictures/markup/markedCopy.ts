import type { Mark, Point } from './sheet.ts';
import { loadPicture } from '@/lib/loadPicture.ts';

const LONGEST_SIDE = 2000;
const FULL_TURN = 7;

type Pen = CanvasRenderingContext2D;

function drawLine(pen: Pen, line: Point[]) {
  const { width, height } = pen.canvas;
  pen.beginPath();
  line.forEach(([x, y], place) =>
    place ? pen.lineTo(x * width, y * height) : pen.moveTo(x * width, y * height),
  );
  const [first] = line;
  if (first && line.length === 1) pen.lineTo(first[0] * width + 0.1, first[1] * height);
  pen.stroke();
}

function drawNumber(pen: Pen, { x, y }: Mark, number: number, unit: number) {
  const [left, top] = [x * pen.canvas.width, y * pen.canvas.height];
  pen.beginPath();
  pen.arc(left, top, unit * 2, 0, FULL_TURN);
  pen.fillStyle = '#d81b7a';
  pen.fill();
  pen.lineWidth = unit * 0.4;
  pen.strokeStyle = '#fff';
  pen.stroke();
  pen.fillStyle = '#fff';
  pen.font = `600 ${unit * 2.2}px system-ui`;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillText(String(number), left, top);
}

export async function markedCopy(address: string, marks: Mark[]) {
  const picture = await loadPicture(address);
  const width = picture.naturalWidth || 1024;
  const height = picture.naturalHeight || 1024;
  const scale = Math.min(1, LONGEST_SIDE / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const pen = canvas.getContext('2d');
  if (!pen) throw new Error('The marks could not be saved.');
  const unit = Math.max(canvas.width, canvas.height) / 100;
  pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
  pen.lineCap = pen.lineJoin = 'round';
  pen.strokeStyle = '#ff2d96';
  pen.lineWidth = unit * 0.6;
  marks.flatMap(({ lines }) => lines).forEach(line => drawLine(pen, line));
  marks.forEach((mark, place) => drawNumber(pen, mark, place + 1, unit));
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      copy => (copy ? resolve(copy) : reject(new Error('The marks could not be saved.'))),
      'image/png',
    ),
  );
}
