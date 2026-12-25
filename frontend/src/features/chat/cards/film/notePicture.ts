import { fileAddress } from '@/lib/fileAddress.ts';
import type { FilmNote } from './FilmView.ts';

const DOT = { radius: 20, fill: '#ff2d96', edge: '#fff', edgeWidth: 5, font: '700 22px system-ui' };
const QUALITY = 0.88;

function stillOf(file: string, at: number) {
  const video = Object.assign(document.createElement('video'), { muted: true, preload: 'auto' });
  return new Promise<HTMLVideoElement>((resolve, reject) => {
    video.onseeked = () => resolve(video);
    video.onerror = () => reject(new Error('The film could not be read.'));
    video.onloadeddata = () => (video.currentTime = Math.max(0.001, at));
    video.src = fileAddress(file);
  });
}

function drawDot(pen: CanvasRenderingContext2D, x: number, y: number, words: string) {
  pen.beginPath();
  pen.arc(x, y, DOT.radius, 0, Math.PI * 2);
  Object.assign(pen, { fillStyle: DOT.fill, strokeStyle: DOT.edge, lineWidth: DOT.edgeWidth });
  pen.fill();
  pen.stroke();
  Object.assign(pen, { fillStyle: DOT.edge, font: DOT.font, textAlign: 'center', textBaseline: 'middle' });
  pen.fillText(words, x, y + 1);
}

export async function pictureOfNote(file: string, note: FilmNote, number: number) {
  const video = await stillOf(file, note.at);
  const size = { width: video.videoWidth, height: video.videoHeight };
  const canvas = Object.assign(document.createElement('canvas'), size);
  const pen = canvas.getContext('2d');
  if (!pen) throw new Error('The film could not be read.');
  pen.drawImage(video, 0, 0);
  drawDot(pen, note.x * size.width, note.y * size.height, String(number));
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      picture => (picture ? resolve(picture) : reject(new Error('The film could not be read.'))),
      'image/jpeg',
      QUALITY,
    ),
  );
}
