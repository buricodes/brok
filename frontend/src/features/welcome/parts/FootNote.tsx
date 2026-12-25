export function FootNote({ children }: { children: string }) {
  return (
    <p className="ms-auto max-w-welcome-promise text-end text-welcome-step text-balance text-dim max-roomy:m-0 max-roomy:text-start">
      {children}
    </p>
  );
}
