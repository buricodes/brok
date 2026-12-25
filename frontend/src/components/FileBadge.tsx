import type { ReactNode } from 'react';
import { cn } from '@/lib/cn.ts';

const COLORS = {
  'text-file-red': 'pdf ppt pptx key',
  'text-file-green': 'csv xls xlsx numbers tsv',
  'text-file-blue': 'doc docx pages txt md rtf odt',
  'text-file-amber': 'zip tar gz rar 7z dmg',
  'text-file-violet':
    'js mjs cjs ts tsx jsx json py go rs swift c h cpp java rb php sh html css sql yml yaml toml xml',
  'text-file-pink': 'mp3 m4a wav aac flac ogg',
};

const colorOf = (ending: string) =>
  Object.entries(COLORS).find(([, endings]) => endings.split(' ').includes(ending))?.[0] ?? 'text-file-plain';

interface FileBadgeProps {
  ending: string;
  isFolder?: boolean;
  className?: string;
  children?: ReactNode;
}

export function FileBadge({ ending, isFolder, className, children }: FileBadgeProps) {
  return (
    <span
      className={cn(
        'grid size-40 flex-none place-items-center rounded-button bg-current/16 text-badge font-bold uppercase',
        isFolder ? 'text-file-folder' : colorOf(ending),
        className,
      )}
    >
      {children ?? (ending || 'file')}
    </span>
  );
}
