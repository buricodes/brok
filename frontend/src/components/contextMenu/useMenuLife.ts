import { useEffect, useEffectEvent, useLayoutEffect, useRef, type RefObject } from 'react';
import { useStore } from '@/lib/Store.ts';
import { contextMenus, type OpenedMenu } from './ContextMenus.ts';
import type { MenuDesk } from './MenuDesk.ts';
import { enterMenu, leaveMenu, partsOf, showChosen, throwSparks, turnPage } from './motion.ts';
import { leanFrom, placeMenu, type Lean } from './place.ts';

const SWALLOW_MS = 400;
const RIGHT_BUTTON = 2;

const stopEvent = (event: Event) => {
  event.preventDefault();
  event.stopPropagation();
};
function swallowNextClick() {
  addEventListener('click', stopEvent, { capture: true, once: true });
  setTimeout(() => removeEventListener('click', stopEvent, true), SWALLOW_MS);
}

function useMenuPlace({ request }: OpenedMenu, desk: MenuDesk) {
  const root = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const lean = useRef<Lean>(null);
  const height = useRef(0);
  const { page } = useStore(desk);

  const settle = useEffectEvent(() => {
    if (!root.current || !inner.current || !box.current) return;
    const isFirst = !lean.current;
    lean.current ??= leanFrom(request, inner.current.offsetHeight);
    placeMenu(root.current, inner.current, request, lean.current, !!request.face);
    if (isFirst) enterMenu(inner.current, box.current, request, lean.current);
    else turnPage(box.current, height.current, page.way, desk.dropOldPage);
    height.current = box.current.offsetHeight;
  });
  useLayoutEffect(() => settle(), [page.key]);
  return { root, inner, box };
}

function useChoice({ request }: OpenedMenu, desk: MenuDesk, box: RefObject<HTMLDivElement | null>) {
  const { chosen, page } = useStore(desk);
  const carryOut = useEffectEvent(() => {
    const item = page.items[chosen];
    const row = box.current && partsOf(box.current)[chosen];
    if (!item || !row || !box.current) return;
    throwSparks(row, !!item.risky);
    setTimeout(
      () => {
        contextMenus.close('chosen');
        Promise.resolve()
          .then(() => item.run?.())
          .catch((problem: unknown) => request.onError?.(problem));
      },
      showChosen(box.current, chosen),
    );
  });
  useEffect(() => {
    if (chosen >= 0) carryOut();
  }, [chosen]);
}

export function useMenuLife(menu: OpenedMenu, desk: MenuDesk) {
  const { id, from, wayOut } = menu;
  const places = useMenuPlace(menu, desk);
  const { root, inner, box } = places;
  useChoice(menu, desk, box);

  useLayoutEffect(() => {
    const element = root.current;
    if (!element) return;
    element.focus({ preventScroll: true });
    return contextMenus.hold(id, element);
  }, [id, root]);

  useEffect(() => {
    if (wayOut) return;
    const leave = () => contextMenus.close();
    function pressOutside(event: PointerEvent) {
      if (event.target instanceof Node && root.current?.contains(event.target)) return;
      if (event.button !== RIGHT_BUTTON) {
        stopEvent(event);
        swallowNextClick();
      }
      leave();
    }
    addEventListener('pointerdown', pressOutside, true);
    addEventListener('blur', leave);
    addEventListener('resize', leave);
    return () => {
      removeEventListener('pointerdown', pressOutside, true);
      removeEventListener('blur', leave);
      removeEventListener('resize', leave);
    };
  }, [wayOut, root]);

  useLayoutEffect(() => {
    if (!wayOut || !inner.current) return;
    const hadFocus = root.current?.contains(document.activeElement);
    if (hadFocus && wayOut !== 'replaced' && from instanceof HTMLElement) from.focus({ preventScroll: true });
    const remove = () => contextMenus.remove(id);
    void leaveMenu(inner.current, wayOut).then(remove, remove);
  }, [wayOut, id, from, root, inner]);
  return places;
}
