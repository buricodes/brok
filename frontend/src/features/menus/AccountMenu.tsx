import { MenuIcon, MenuLine, MenuRow } from './Menu.tsx';

export interface AccountNews {
  name: string;
  percent: number;
  left: number;
}

interface AccountMenuProps {
  news: AccountNews;
  onFinishSetUp: () => void;
  onMobile: () => void;
  onSettings: (page: string) => void;
}

export function AccountMenu({ news, onFinishSetUp, onMobile, onSettings }: AccountMenuProps) {
  return (
    <>
      <AccountRow {...news} />
      <MenuRow
        icon="check"
        onClick={onFinishSetUp}
        hidden={!news.left}
        aside={<span className="ms-auto text-tail-left text-text-quiet">{`${news.left} left`}</span>}
      >
        Finish setting up
      </MenuRow>
      <MenuRow icon="phone" onClick={onMobile}>
        Get Brok for mobile
      </MenuRow>
      <MenuRow icon="gear" onClick={() => onSettings('general')}>
        Settings
      </MenuRow>
      <MenuLine />
      <MenuRow icon="user" onClick={() => onSettings('keys')}>
        Add account
      </MenuRow>
    </>
  );
}

const AccountRow = ({ name, percent }: AccountNews) => (
  <div className="mb-4 flex items-center gap-10 rounded-button bg-fill-faint px-10 py-8 text-control leading-22 *:[svg]:size-15">
    <MenuIcon name="gauge" />
    <span className="min-w-0 flex-1 truncate">{name}</span>
    {percent > 0 && <span className="whitespace-nowrap text-text-quiet">{`${percent}% used`}</span>}
  </div>
);
