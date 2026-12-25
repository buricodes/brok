import { Store } from '@/lib/Store.ts';

export const MOST_NOTES = 3;

export interface FilmNote {
  id: string;
  x: number;
  y: number;
  at: number;
  text: string;
}

export interface FilmViewState {
  seconds: number;
  isPlaying: boolean;
  mode: 'watch' | 'point' | 'sent';
  notes: FilmNote[];
  isSending: boolean;
  isGone: boolean;
  hasPicture: boolean;
}

const START: FilmViewState = {
  seconds: 0,
  isPlaying: false,
  mode: 'watch',
  notes: [],
  isSending: false,
  isGone: false,
  hasPicture: false,
};

export class FilmView extends Store<FilmViewState> {
  constructor() {
    super(START);
  }

  change(change: Partial<FilmViewState>) {
    this.set({ ...this.state, ...change });
  }
  write(id: string, text: string) {
    this.change({ notes: this.state.notes.map(note => (note.id === id ? { ...note, text } : note)) });
  }
  drop(id: string) {
    this.change({ notes: this.state.notes.filter(note => note.id !== id) });
  }
}

const views = new Map<string, FilmView>();

export function filmViewOf(rowId: string) {
  const known = views.get(rowId);
  if (known) return known;
  const view = new FilmView();
  views.set(rowId, view);
  return view;
}

export const fieldOf = (note: FilmNote) => `film-note-${note.id}`;
export const focusNote = (note?: FilmNote) => note && document.getElementById(fieldOf(note))?.focus();
