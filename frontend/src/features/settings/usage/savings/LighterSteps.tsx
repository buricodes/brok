import { cn } from '@/lib/cn.ts';

export function LighterSteps({ name }: { name: string }) {
  const steps = [
    { title: 'A script opens the pages', note: 'No AI, nothing used' },
    { title: 'Brok leaves out old items', note: `What ${name} read before` },
    { title: `${name} reads the rest`, note: 'And works as always' },
  ];
  return (
    <div className="mt-16 mb-2 grid text-detail leading-19 wide:grid-cols-3 max-wide:gap-14">
      {steps.map(({ title, note }, index) => {
        const isLast = index === steps.length - 1;
        return (
          <div key={title} className="relative pe-18">
            <i
              className={cn('relative z-1 mb-10 block size-12 rounded-half', isLast ? 'bg-pink' : 'bg-bar')}
            />
            {!isLast && (
              <u className="absolute start-16 end-4 top-5 h-2 rounded-line bg-connector max-wide:invisible" />
            )}
            <b className="block font-semibold">{title}</b>
            <span className="text-dim">{note}</span>
          </div>
        );
      })}
    </div>
  );
}
