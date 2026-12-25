import { MenuLine, MenuRow } from './Menu.tsx';

interface BotMenuProps {
  name: string;
  isRoom: boolean;
  onComputer: () => void;
  onTasks: () => void;
  onRoutines: () => void;
  onAbout: () => void;
  onFresh: () => void;
}

export const BotMenu = (props: BotMenuProps) => (
  <>
    {!props.isRoom && (
      <MenuRow icon="screen" onClick={props.onComputer}>
        Open computer
      </MenuRow>
    )}
    <MenuRow icon="tasks" onClick={props.onTasks}>
      Tasks
    </MenuRow>
    {!props.isRoom && (
      <MenuRow icon="clock" onClick={props.onRoutines}>
        Routines
      </MenuRow>
    )}
    <MenuRow icon="info" onClick={props.onAbout}>{`About ${props.name}`}</MenuRow>
    <MenuLine />
    <MenuRow icon="fresh" onClick={props.onFresh}>
      New conversation
    </MenuRow>
  </>
);
