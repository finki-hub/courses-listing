import { createMemo, createSignal, Show } from 'solid-js';

import { DetailSection } from '@/components/course-detail/accreditation-sections';
import { useCourseDescription } from '@/data/use-course-description';
import {
  type DescriptionText,
  estimateLines,
  getDescriptionTexts,
} from '@/lib/course-description';
import { useLanguage } from '@/lib/LanguageProvider';
import { cn } from '@/lib/utils';
import { type CourseRaw } from '@/types/course';

// A text longer than this is cut to eight lines until the section is expanded.
const MAX_LINES = 10;

const isLong = (value: DescriptionText | undefined) =>
  value !== undefined && estimateLines(value.text) > MAX_LINES;

const DescriptionBlock = (props: {
  expanded: boolean;
  title: string;
  value: DescriptionText | undefined;
}) => (
  <Show when={props.value}>
    {(value) => (
      <div class="space-y-1.5">
        <h4 class="text-muted-foreground text-xs font-medium">{props.title}</h4>
        <p
          class={cn(
            'text-sm break-words whitespace-pre-line',
            !props.expanded && isLong(value()) && 'line-clamp-8',
          )}
          lang={value().lang}
        >
          {value().text}
        </p>
      </div>
    )}
  </Show>
);

// What the course is about: its goals and topics.
export const DescriptionSection = (props: { course: CourseRaw }) => {
  const { language, t } = useLanguage();
  const description = useCourseDescription(() => props.course);
  // The course whose texts are expanded, so the next one starts folded.
  const [expandedCourse, setExpandedCourse] = createSignal<CourseRaw | null>(
    null,
  );
  const expanded = () => expandedCourse() === props.course;
  const texts = createMemo(() => {
    const value = description();
    const found = value ? getDescriptionTexts(value, language()) : undefined;
    return found?.content || found?.objectives ? found : undefined;
  });

  return (
    <Show when={texts()}>
      {(shown) => (
        <DetailSection title={t().detail.about}>
          <DescriptionBlock
            expanded={expanded()}
            title={t().detail.goals}
            value={shown().objectives}
          />
          <DescriptionBlock
            expanded={expanded()}
            title={t().detail.topics}
            value={shown().content}
          />
          <Show when={isLong(shown().objectives) || isLong(shown().content)}>
            <button
              aria-expanded={expanded() ? 'true' : 'false'}
              class="text-muted-foreground hover:text-foreground cursor-pointer text-xs underline underline-offset-2"
              onClick={() => {
                setExpandedCourse(expanded() ? null : props.course);
              }}
              type="button"
            >
              {expanded() ? t().detail.showLess : t().detail.showMore}
            </button>
          </Show>
        </DetailSection>
      )}
    </Show>
  );
};
