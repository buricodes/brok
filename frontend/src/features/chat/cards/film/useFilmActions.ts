import { filmOpenedSchema, filmSavedSchema, type ReadyFilm } from '@shared/film.ts';
import { callBrok } from '@/lib/api.ts';
import { wordsOf } from '@/lib/saving.ts';
import type { ChatAround } from '../../chat.ts';
import { focusNote, type FilmView } from './FilmView.ts';
import { sendNotes } from './sendNotes.ts';

export function useFilmActions(rowId: string, film: ReadyFilm, view: FilmView, around: ChatAround) {
  const { bot, tools } = around;
  const which = { agentId: bot.id, id: rowId };

  async function open() {
    const { asleep } = await callBrok('film-open', which, filmOpenedSchema);
    if (asleep) tools.note(`The page is not running. Ask ${bot.name} to start it.`);
  }

  async function save() {
    const { said } = await callBrok('film-save', which, filmSavedSchema);
    tools.note(said);
  }

  async function send() {
    if (view.state.isSending) return;
    const written = view.state.notes.filter(note => note.text.trim());
    if (!written.length) {
      const [first] = view.state.notes;
      tools.note(first ? 'Write what should change first' : 'Click a spot in the film first');
      return focusNote(first);
    }
    view.change({ isSending: true });
    try {
      await sendNotes(film, bot.id, written);
      view.change({ mode: 'sent', notes: [] });
    } finally {
      view.change({ isSending: false });
    }
  }

  const attempt = (action: () => Promise<void>) => () =>
    void action().catch(problem => tools.note(wordsOf(problem)));
  return { open: attempt(open), save: attempt(save), send: attempt(send) };
}
