import { useId, type CSSProperties } from 'react';

interface ColorDotsProps<Name extends string> {
  title: string;
  names: readonly Name[];
  colors: Record<Name, string>;
  chosen: Name;
  onChoose: (name: Name) => void;
}

export function ColorDots<Name extends string>(props: ColorDotsProps<Name>) {
  const { title, names, colors, chosen, onChoose } = props;
  const id = useId();
  return (
    <div role="group" aria-labelledby={id}>
      <h3 id={id} className="m-0 text-small font-normal text-dim">
        {title}
      </h3>
      <div className="mt-6 -ms-5 flex gap-1">
        {names.map(name => (
          <button
            key={name}
            type="button"
            title={name.charAt(0).toUpperCase() + name.slice(1)}
            aria-label={`${title}: ${name}`}
            aria-pressed={name === chosen}
            onClick={() => onChoose(name)}
            style={{ '--dot': colors[name] } as CSSProperties}
            className="group/dot grid size-34 place-items-center rounded-half"
          >
            <i className="look-dot-motion size-24 rounded-half bg-(--dot) group-active/dot:scale-90 group-aria-pressed/dot:shadow-chosen-color" />
          </button>
        ))}
      </div>
    </div>
  );
}
