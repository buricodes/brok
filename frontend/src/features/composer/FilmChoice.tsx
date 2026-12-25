interface FilmChoiceProps {
  botName: string;
  how: string;
  onChange: () => void;
}

export const FilmChoice = ({ botName, how, onChange }: FilmChoiceProps) => (
  <p id="filmHow" hidden={!how} className="mx-4 mt-10 mb-0 text-note text-text-soft [&[hidden]]:hidden">
    {`${botName} films what it builds `}
    {how && (
      <button
        key={how}
        type="button"
        title="Change this"
        onClick={onChange}
        className="min-h-24 animate-film-how rounded-small px-3 text-pink-soft underline decoration-pink decoration-[1.5px] underline-offset-4 hover:bg-slot-hover hover:text-link-hover motion-reduce:animate-none"
      >
        {how}
      </button>
    )}
  </p>
);
