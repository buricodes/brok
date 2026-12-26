import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { pageExportSchema, type Page, type Pages } from '@shared/pages.ts';
import { callBrok } from '@/lib/api.ts';
import { doneSchema, wordsOf } from '@/lib/saving.ts';
import type { MessageToFrame } from './frameMessages.ts';
import type { Question } from './ViewerFooter.tsx';

interface PageActions {
  ask: (question: Question) => void;
  post: (message: MessageToFrame) => void;
  onSaid: (words: string) => void;
}

export function usePageActions({ id, title: before }: Page, { ask, post, onSaid }: PageActions) {
  const queries = useQueryClient();
  const [isSaving, setIsSaving] = useState(false);

  const change = (part: Partial<Page>) =>
    queries.setQueryData<Pages>(
      ['pages'],
      pages => pages && { list: pages.list.map(page => (page.id === id ? { ...page, ...part } : page)) },
    );

  async function savePdf() {
    if (isSaving) return;
    setIsSaving(true);
    try {
      const { said, path } = await callBrok('page-export', { id, as: 'pdf' }, pageExportSchema);
      onSaid(said);
      callBrok('reveal', { path }, doneSchema).catch(() => undefined);
    } catch (problem) {
      onSaid(wordsOf(problem));
    }
    setIsSaving(false);
  }

  async function rename(title: string) {
    if (!title || title === before) return;
    change({ title });
    await callBrok('page-name', { id, title }, doneSchema).catch(problem => onSaid(wordsOf(problem)));
  }

  async function turnLight(isLight: boolean) {
    const show = (on: boolean) => {
      post({ type: 'light', on });
      change({ isLight: on });
    };
    show(isLight);
    try {
      await callBrok('page-light', { id, isLight }, doneSchema);
    } catch (problem) {
      show(!isLight);
      onSaid(wordsOf(problem));
    }
  }

  async function goBackTo(version: number) {
    try {
      await callBrok('page-back', { id, v: version }, doneSchema);
      onSaid('Back to the earlier version');
    } catch (problem) {
      onSaid(wordsOf(problem));
    }
  }

  const askToDelete = () =>
    ask({
      title: `Delete “${before}”?`,
      text: 'The page, its earlier versions and what you ticked or typed in it are gone for good.',
      yes: 'Delete page',
      no: 'Keep it',
      run: async () => {
        await callBrok('page-remove', { id }, doneSchema);
        onSaid('Page deleted');
      },
    });

  return { isSaving, savePdf, rename, turnLight, goBackTo, askToDelete };
}
