export function ProblemNote({ message }: { message: string }) {
  return (
    <p role="alert" className="mt-14 text-pretty text-problem">
      {message}
    </p>
  );
}
