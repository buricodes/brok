import { useQuery, useQueryClient } from '@tanstack/react-query';
import { freeFoldersSchema, type FreeFolder } from '@shared/folders.ts';
import { BotFace } from '@/components/BotFace.tsx';
import { ProblemNote } from '@/components/ProblemNote.tsx';
import { Switch } from '@/components/Switch.tsx';
import { callBrok } from '@/lib/api.ts';
import { wordsOf } from '@/lib/saving.ts';
import { SettingRow } from '../SettingRow.tsx';
import { SettingsSection } from '../SettingsSection.tsx';
import type { TeamMember } from './RulesSettings.tsx';

const FOLDERS = ['free-folders'];

interface FreeFoldersProps {
  team: TeamMember[];
  mainBot: string;
  onProblem: (message: string) => void;
}

export function FreeFolders({ team, mainBot, onProblem }: FreeFoldersProps) {
  const queries = useQueryClient();
  const { data, error } = useQuery({
    queryKey: FOLDERS,
    queryFn: () => callBrok('folder-free', {}, freeFoldersSchema),
  });
  const turnOff = ({ botId: agentId, folderId }: FreeFolder) =>
    void callBrok('folder-freely', { agentId, folderId, isOn: false }, freeFoldersSchema)
      .then(left => queries.setQueryData(FOLDERS, left))
      .catch(problem => onProblem(wordsOf(problem)));
  if (error)
    return (
      <SettingsSection title="Folders without questions">
        <ProblemNote message={error.message} />
      </SettingsSection>
    );
  if (!data?.folders.length) return null;
  return (
    <SettingsSection
      title="Folders without questions"
      description="These Bots work in these folders without asking. They still ask before publishing, before deleting your files and before going outside the folder."
    >
      {data.folders.map(free => {
        const bot = team.find(({ id }) => id === free.botId);
        if (!bot) return null;
        return (
          <SettingRow
            key={free.botId + free.folderId}
            title={`${bot.name} in ${free.folder}`}
            note={free.place}
            picture={<BotFace bot={bot} mainBot={mainBot} size={28} />}
          >
            <Switch
              look="pink"
              label={`${bot.name} works in ${free.folder} without asking`}
              isOn
              onChange={() => turnOff(free)}
            />
          </SettingRow>
        );
      })}
    </SettingsSection>
  );
}
