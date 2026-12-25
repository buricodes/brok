import { CardButton } from '../card/CardButton.tsx';
import { IconButton } from '../parts/Button.tsx';
import { OpenIcon } from '../parts/icons.tsx';
import { PanelHead } from '../parts/PanelHead.tsx';
import { Dot } from '../parts/signs.tsx';
import { openApp } from '../state/actions.ts';
import { useNotch } from '../state/useNotch.ts';

export function OpenHead() {
  const { working } = useNotch().news;
  return (
    <PanelHead title="Brok">
      <span className="ear gap-10 font-medium text-soft">
        {working.length > 0 && (
          <span className="flex items-center gap-6">
            <Dot color="#2FD27A" />
            {working.length} working
          </span>
        )}
        <CardButton />
        <IconButton title="Open Brok" onPress={() => openApp()}>
          <OpenIcon />
        </IconButton>
      </span>
    </PanelHead>
  );
}
