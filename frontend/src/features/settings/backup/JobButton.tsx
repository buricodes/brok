import type { ComponentProps } from 'react';
import { Button } from '@/components/Button.tsx';
import { useRunningJob, type BackupJob } from './useBackups.ts';

interface JobButtonProps extends Pick<ComponentProps<typeof Button>, 'look' | 'onClick'> {
  job: BackupJob;
  label: string;
  busyLabel: string;
}

export function JobButton({ job, label, busyLabel, ...rest }: JobButtonProps) {
  const running = useRunningJob();
  return (
    <Button disabled={!!running} {...rest}>
      {running === job ? busyLabel : label}
    </Button>
  );
}
