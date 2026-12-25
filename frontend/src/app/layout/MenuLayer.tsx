import { useEffect, useLayoutEffect, useRef } from 'react';
import { cn } from '@/lib/cn.ts';
import { useStore } from '@/lib/Store.ts';
import { menuStore } from '../state/menu.ts';
import { placeBeside } from './placeBeside.ts';

function useOutsidePress() {
  useEffect(() => {
    function press({ target }: MouseEvent) {
      if (!(target instanceof Element) || !menuStore.state.isOpen) return;
      const menu = document.getElementById('menu');
      const isInMenu = menu?.contains(target);
      if (isInMenu && !target.closest('button, a')) return;
      if (menuStore.state.anchor?.contains(target)) return;
      menuStore.close();
    }
    document.addEventListener('click', press, true);
    return () => document.removeEventListener('click', press, true);
  }, []);
}

export function MenuLayer() {
  const { anchor, content, side, isOpen } = useStore(menuStore);
  const menu = useRef<HTMLDivElement>(null);
  useOutsidePress();
  useLayoutEffect(() => {
    const element = menu.current;
    if (!isOpen || !anchor || !element) return;
    const place = () => placeBeside(element, anchor, side);
    place();
    const watcher = new ResizeObserver(place);
    watcher.observe(element);
    return () => watcher.disconnect();
  }, [anchor, content, side, isOpen]);
  return (
    <div id="menu" ref={menu} className={cn('window-menu', isOpen && 'menu-shown')}>
      {content}
    </div>
  );
}
