const LIVELY = { name: 'lively', lasts: 1700, every: 6000, more: 3000 };
const BLINK = { name: 'blink', lasts: 260, every: 3800, more: 2400 };

function repeat(sign: typeof LIVELY) {
  const { name, lasts, every, more } = sign;
  setTimeout(
    () => {
      document.body.classList.add(name);
      setTimeout(() => {
        document.body.classList.remove(name);
        repeat(sign);
      }, lasts);
    },
    every + Math.random() * more,
  );
}
export function startLiveliness() {
  repeat(LIVELY);
  repeat(BLINK);
}
