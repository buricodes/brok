import type { ReadyFilm } from '@shared/film.ts';
import { callBrok } from '@/lib/api.ts';
import { doneSchema } from '@/lib/saving.ts';
import { uploadFile } from '@/lib/uploadFile.ts';
import type { FilmNote } from './FilmView.ts';
import { clockText, partAt } from './filmTimes.ts';
import { pictureOfNote } from './notePicture.ts';

const percent = (share: number) => `${Math.round(share * 100)}%`;

export function messageAbout(film: ReadyFilm, notes: FilmNote[]) {
  const lines = notes.map(
    (note, place) => `${place + 1}. ${film.parts[partAt(film, note.at)]?.title}: ${note.text.trim()}`,
  );
  const spots = notes
    .map(
      (note, place) =>
        `${place + 1} at ${clockText(note.at)}, ${percent(note.x)} from the left and ${percent(note.y)} from the top`,
    )
    .join('; ');
  const tail = `(Film notes: this is about your film “${film.title}” of ${film.open.url || film.open.path}. The attached pictures show the moments with my numbers in pink: ${spots}. Change it, then film it again with film_demo and the same title.)`;
  return `${lines.join('\n')}\n\n${tail}`;
}

export async function sendNotes(film: ReadyFilm, botId: string, notes: FilmNote[]) {
  const attachments = [];
  for (const [place, note] of notes.entries()) {
    const name = `Spot ${place + 1}.jpg`;
    const picture = new File([await pictureOfNote(film.file, note, place + 1)], name);
    const { path } = await uploadFile(botId, picture, 'The picture could not be added. Try again.');
    attachments.push({ path, name });
  }
  await callBrok('send', { agentId: botId, text: messageAbout(film, notes), attachments }, doneSchema);
}
