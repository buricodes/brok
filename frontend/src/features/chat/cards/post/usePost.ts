import type { PostItem } from '@shared/postCard.ts';
import { openOutside } from '@/lib/openOutside.ts';
import { useStore } from '@/lib/Store.ts';
import { usePresses } from '../shared/usePresses.ts';
import { PostDesk, type PostPlace } from './PostDesk.ts';
import type { TimeName } from './postTimes.ts';

const ASKS_BROK = {
  on: (desk: PostDesk) => desk.turnOn(),
  short: (desk: PostDesk) => desk.shorten(),
  long: (desk: PostDesk) => desk.allowLong(),
  alone: (desk: PostDesk) => desk.change('x-alone'),
  anyway: (desk: PostDesk) => desk.change('x-anyway'),
  undo: (desk: PostDesk) => desk.undo(),
  skip: (desk: PostDesk) => desk.skip(),
  more: (desk: PostDesk) => desk.addPost(),
  send: (desk: PostDesk) => desk.send(),
  ask: (desk: PostDesk) => desk.askForChange(),
};
const ONLY_HERE = {
  no: (desk: PostDesk) => desk.notNow(),
  again: (desk: PostDesk) => desk.kept.show({ isPastFault: true }),
  copy: (desk: PostDesk) => desk.copy(),
  show: (desk: PostDesk) => openOutside(desk.item.to?.url),
  see: (desk: PostDesk) => openOutside(desk.item.url),
  mine: (desk: PostDesk) => desk.checkOnX(),
  late: (desk: PostDesk) => desk.toggleLater(),
};

export type PressName = keyof typeof ASKS_BROK | keyof typeof ONLY_HERE;

export function usePost(saved: PostItem, place: PostPlace) {
  const desk = new PostDesk(saved, place);
  const { kept } = desk;
  const state = useStore(kept);
  const { press, attempt, isBusy } = usePresses(place.around.tools.note);

  return {
    item: desk.item,
    state,
    isBusy,
    press: (name: PressName) =>
      name in ASKS_BROK
        ? press(name, () => ASKS_BROK[name as keyof typeof ASKS_BROK](desk))
        : attempt(() => ONLY_HERE[name as keyof typeof ONLY_HERE](desk)),
    write: (post: string, text: string) => desk.write(post, text),
    play: (path: string) => kept.show({ playing: path }),
    toggleClips: (post: string) => kept.show({ choosingFor: state.choosingFor === post ? '' : post }),
    chooseTime: (time: TimeName) => kept.show({ time }),
    chooseOwnTime: (ownTime: string) => kept.show({ ownTime }),
    chooseClip: (post: string, path: string) =>
      press(`clip ${post} ${path}`, () => desk.chooseClip(post, path)),
    removeClip: (post: string) => press(`remove clip ${post}`, () => desk.change('x-clip', post)),
    dropClip: (path: string) => press(`drop clip ${path}`, () => desk.dropClip(path)),
    removePost: (post: string) => press(`remove ${post}`, () => desk.change('x-less', post)),
    addFile: (post: string) => attempt(() => desk.addFile(post)),
  };
}

export type PostTools = ReturnType<typeof usePost>;
