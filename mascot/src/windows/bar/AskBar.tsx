import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import type { About } from './bridge.ts';

const QUESTION = 'Ask Brok, or tell it what to do on your Mac';

function questionFor(about: About | null) {
  if (!about) return QUESTION;
  return about.here ? 'What do you want to know about it?' : 'What should Brok do with it?';
}
const nameOf = (about: About) => (about.here ? about.app : `“${about.text}”`);

export function AskBar() {
  const [words, setWords] = useState('');
  const [about, setAbout] = useState<About | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    window.bar.onOpen(opened => {
      setAbout(opened);
      input.current?.focus();
      input.current?.select();
    });
    const onKey = ({ key }: KeyboardEvent) => {
      if (key !== 'Escape') return;
      setWords('');
      window.bar.close();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);

  function send(event: SubmitEvent) {
    event.preventDefault();
    const text = words.trim();
    if (!text) return;
    setWords('');
    window.bar.send(text);
  }

  return (
    <form autoComplete="off" onSubmit={send} className="ask-bar">
      <span className="ask-dot" aria-hidden="true" />
      {about && (
        <span className="ask-about" title={nameOf(about)}>
          {nameOf(about)}
        </span>
      )}
      <input
        ref={input}
        value={words}
        onChange={event => setWords(event.target.value)}
        placeholder={questionFor(about)}
        aria-label="Message to Brok"
        spellCheck={false}
      />
      <kbd>esc</kbd>
      <button type="submit" aria-label="Send" disabled={!words.trim()}>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 19V5M5 12l7-7 7 7" />
        </svg>
      </button>
    </form>
  );
}
