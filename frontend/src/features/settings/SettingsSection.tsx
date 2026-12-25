import { useId, type PropsWithChildren, type ReactNode } from 'react';

interface SettingsSectionProps extends PropsWithChildren {
  title: string;
  description?: string;
  control?: ReactNode;
}

export function SettingsSection({ title, description, control, children }: SettingsSectionProps) {
  const titleId = useId();
  const heading = (
    <>
      <h3 id={titleId} className="text-control font-semibold tracking-section">
        {title}
      </h3>
      {description && <p className="mt-2 max-w-section text-detail text-pretty text-dim">{description}</p>}
    </>
  );
  return (
    <section aria-labelledby={titleId} className="mt-34">
      {control ? (
        <div className="flex items-end justify-between gap-16">
          {description ? <div>{heading}</div> : heading}
          {control}
        </div>
      ) : (
        heading
      )}
      {children}
    </section>
  );
}
