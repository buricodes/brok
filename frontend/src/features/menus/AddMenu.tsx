import { MenuRow } from './Menu.tsx';

interface AddMenuProps {
  onAddFiles: () => void;
  onAddFolder?: () => void;
  onPointAt: () => void;
  onShowArea: () => void;
}

export const AddMenu = ({ onAddFiles, onAddFolder, onPointAt, onShowArea }: AddMenuProps) => (
  <>
    <MenuRow icon="file" onClick={onAddFiles}>
      Add files
    </MenuRow>
    {onAddFolder && (
      <MenuRow icon="folder" onClick={onAddFolder}>
        Add a folder
      </MenuRow>
    )}
    <MenuRow icon="point" onClick={onPointAt}>
      Point at something
    </MenuRow>
    <MenuRow icon="area" onClick={onShowArea}>
      Show part of the screen
    </MenuRow>
  </>
);
