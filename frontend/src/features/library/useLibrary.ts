import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { libraryFoundSchema, libraryPinsSchema, librarySchema, type Library } from '@shared/library.ts';
import { callBrok } from '@/lib/api.ts';

const LIBRARY = ['library'];
const TYPING_PAUSE = 180;

export const useLibrary = () =>
  useQuery({
    queryKey: LIBRARY,
    queryFn: () => callBrok('library', { fresh: true }, librarySchema),
    staleTime: 0,
  });

export function usePin(onProblem: (problem: string) => void) {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: (pin: { id: string; on: boolean }) => callBrok('library-pin', pin, libraryPinsSchema),
    onSuccess: ({ pins }) =>
      queries.setQueryData<Library>(LIBRARY, library => library && { ...library, pins }),
    onError: problem => onProblem(problem.message),
  });
}

export function useFoundInside(words: string) {
  const [asked, setAsked] = useState('');
  useEffect(() => {
    const pause = setTimeout(() => setAsked(words), TYPING_PAUSE);
    return () => clearTimeout(pause);
  }, [words]);
  const { data } = useQuery({
    queryKey: ['library-find', asked],
    queryFn: () => callBrok('library-find', { q: asked }, libraryFoundSchema),
    enabled: !!asked && asked === words,
    gcTime: 0,
  });
  return asked === words ? data?.ids : undefined;
}
