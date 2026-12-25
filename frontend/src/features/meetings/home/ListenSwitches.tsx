import type { MeetingSettings } from '@shared/meetings.ts';
import { useSettingsChange } from '../meetingData.ts';
import { SwitchRow } from '../Row.tsx';
import { useJob } from '../useJob.ts';

const CALENDAR_READ_MS = 1800;

interface ListenSwitchesProps {
  settings: MeetingSettings;
  onCalendarRead: () => void;
}

export function ListenSwitches({ settings, onCalendarRead }: ListenSwitchesProps) {
  const change = useSettingsChange();
  const { run } = useJob();
  const readCalendar = () =>
    run(async () => {
      await change({ calendar: true });
      setTimeout(onCalendarRead, CALENDAR_READ_MS);
    });
  return (
    <div className="mt-18 border-y border-rule">
      {settings.mac && !settings.calendar && (
        <SwitchRow
          title="See your next meeting here"
          note="Brok reads your calendar and reminds you what is still open"
          isOn={false}
          onChange={readCalendar}
        />
      )}
      {settings.mac && (
        <SwitchRow
          title="Start by itself when a call begins"
          note={
            settings.auto
              ? 'Nothing joins the call. Brok listens on this computer, so tell the others.'
              : 'Off, so Brok asks you once in the notch. Nothing ever joins the call.'
          }
          isOn={settings.auto}
          onChange={auto => run(() => change({ auto }))}
        />
      )}
    </div>
  );
}

export function KeepRecordings({ settings }: { settings: MeetingSettings }) {
  const change = useSettingsChange();
  const { run } = useJob();
  return (
    <div className="mt-34">
      <SwitchRow
        title="Keep the recordings"
        note="About 15 MB an hour, only on this computer. Off keeps the written words only."
        isOn={settings.keepAudio}
        onChange={keepAudio => run(() => change({ keepAudio }))}
      />
    </div>
  );
}
