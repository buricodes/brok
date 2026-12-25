import { MenuLine, MenuRow } from './Menu.tsx';

const HINTS: Record<string, string> = {
  opus: 'smartest',
  sonnet: 'balanced',
  haiku: 'fastest, lightest',
};

interface ModelMenuProps {
  botName: string;
  models: Record<string, string>;
  chosen: string;
  other: { name: string; where: string };
  onChoose: (model: string) => void;
  onMore: () => void;
}

export const ModelMenu = ({ botName, models, chosen, other, onChoose, onMore }: ModelMenuProps) => (
  <>
    <div className="px-10 py-4 text-label leading-22 text-text-quiet">{`Model for ${botName}`}</div>
    {!chosen && (
      <MenuRow onClick={onMore} isChosen aside={<span>{other.where}</span>}>
        {other.name}
      </MenuRow>
    )}
    {Object.entries(models).map(([model, name]) => (
      <MenuRow
        key={model}
        onClick={() => onChoose(model)}
        isChosen={chosen === model}
        aside={<span>{HINTS[model]}</span>}
      >
        {name}
      </MenuRow>
    ))}
    <MenuLine />
    <MenuRow onClick={onMore}>More models…</MenuRow>
  </>
);
