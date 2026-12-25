import type { BotComputers, Computer } from '@shared/computer.ts';
import { Button } from '@/components/Button.tsx';
import { SegmentedControl } from '@/components/SegmentedControl.tsx';
import { Slider } from '@/components/Slider.tsx';
import { Switch } from '@/components/Switch.tsx';
import { useFocusAfterSwap } from '@/lib/useFocusAfterSwap.ts';
import { useKeptState } from '@/lib/useKeptState.ts';
import { SettingRow } from '../SettingRow.tsx';
import { SettingsSection } from '../SettingsSection.tsx';
import type { ComputerChanges } from './useComputer.ts';

const USUAL_TOP = 12;
const AWAKE_CHOICES = [1, 2, 3, 4, 5, 6];

interface WorkSectionProps {
  computer: Computer;
  changes: ComputerChanges;
}

export function WorkSection({ computer, changes }: WorkSectionProps) {
  const { box, useChrome } = computer;
  return (
    <SettingsSection title="Work">
      <AtTheSameTime computer={computer} onChange={maxParallel => changes.change({ maxParallel })} />
      <OwnComputers box={box} changes={changes} />
      {box.enabled && <AwakeAtOnce budget={box.budget} onChange={changes.chooseAwake} />}
      <SettingRow
        title="Let Bots use my Chrome"
        note="For sites where you are signed in. They open their own tabs."
      >
        <Switch
          label="Let Bots use my Chrome"
          isOn={useChrome}
          onChange={isOn => changes.change({ useChrome: isOn })}
        />
      </SettingRow>
    </SettingsSection>
  );
}

function OwnComputers({ box, changes }: { box: BotComputers; changes: ComputerChanges }) {
  const canSetUp = box.enabled && box.dockerRunning && !box.imageReady && box.build !== 'building';
  const { ref, onClick: rememberPress } = useFocusAfterSwap(canSetUp);
  return (
    <SettingRow title="Give Bots their own computers" note={noteOn(box)}>
      <div ref={ref} className="contents">
        {canSetUp && (
          <Button
            onClick={() => {
              rememberPress();
              changes.setUpComputers();
            }}
          >
            Set up
          </Button>
        )}
        <Switch label="Give Bots their own computers" isOn={box.enabled} onChange={changes.giveComputers} />
      </div>
    </SettingRow>
  );
}

function noteOn({ dockerRunning, imageReady, build }: BotComputers) {
  if (!dockerRunning) return 'Needs Docker Desktop, which is not running';
  if (imageReady) return 'A small Linux desktop each, asleep when idle';
  if (build === 'building') return 'Setting up, a few minutes, only once';
  return 'Ready to set up, about 1 GB to download';
}

interface AtTheSameTimeProps {
  computer: Computer;
  onChange: (count: number) => void;
}

function AtTheSameTime({ computer, onChange }: AtTheSameTimeProps) {
  const { machine, maxParallel } = computer;
  const [picked, setPicked] = useKeptState<number | undefined>('mac.parallel', undefined);
  const count = picked ?? maxParallel;
  const { suggestedParallel, chip, cores, memGB } = machine;
  return (
    <SettingRow
      title="Bots at the same time"
      note={
        count > suggestedParallel
          ? `More than ${suggestedParallel} may make this computer hot and slow`
          : `${chip}, ${cores} cores, ${memGB} GB of memory`
      }
    >
      <Slider
        label="Bots at the same time"
        min={1}
        max={Math.max(USUAL_TOP, cores)}
        value={count}
        onSlide={setPicked}
        onChange={onChange}
        className="w-190"
      />
      <span className="w-24 text-end tabular-nums">{count}</span>
    </SettingRow>
  );
}

interface AwakeAtOnceProps {
  budget: BotComputers['budget'];
  onChange: (count: number) => void;
}

function AwakeAtOnce({ budget, onChange }: AwakeAtOnceProps) {
  return (
    <SettingRow
      title="Computers awake at once"
      note={`${budget.freeDisk} GB of disk is free. The one idle longest goes to sleep first.`}
    >
      <SegmentedControl
        label="Computers awake at once"
        options={[
          { value: 0, label: `Auto, ${budget.auto}` },
          ...AWAKE_CHOICES.map(count => ({ value: count, label: String(count) })),
        ]}
        value={budget.picked ? budget.max : 0}
        onChange={onChange}
      />
    </SettingRow>
  );
}
