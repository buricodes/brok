export const StepTick = () => (
  <svg width="9" height="9" viewBox="0 0 9 9">
    <path d="M1.5 4.8l2 2 4-5" stroke="#000" strokeWidth="1.6" fill="none" strokeLinecap="round" />
  </svg>
);

export function Steps({ steps, color }: { steps: string[]; color: string }) {
  const last = steps.length - 1;
  return steps.map((step, place) => {
    const isNow = place === last;
    return (
      <div key={place} className={isNow ? 'step now' : 'step done'}>
        <span className="sd" style={isNow ? { background: color } : undefined}>
          {!isNow && <StepTick />}
        </span>
        <span>{step}</span>
      </div>
    );
  });
}
