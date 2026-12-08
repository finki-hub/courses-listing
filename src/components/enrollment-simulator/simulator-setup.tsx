import { createSignal, createUniqueId } from 'solid-js';

import { SegmentedControl } from '@/components/ui/segmented-control';
import { useLanguage } from '@/lib/LanguageProvider';
import { LAST_SEMESTER } from '@/lib/study-plan';
import { type Accreditation } from '@/types/course';

import { ProgramFields } from './program-fields';

type SimulatorSetupProps = {
  accreditation: Accreditation;
  /**
   * Starts the simulator with the chosen program; the required courses of the
   * semesters before `semester` are then marked as passed.
   */
  onStart: (program: string, semester: number) => void;
  onSwitchAccreditation: (accreditation: Accreditation) => void;
};

const SEMESTERS = Array.from(
  { length: LAST_SEMESTER },
  (_, index) => index + 1,
);

// The first visit: what the simulator does, and the choices it needs before
// any course makes sense. Nothing is preselected for the program, so it is
// always the student's own choice; the semester saves a student past their
// first year from marking every earlier required course by hand.
export const SimulatorSetup = (props: SimulatorSetupProps) => {
  const { t } = useLanguage();
  const [program, setProgram] = createSignal<null | string>(null);
  const [semester, setSemester] = createSignal(1);
  const semesterLabelId = createUniqueId();

  return (
    // The intro reads as the page header's description, so it sits as close
    // to the title as the other pages' descriptions (main's gap less 1).
    <div class="-mt-4 space-y-5 sm:-mt-5">
      <p class="text-muted-foreground max-w-prose text-sm">
        {t().pageIntro.simulator}
      </p>
      <section
        aria-labelledby="simulator-setup-title"
        class="bg-card max-w-xl space-y-5 rounded-xl border p-5 shadow-sm sm:p-7"
      >
        <div class="space-y-2">
          <h3
            class="text-section font-semibold"
            id="simulator-setup-title"
          >
            {t().simulator.setup.title}
          </h3>
          <p class="text-sm">{t().simulator.setup.description}</p>
        </div>
        <ProgramFields
          accreditation={props.accreditation}
          onSwitchAccreditation={(accreditation) => {
            // Each accreditation has its own programs.
            setProgram(null);
            props.onSwitchAccreditation(accreditation);
          }}
          onSwitchProgram={setProgram}
          placeholder={t().simulator.setup.choose}
          program={program()}
        />
        <div class="space-y-2">
          <span
            class="block text-sm font-medium"
            id={semesterLabelId}
          >
            {t().simulator.setup.semester}
          </span>
          <SegmentedControl
            aria-labelledby={semesterLabelId}
            items={SEMESTERS.map((value) => ({
              label: String(value),
              value,
            }))}
            onSelect={setSemester}
            value={semester()}
          />
          <p class="text-muted-foreground text-xs">
            {t().simulator.setup.semesterInfo}
          </p>
        </div>
        <button
          class="bg-primary text-primary-foreground hover:bg-primary/90 focus-visible:ring-ring disabled:bg-muted disabled:text-muted-foreground inline-flex min-h-10 w-full items-center justify-center rounded-md px-4 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed sm:w-auto"
          disabled={program() === null}
          onClick={() => {
            const chosen = program();
            if (chosen !== null) props.onStart(chosen, semester());
          }}
          type="button"
        >
          {t().simulator.setup.start}
        </button>
      </section>
    </div>
  );
};
