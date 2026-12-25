import type { ReactNode } from 'react';
import { Tick } from './scenes.tsx';

const WAITING = [1, 2, 3, 4, 5, 6];

const Sheet = ({ children }: { children: ReactNode }) => (
  <>
    <path className="p" d="M4 1.5h18l10 10V38a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V3.5a2 2 0 0 1 2-2z" />
    <path className="l" d="M22 1.5v7a3 3 0 0 0 3 3h7" />
    {children}
  </>
);
const Screen = ({ children }: { children: ReactNode }) => (
  <>
    <rect className="p" x="1.5" y="6" width="31" height="30" rx="4" />
    {children}
  </>
);
const Accent = ({ line }: { line: string }) => <path className="a" d={line} />;
const Line = ({ line }: { line: string }) => <path className="l" d={line} />;

function Thing({ kind }: { kind: string }) {
  switch (kind) {
    case 'plan':
      return (
        <Sheet>
          <Accent line="M8 19l1.5 1.5 2.5-3M8 27l1.5 1.5 2.5-3" />
          <Line line="M16 19h10M16 27h10" />
        </Sheet>
      );
    case 'run':
      return (
        <Screen>
          <Accent line="M8 15l5 5-5 5" />
          <Line line="M16 26h9" />
        </Screen>
      );
    case 'media':
      return (
        <Screen>
          <circle className="a" cx="11" cy="15" r="2.5" />
          <Line line="M3 31l9-8 6 5 5-4 8 7" />
        </Screen>
      );
    case 'mail':
      return (
        <>
          <rect className="p" x="1.5" y="10" width="31" height="24" rx="4" />
          <Accent line="M4 13l13 10 13-10" />
        </>
      );
    case 'build':
      return (
        <>
          <path className="p" d="M17 6l14 7.5v16L17 37 3 29.5v-16z" />
          <Accent line="M3 13.5L17 21l14-7.5" />
          <Line line="M17 21v16" />
        </>
      );
    default:
      return (
        <Sheet>
          <Line line="M8 19h18M8 25h18M8 31h11" />
        </Sheet>
      );
  }
}

const Picture = ({ kind }: { kind: string }) => (
  <svg viewBox="0 0 34 42">
    <Thing kind={kind} />
  </svg>
);

export const WaitingLine = ({ kind }: { kind: string }) => (
  <>
    <span className="wk-crumbs">
      <i />
      <i />
      <i />
      <i />
    </span>
    <div className="wk-line">
      <span className="wk-item wk-next">
        <Picture kind={kind} />
        <i />
        <b>
          <Tick />
        </b>
      </span>
      {WAITING.map(place => (
        <span key={place} className="wk-item">
          <Picture kind={kind} />
        </span>
      ))}
    </div>
  </>
);
