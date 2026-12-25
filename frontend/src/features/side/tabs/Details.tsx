import { useState, type ReactNode } from 'react';
import type { BotSkill } from '@shared/sidePanel.ts';
import { LookPicker } from '@/components/LookPicker.tsx';
import { SoftButton } from '@/components/SoftButton.tsx';
import { callBrok } from '@/lib/api.ts';
import { doneSchema, wordsOf } from '@/lib/saving.ts';
import type { SideActions, SideBot } from '../sidePanel.ts';
import { Skills } from './Skills.tsx';

interface DetailsProps extends SideActions {
  bot: SideBot;
  nameNow: string;
  mainBot: string;
  skills: BotSkill[];
}

const LABEL = 'mb-4 block text-label leading-22 text-text-soft';
const FIELD =
  'w-full rounded-field border border-line bg-fill-faint px-10 py-7 text-control leading-22 outline-none focus:border-fill-strong';

export function Details({ bot, nameNow, mainBot, skills, ...actions }: DetailsProps) {
  const [name, setName] = useState(bot.name);
  const [purpose, setPurpose] = useState(bot.purpose);
  const [description, setDescription] = useState(bot.description);
  const [look, setLook] = useState(bot.look);
  const { onSaved, onDeleted, onShare, onReadSkill, onProblem } = actions;
  const isMain = bot.id === mainBot;

  const attempt = (action: string, input: object, onDone: () => void) =>
    void callBrok(action, input, doneSchema).then(onDone, (problem: unknown) => onProblem(wordsOf(problem)));
  function save() {
    const about = { name: name.trim(), purpose: purpose.trim() };
    const instructions = bot.isRoom ? undefined : description;
    attempt('bot-update', { id: bot.id, ...about, description: instructions, ...colorFirst(look) }, onSaved);
  }
  function remove() {
    if (confirm(`Delete ${nameNow}? Its chat and settings go too.`))
      attempt('bot-delete', { id: bot.id }, onDeleted);
  }

  return (
    <>
      <Field label="Name">
        <input value={name} onChange={event => setName(event.target.value)} className={FIELD} />
      </Field>
      <Field label="What it does">
        <input value={purpose} onChange={event => setPurpose(event.target.value)} className={FIELD} />
      </Field>
      {!bot.isRoom && (
        <>
          <Field label="Instructions">
            <textarea
              value={description}
              onChange={event => setDescription(event.target.value)}
              className={`${FIELD} min-h-130 resize-y`}
            />
          </Field>
          <div className="mb-12">
            <div className={LABEL}>Face</div>
            <LookPicker look={look} onChange={setLook} />
          </div>
        </>
      )}
      <div className="mt-4 mb-22 flex gap-8">
        <SoftButton look="primary" onClick={save}>
          Save
        </SoftButton>
        {!isMain && !bot.isRoom && <SoftButton onClick={onShare}>Share</SoftButton>}
        {!isMain && (
          <SoftButton onClick={remove} className="text-red">
            Delete
          </SoftButton>
        )}
      </div>
      <Skills skills={skills} agentId={bot.id} onRead={onReadSkill} onProblem={onProblem} />
    </>
  );
}

const colorFirst = ({ color, shape }: SideBot['look']) => ({ color, shape });

const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <label className="mb-12 block">
    <span className={LABEL}>{label}</span>
    {children}
  </label>
);
