import { useQuery, useQueryClient } from '@tanstack/react-query';
import { addedKeySchema, mediaSchema } from '@shared/keys.ts';
import { callBrok, getFromBrok, postToBrok } from '@/lib/api.ts';
import { doneSchema } from '@/lib/saving.ts';
import { KEYS } from '../useKeyServices.ts';

const MEDIA = ['media'];
export type MediaKind = 'image' | 'video';

export const useMedia = () =>
  useQuery({ queryKey: MEDIA, queryFn: () => getFromBrok('/brok/media', mediaSchema) });

export function useKeyChanges() {
  const queries = useQueryClient();
  const reload = () => {
    void queries.invalidateQueries({ queryKey: KEYS });
    void queries.invalidateQueries({ queryKey: MEDIA });
  };
  return {
    reload,
    add: (key: string, service: string) => callBrok('key-add', { key, service }, addedKeySchema),
    async remove(id: string) {
      await callBrok('key-remove', { id }, doneSchema);
      reload();
    },
    async makeWith(kind: MediaKind, service: string) {
      await postToBrok('/brok/media/set', { [kind]: service }, doneSchema);
      reload();
    },
    async chooseModel(service: string, kind: MediaKind, model: string) {
      const input = { models: { [`${service}.${kind}`]: model.trim() } };
      const media = await postToBrok('/brok/media/set', input, mediaSchema);
      queries.setQueryData(MEDIA, media);
      return media.providers.find(({ id }) => id === service)?.[`${kind}Model`] ?? model;
    },
  };
}
export type KeyChanges = ReturnType<typeof useKeyChanges>;
