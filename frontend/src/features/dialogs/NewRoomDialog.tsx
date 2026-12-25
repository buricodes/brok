import { botMadeSchema } from '@shared/dialogs.ts';
import { BotFace, type PicturedBot } from '@/components/BotFace.tsx';
import { SoftButton } from '@/components/SoftButton.tsx';
import { callBrok } from '@/lib/api.ts';
import { wordsOf } from '@/lib/saving.ts';

interface NewRoomDialogProps {
  bots: PicturedBot[];
  mainBot: string;
  onMade: (roomId: string) => void;
  onProblem: (problem: string) => void;
  onClose: () => void;
}

export function NewRoomDialog({ bots, mainBot, onMade, onProblem, onClose }: NewRoomDialogProps) {
  async function create(form: FormData) {
    try {
      const room = { name: form.get('name'), members: form.getAll('member') };
      onMade((await callBrok('room-create', room, botMadeSchema)).agent.id);
    } catch (problem) {
      onProblem(wordsOf(problem));
    }
  }
  return (
    <form
      onSubmit={event => {
        event.preventDefault();
        void create(new FormData(event.currentTarget));
      }}
      className="w-dialog max-w-full rounded-bubble bg-raised p-20 shadow-dialog"
    >
      <h4 className="m-0 mb-4 text-control leading-20 font-semibold">New group room</h4>
      <p className="m-0 mb-10 text-control leading-20 text-text-soft">
        A group chat where several Bots work on something together. Only the Bots a message fits will answer.
      </p>
      <label htmlFor="room-name" className="mt-10 mb-4 block text-label leading-22 text-text-soft">
        Name
      </label>
      <input
        id="room-name"
        name="name"
        placeholder="Launch team"
        required
        className="w-full rounded-field border border-line bg-fill-faint px-10 py-7 text-control leading-22 outline-none focus:border-fill-strong"
      />
      <div className="mt-10 mb-4 cursor-default text-label leading-22 text-text-soft">Members</div>
      {bots.map(bot => (
        <label key={bot.id} className="my-6 flex items-center gap-10 text-control leading-22">
          <input type="checkbox" name="member" value={bot.id} />
          <BotFace bot={bot} mainBot={mainBot} size={24} />
          {bot.name}
        </label>
      ))}
      <div className="mt-16 flex flex-wrap gap-8">
        <SoftButton look="primary" type="submit">
          Create
        </SoftButton>
        <SoftButton onClick={onClose}>Cancel</SoftButton>
      </div>
    </form>
  );
}
