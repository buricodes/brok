import { TextField } from '@/components/TextField.tsx';
import { savedOrTyped } from '@/lib/saving.ts';

interface AmountFieldProps {
  text: string;
  label?: string;
  amount: number;
  placeholder: string;
  onSave: (typed: string) => Promise<number>;
  onProblem: (message: string) => void;
  className: string;
}

export function AmountField({
  text,
  label,
  amount,
  placeholder,
  onSave,
  onProblem,
  className,
}: AmountFieldProps) {
  const save = async (typed: string) => String((await onSave(typed)) || '');
  return (
    <label className="flex items-center gap-8 text-action leading-20 whitespace-nowrap text-dim">
      {`${text} $ `}
      <TextField
        label={label}
        value={String(amount || '')}
        placeholder={placeholder}
        inputMode="decimal"
        onSave={typed => savedOrTyped(typed, () => save(typed), onProblem)}
        className={className}
      />
    </label>
  );
}
