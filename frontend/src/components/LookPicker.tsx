import { Face } from '@/components/Face.tsx';
import { cn } from '@/lib/cn.ts';
import { FACE_COLORS, FACE_SHAPES, mascotNameOf } from '@shared/faces/index.ts';

export interface Look {
  shape: string;
  color: string;
}

interface LookPickerProps {
  look: Look;
  onChange: (look: Look) => void;
}

export function LookPicker({ look, onChange }: LookPickerProps) {
  return (
    <div>
      <div className="mt-22 mb-18 flex flex-wrap justify-center gap-x-10 gap-y-6">
        {FACE_SHAPES.map(shape => (
          <button
            key={shape}
            type="button"
            aria-label={mascotNameOf(shape)}
            title={mascotNameOf(shape)}
            aria-pressed={look.shape === shape}
            onClick={() => onChange({ ...look, shape })}
            className={cn(
              'grid size-42 place-items-center rounded-half hover:bg-fill-faint',
              look.shape === shape && 'bg-fill-faint shadow-shape-chosen',
            )}
          >
            <Face bot={{ id: 'pick', name: '', shape, color: look.color }} mainBot="" size={38} isStill />
          </button>
        ))}
      </div>
      <div className="flex flex-wrap justify-center gap-12">
        {Object.entries(FACE_COLORS).map(([color, fill]) => (
          <button
            key={color}
            type="button"
            title={color}
            aria-pressed={look.color === color}
            onClick={() => onChange({ ...look, color })}
            style={{ background: fill }}
            className={cn('size-24 rounded-half', look.color === color && 'shadow-swatch-chosen')}
          />
        ))}
      </div>
    </div>
  );
}
