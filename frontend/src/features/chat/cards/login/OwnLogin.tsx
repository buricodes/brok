import type { ComponentProps, Ref, SubmitEvent } from 'react';

interface TypedLogin {
  user: string;
  pass: string;
}
interface OwnLoginProps {
  ref: Ref<HTMLFormElement>;
  typed: TypedLogin;
  startsFocused: boolean;
  onType: (typed: TypedLogin) => void;
  onSubmit: (event: SubmitEvent) => void;
}

export const OwnLogin = ({ ref, typed, startsFocused, onType, onSubmit }: OwnLoginProps) => (
  <form
    ref={ref}
    onSubmit={onSubmit}
    className="mt-14 grid max-w-520 grid-cols-2 gap-12 max-[701px]:grid-cols-1"
  >
    <Field
      label="Name or email"
      name="user"
      autoComplete="off"
      spellCheck={false}
      placeholder="you@example.com"
      autoFocus={startsFocused}
      value={typed.user}
      onChange={event => onType({ ...typed, user: event.target.value })}
    />
    <Field
      label="Password"
      name="pass"
      type="password"
      autoComplete="new-password"
      value={typed.pass}
      onChange={event => onType({ ...typed, pass: event.target.value })}
    />
    <button type="submit" hidden />
  </form>
);

const Field = ({ label, ...rest }: ComponentProps<'input'> & { label: string }) => (
  <label className="text-tail-left text-dim">
    {label}
    <input
      className="mt-5 block h-36 w-full rounded-field border-0 bg-field px-11 py-0 text-option leading-22 text-text shadow-login-field outline-none focus:shadow-login-field-focus"
      {...rest}
    />
  </label>
);
