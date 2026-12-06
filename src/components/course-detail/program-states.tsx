import { For } from 'solid-js';

import { PROGRAM_STATE_TONES } from '@/components/enrollment-simulator/course-styles';
import { StatusBadge } from '@/components/ui/status-badge';
import { type ProgramStateGroup } from '@/lib/course-detail';
import { getStudyProgramName } from '@/lib/i18n';
import { useLanguage } from '@/lib/LanguageProvider';
import { type CatalogAccreditation } from '@/types/course';

type ProgramStatesProps = {
  /** Program codes name different programs in some accreditations. */
  accreditation: CatalogAccreditation;
  groups: ProgramStateGroup[];
};

// How each study program offers the course: one row per kind, listing the
// programs by their official abbreviations; hovering one gives its full name
// and the source wording.
export const ProgramStates = (props: ProgramStatesProps) => {
  const { t } = useLanguage();
  return (
    <ul class="space-y-1.5">
      <For each={props.groups}>
        {(group) => (
          <li class="flex flex-wrap items-center gap-x-2 gap-y-1">
            <StatusBadge tone={PROGRAM_STATE_TONES[group.kind]}>
              {t().programState[group.kind]}
            </StatusBadge>
            <span class="text-xs">
              <For each={group.programs}>
                {(program, index) => (
                  <>
                    <abbr
                      class="cursor-help no-underline"
                      title={[
                        getStudyProgramName(
                          program.program,
                          t(),
                          props.accreditation,
                        ),
                        program.state,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    >
                      {program.label}
                    </abbr>
                    {index() < group.programs.length - 1 ? ', ' : ''}
                  </>
                )}
              </For>
            </span>
          </li>
        )}
      </For>
    </ul>
  );
};
