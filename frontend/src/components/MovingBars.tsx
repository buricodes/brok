const DELAYS = ['-.1s', '-.5s', '-.3s', '-.8s', '-.2s'];

export function MovingBars() {
  return (
    <div aria-hidden="true" className="flex h-20 items-center gap-2.5">
      {DELAYS.map(delay => (
        <i
          key={delay}
          className="h-full w-2.5 [transform:scaleY(.2)] animate-wave rounded-line bg-pink-mid"
          style={{ animationDelay: delay }}
        />
      ))}
    </div>
  );
}
