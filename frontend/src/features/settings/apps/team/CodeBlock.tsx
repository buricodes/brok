export function CodeBlock({ children }: { children: string }) {
  return (
    <pre className="mt-12 rounded-row bg-popover px-14 py-12 font-mono text-code wrap-anywhere whitespace-pre-wrap select-text">
      {children}
    </pre>
  );
}
