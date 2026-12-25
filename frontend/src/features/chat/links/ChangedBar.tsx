interface ChangedBarProps {
  added: number;
  removed: number;
}

const PART = 'min-w-2 origin-left animate-bar-grow rounded-mark motion-reduce:animate-none';

export const ChangedBar = ({ added, removed }: ChangedBarProps) => (
  <div aria-hidden="true" className="mt-13 mb-9 flex h-8 max-w-440 gap-3">
    <i className={`${PART} bg-level-free`} style={{ flex: added }} />
    <i className={`${PART} bg-level-never [animation-delay:120ms]`} style={{ flex: removed }} />
  </div>
);
