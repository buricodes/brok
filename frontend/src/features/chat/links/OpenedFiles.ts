import { Store } from '@/lib/Store.ts';

class OpenedFiles extends Store<ReadonlySet<string>> {
  toggle(link: string) {
    const opened = new Set(this.state);
    if (!opened.delete(link)) opened.add(link);
    this.set(opened);
  }
}

export const openedFiles = new OpenedFiles(new Set());
