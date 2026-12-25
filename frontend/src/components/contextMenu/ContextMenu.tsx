import { useState } from 'react';
import { useStore } from '@/lib/Store.ts';
import { contextMenus, type OpenedMenu } from './ContextMenus.ts';
import { MenuDesk } from './MenuDesk.ts';
import { LeavingPage, MenuPage, rowIdOf } from './MenuPage.tsx';
import { useMenuLife } from './useMenuLife.ts';

export function ContextMenuLayer() {
  return useStore(contextMenus).map(menu => <ContextMenu key={menu.id} menu={menu} />);
}

function ContextMenu({ menu }: { menu: OpenedMenu }) {
  const { id, request, wayOut } = menu;
  const [desk] = useState(() => new MenuDesk(request, () => contextMenus.close()));
  const { page, oldPage, hot } = useStore(desk);
  const { root, inner, box } = useMenuLife(menu, desk);
  return (
    <div
      ref={root}
      role="menu"
      tabIndex={-1}
      aria-label={request.title || 'Menu'}
      aria-activedescendant={hot >= 0 ? rowIdOf(id, hot) : undefined}
      onKeyDown={event => desk.press(event.nativeEvent)}
      onContextMenu={event => {
        event.preventDefault();
        event.stopPropagation();
      }}
      data-context-menu=""
      className={wayOut ? 'context-menu pointer-events-none' : 'context-menu'}
    >
      <div ref={inner} className="relative">
        {request.face && (
          <span data-peek="" aria-hidden="true" className="context-menu-peek">
            {request.face}
          </span>
        )}
        <div ref={box} className="context-menu-box">
          {oldPage && <LeavingPage key={oldPage.key} page={oldPage} />}
          <MenuPage key={page.key} menuId={id} page={page} desk={desk} />
        </div>
      </div>
    </div>
  );
}
