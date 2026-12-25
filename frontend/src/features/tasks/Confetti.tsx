const COLOURS = [
  'bg-pink',
  'bg-confetti-blue',
  'bg-confetti-violet',
  'bg-confetti-green',
  'bg-confetti-orange',
  'bg-pink-soft',
];
const SHAPES = ['rounded-half', 'rounded-line', 'rounded-leaf'];
const PIECES = Array.from(
  { length: 18 },
  (_, place) => `${COLOURS[place % COLOURS.length]} ${SHAPES[place % SHAPES.length]}`,
);

export function Confetti() {
  return PIECES.map((look, place) => (
    <i
      key={place}
      data-confetti
      aria-hidden="true"
      className={`pointer-events-none absolute top-0 left-0 z-6 size-8 opacity-0 ${look}`}
    />
  ));
}
