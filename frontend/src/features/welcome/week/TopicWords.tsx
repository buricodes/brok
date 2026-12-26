import type { Topic } from '@shared/helpers.ts';
import { cn } from '@/lib/cn.ts';
import { colorOfBot } from '@/lib/faces/colors.ts';

interface TopicWordsProps {
  topics: Topic[];
  isOn: (id: string) => boolean;
  onToggle: (id: string) => void;
}

export function TopicWords({ topics, isOn, onToggle }: TopicWordsProps) {
  return (
    <div
      role="group"
      aria-label="Or pick what sounds like you"
      data-in="row"
      className="mt-16 flex flex-wrap gap-x-26"
    >
      {topics
        .filter(topic => topic.topic)
        .map(({ id, topic, color }) => (
          <button
            key={id}
            type="button"
            aria-pressed={isOn(id)}
            onClick={() => onToggle(id)}
            className={cn(
              'relative min-h-44 text-welcome-topic transition-colors duration-180 hover:text-brightest',
              isOn(id) ? 'text-text' : 'text-dim',
            )}
          >
            {topic}
            <span
              aria-hidden="true"
              style={{ background: colorOfBot(color) }}
              className={cn(
                'absolute inset-x-0 bottom-6 h-3 origin-left rounded-mark transition-transform duration-320 ease-out',
                !isOn(id) && 'scale-x-0',
              )}
            />
          </button>
        ))}
    </div>
  );
}
