import type { ReactNode } from 'react';
import type { Page } from '@shared/pages.ts';
import type { MenuActions } from '@/features/pages/index.ts';
import { menuStore } from '../state/menu.ts';
import { attempt, note } from '../state/note.ts';
import { sidePanel } from '../state/sidePanel.ts';
import { openPageBeside, openPageLarge, openPlace } from './places.ts';

const DRAWINGS = {
  open: 'M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7',
  beside: 'M4 5h16v14H4zM13 5v14',
  fresh: 'M20 11a8 8 0 1 0-2 6M20 5v6h-6',
  name: 'm4 20 1-4L16 5l3 3L8 19z',
  past: 'M4 12a8 8 0 1 0 2.5-5.8L4 8.500M4 4v4.500h4.500M12 8v4.500l3 1.500',
  pdf: 'M12 4v11M7.500 11l4.500 4.500L16.500 11M5 20h14',
  bin: 'M5 7h14M10 7V4.500h4V7M7 7l1 12.500h8L17 7',
};

interface MenuButtonProps {
  icon: keyof typeof DRAWINGS;
  onClick: () => void;
  children: ReactNode;
}
const MenuButton = ({ icon, onClick, children }: MenuButtonProps) => (
  <button type="button" onClick={onClick}>
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={DRAWINGS[icon]} />
    </svg>
    {children}
  </button>
);

const goTo = (open: (id: string) => Promise<unknown>, id: string) => () => void attempt(() => open(id));

const PageMenu = ({ page, actions, isFull }: { page: Page; actions: MenuActions; isFull: boolean }) => (
  <>
    {isFull ? (
      <MenuButton icon="beside" onClick={goTo(openPageBeside, page.id)}>
        Open beside the chat
      </MenuButton>
    ) : (
      <MenuButton icon="open" onClick={goTo(openPageLarge, page.id)}>
        Open large
      </MenuButton>
    )}
    {page.sources.length > 0 && (
      <MenuButton icon="fresh" onClick={actions.fresh}>
        Read again now
      </MenuButton>
    )}
    {!isFull && (
      <MenuButton icon="pdf" onClick={actions.pdf}>
        Save as a PDF
      </MenuButton>
    )}
    <MenuButton icon="name" onClick={actions.name}>
      Rename
    </MenuButton>
    {page.versions.length > 1 && (
      <MenuButton icon="past" onClick={actions.past}>
        Earlier versions
      </MenuButton>
    )}
    <hr />
    <MenuButton icon="bin" onClick={actions.bin}>
      Delete page
    </MenuButton>
  </>
);

const timeOf = (at: number) =>
  new Date(at).toLocaleString('en-GB', {
    ...{ weekday: 'short', day: 'numeric', month: 'short' },
    ...{ hour: '2-digit', minute: '2-digit' },
  });

const Versions = ({ page, onChosen }: { page: Page; onChosen: (version: number) => void }) => (
  <div className="max-h-340 w-280 overflow-auto">
    {page.versions.map(({ v, at, what }, place) => (
      <button key={v} type="button" disabled={!place} onClick={() => onChosen(v)} className="menu-version">
        <span className="block truncate">{what}</span>
        <small className="block text-label leading-22 text-dim">
          {place ? timeOf(at) : 'The one you see'}
        </small>
      </button>
    ))}
  </div>
);

export const pageViewerActions = (isFull: boolean) => ({
  onBack: () => openPlace('pages'),
  onClose: sidePanel.close,
  onMenu: (button: HTMLElement, page: Page, actions: MenuActions) =>
    menuStore.open(button, <PageMenu page={page} actions={actions} isFull={isFull} />, 'right'),
  onVersions: (button: HTMLElement, page: Page, onChosen: (version: number) => void) =>
    menuStore.open(button, <Versions page={page} onChosen={onChosen} />, 'right'),
  onSaid: note,
});

const FORMATS = [
  { format: 'pdf', name: 'PDF', about: 'To send or print' },
  { format: 'pptx', name: 'PowerPoint', about: 'Text stays editable' },
  { format: 'png', name: 'Pictures', about: 'One for each slide' },
];

export const chooseFormat = (button: HTMLElement, onChosen: (format: string) => void) =>
  menuStore.open(
    button,
    FORMATS.map(({ format, name, about }) => (
      <button key={format} type="button" onClick={() => onChosen(format)} className="menu-format">
        {name}
        <small className="ms-auto font-normal text-axis">{about}</small>
      </button>
    )),
    'right',
  );
