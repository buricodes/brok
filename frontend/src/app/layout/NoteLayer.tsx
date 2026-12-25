import { cn } from '@/lib/cn.ts';
import { useStore } from '@/lib/Store.ts';
import { noteStore } from '../state/note.ts';

export function NoteLayer() {
  const { words, isShown } = useStore(noteStore);
  return (
    <div id="toast" role="status" className={cn('window-note', isShown && 'note-shown')}>
      {words}
    </div>
  );
}
