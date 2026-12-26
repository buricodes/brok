import { loadPicture } from '../markup/loadPicture.ts';

const LONGEST_SIDE = 1400;
const USUAL_SIDE = 1024;
const QUALITY = 0.82;

export async function photoCopy(address: string) {
  const picture = await loadPicture(address);
  const width = picture.naturalWidth || USUAL_SIDE;
  const height = picture.naturalHeight || USUAL_SIDE;
  const scale = Math.min(1, LONGEST_SIDE / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const pen = canvas.getContext('2d');
  if (!pen) throw new Error('That picture could not be opened.');
  pen.fillStyle = '#fff';
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', QUALITY);
}
