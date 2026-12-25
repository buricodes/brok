import type { PropsWithChildren } from 'react';

interface SettingsPageProps extends PropsWithChildren {
  title: string;
  description?: string;
}

export function SettingsPage({ title, description, children }: SettingsPageProps) {
  return (
    <>
      <header>
        <h2 className="text-title font-semibold tracking-title">{title}</h2>
        {description && <p className="mt-4 max-w-reading text-pretty text-dim">{description}</p>}
      </header>
      {children}
    </>
  );
}
