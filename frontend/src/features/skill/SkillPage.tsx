import { useEffect, useEffectEvent, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { skillStorySchema, type SkillStory } from '@shared/skillStory.ts';
import { Icon } from '@/components/Icon.tsx';
import { TeamFace, type TeamMate } from '@/components/TeamFace.tsx';
import { callBrok } from '@/lib/api.ts';
import { wordsOf } from '@/lib/saving.ts';
import { PlainButton } from './PlainButton.tsx';
import { ShownVersion } from './ShownVersion.tsx';
import { useSkill } from './useSkill.ts';
import { Versions } from './Versions.tsx';
import { skillTitle } from './words.ts';

interface SkillPageProps {
  agentId: string;
  skillId: string;
  bot: TeamMate;
  mainBot: string;
  onShown: (page: HTMLElement) => void;
  onTop: () => void;
  onBack: () => void;
  onProblem: (problem: string) => void;
}

export function SkillPage(props: SkillPageProps) {
  const { agentId, skillId: id, onBack, onProblem } = props;
  const { data: story, error } = useQuery({
    queryKey: ['skill-story', agentId, id],
    queryFn: () => callBrok('skill-story', { agentId, id }, skillStorySchema),
    staleTime: Infinity,
    gcTime: 0,
  });
  const giveUp = useEffectEvent((problem: Error) => {
    onProblem(wordsOf(problem));
    onBack();
  });
  useEffect(() => {
    if (error) giveUp(error);
  }, [error]);
  return story ? <Story {...props} story={story} /> : null;
}

function Story({
  story,
  bot,
  mainBot,
  onShown,
  onTop,
  onBack,
  ...props
}: SkillPageProps & { story: SkillStory }) {
  const page = useRef<HTMLDivElement>(null);
  const { versions } = story;
  const skill = useSkill({ agentId: props.agentId, id: props.skillId }, versions.length - 1, props.onProblem);
  const show = useEffectEvent(onShown);
  useEffect(() => {
    if (page.current) show(page.current);
  }, []);
  function choose(version: number) {
    skill.choose(version);
    onTop();
  }
  return (
    <div
      ref={page}
      className="mx-auto max-w-skill px-24 pb-64 text-option [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-offset-2 [&_button:focus-visible]:outline-pink-soft"
    >
      <PlainButton onClick={onBack} className="mb-12 -ml-8 inline-flex items-center gap-6">
        <Icon name="back" weight={2} className="size-14" />
        {bot.name}
      </PlainButton>
      <header className="flex items-center gap-14">
        <div className="size-44 flex-none">
          <TeamFace mate={bot} mainBot={mainBot} size={44} />
        </div>
        <div className="min-w-0">
          <h1 className="m-0 text-title font-semibold tracking-title wrap-anywhere">
            {skillTitle(story.name)}
          </h1>
          <p className="m-0 text-dim">
            {versions.length > 1
              ? `A skill ${bot.name} wrote and keeps improving`
              : `A skill ${bot.name} wrote`}
          </p>
        </div>
      </header>
      <div className="mt-26 grid grid-cols-[minmax(0,1fr)] gap-20 broad:grid-cols-[216px_minmax(0,1fr)] broad:gap-44">
        <Versions versions={versions} chosen={skill.chosen} onChoose={choose} />
        <ShownVersion versions={versions} botName={bot.name} skill={skill} />
      </div>
    </div>
  );
}
