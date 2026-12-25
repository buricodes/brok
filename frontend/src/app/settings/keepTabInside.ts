const FIELDS = 'button:not(:disabled), input:not(:disabled), select, textarea, a[href]';

export function keepTabInside(event: KeyboardEvent, dialog: HTMLElement) {
  if (event.key !== 'Tab') return;
  const fields = [...dialog.querySelectorAll<HTMLElement>(FIELDS)].filter(
    field => field.offsetParent && !field.closest('[inert]'),
  );
  const [edge, other] = event.shiftKey ? [fields[0], fields.at(-1)] : [fields.at(-1), fields[0]];
  const isAtEdge = document.activeElement === edge || (event.shiftKey && document.activeElement === dialog);
  if (!isAtEdge) return;
  event.preventDefault();
  other?.focus();
}
