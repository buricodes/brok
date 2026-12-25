import type { CSSProperties } from 'react';

const upTo = (count: number) => Array.from({ length: count }, (_, place) => place);
const at = (place: number) => ({ '--n': place }) as CSSProperties;

export const ThinkScene = () => (
  <div className="wk-dots">
    <i />
    <i />
    <i />
  </div>
);

export const CodeScene = () => (
  <div className="wk-window wk-code">
    {upTo(4).map(line => (
      <span key={line} className="ln" style={at(line)}>
        <i />
        <i />
        <i />
      </span>
    ))}
  </div>
);

export const WebScene = () => (
  <>
    <div className="wk-window wk-web">
      <span className="tabs">
        <i />
        <i />
        <i />
      </span>
      <div className="page">
        {upTo(6).map(part => (
          <span key={part} className={part % 3 ? '' : 'pic'} />
        ))}
      </div>
    </div>
    <svg className="wk-pointer" viewBox="0 0 16 18">
      <path
        d="M2 2l4.5 12.5 2.3-5.2L14 7z"
        fill="#fff"
        stroke="#000"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
    <span className="wk-click" />
  </>
);

export const DownloadScene = () => (
  <div className="wk-drop">
    {upTo(3).map(block => (
      <span key={block} className="wk-block" style={at(block)}>
        <svg viewBox="0 0 24 24">
          <path d="M12 6v11M7 12.5l5 5 5-5" />
        </svg>
      </span>
    ))}
    <b />
  </div>
);

export const TestScene = () => (
  <div className="wk-tests">
    {upTo(5).map(tile => (
      <span key={tile} className={`t${tile}`}>
        <Tick />
      </span>
    ))}
  </div>
);

export const Tick = () => (
  <svg viewBox="0 0 13 13">
    <path d="M3 7l2.5 2.5 4.5-5.5" />
  </svg>
);
