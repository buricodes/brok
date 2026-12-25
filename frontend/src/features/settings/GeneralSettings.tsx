import { Button } from '@/components/Button.tsx';
import { NameRow } from './NameRow.tsx';
import { PreferenceRow } from './PreferenceRow.tsx';
import { SettingRow } from './SettingRow.tsx';
import { SettingsPage } from './SettingsPage.tsx';
import { SettingsSection } from './SettingsSection.tsx';
import { VersionRow } from './VersionRow.tsx';

export interface GeneralSettingsProps {
  name: string;
  onNameSaved: () => Promise<void>;
  onPreferenceChange: () => void;
  onInterview: () => void;
  onGettingStarted: () => void;
  onUpdateChecked: () => Promise<void>;
  onShowUpdate: () => void;
  onProblem: (message: string) => void;
}

export function GeneralSettings(props: GeneralSettingsProps) {
  const { onPreferenceChange, onProblem } = props;
  return (
    <SettingsPage title="General" description="You, the app and updates.">
      <SettingsSection title="You">
        <NameRow name={props.name} onSaved={props.onNameSaved} onProblem={onProblem} />
        <SettingRow
          title="Let Brok get to know you"
          note="A short chat, one question at a time. You can see and remove what it learns."
        >
          <Button onClick={props.onInterview}>Start</Button>
        </SettingRow>
        <SettingRow title="Getting started" note="What your team needs, and a look round the app.">
          <Button onClick={props.onGettingStarted}>Open</Button>
        </SettingRow>
      </SettingsSection>
      <SettingsSection title="Typing">
        <PreferenceRow
          name="spell"
          title="Check spelling while typing"
          startsOn
          onChange={onPreferenceChange}
        />
        <PreferenceRow
          name="cmdEnter"
          title="Send with ⌘↵"
          note="Enter starts a new line instead"
          onChange={onPreferenceChange}
        />
      </SettingsSection>
      <SettingsSection title="Reading">
        <PreferenceRow
          name="links"
          title="Show a preview of links"
          note="Brok opens each linked page once to get its title and picture, so that site sees a visit"
          startsOn
          onChange={onPreferenceChange}
        />
      </SettingsSection>
      <SettingsSection title="This version">
        <VersionRow
          onChecked={props.onUpdateChecked}
          onShowUpdate={props.onShowUpdate}
          onProblem={onProblem}
        />
      </SettingsSection>
    </SettingsPage>
  );
}
