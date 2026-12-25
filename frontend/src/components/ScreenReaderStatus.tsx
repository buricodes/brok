export function ScreenReaderStatus({ children }: { children: string }) {
  return (
    <div role="status" className="unseen">
      {children}
    </div>
  );
}
