import { LONGEST_GROUP_NAME } from '@shared/arrangement.ts';
import { SoftButton } from '@/components/SoftButton.tsx';

interface GroupNameDialogProps {
  title: string;
  name: string;
  onNamed: (name: string) => void;
  onClose: () => void;
}

export function GroupNameDialog({ title, name, onNamed, onClose }: GroupNameDialogProps) {
  return (
    <form
      onSubmit={event => {
        event.preventDefault();
        const chosen = String(new FormData(event.currentTarget).get('name') ?? '').trim();
        if (chosen) onNamed(chosen);
      }}
      className="w-dialog max-w-full rounded-bubble bg-raised p-20 shadow-dialog"
    >
      <h4 className="m-0 mb-10 truncate text-control leading-20 font-semibold">{title}</h4>
      <input
        name="name"
        aria-label="Name of the group"
        placeholder="Work"
        defaultValue={name}
        maxLength={LONGEST_GROUP_NAME}
        autoFocus
        required
        className="w-full rounded-field border border-line bg-fill-faint px-10 py-7 text-control leading-22 outline-none focus:border-fill-strong"
      />
      <div className="mt-16 flex flex-wrap gap-8">
        <SoftButton look="primary" type="submit">
          {name ? 'Rename' : 'Make the group'}
        </SoftButton>
        <SoftButton onClick={onClose}>Cancel</SoftButton>
      </div>
    </form>
  );
}
