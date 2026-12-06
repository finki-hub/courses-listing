import { Show } from 'solid-js';

import { ALERT_STYLES } from '@/lib/alert-styles';
import { useCourseNames } from '@/lib/course-names-context';
import { formatCount, interpolate } from '@/lib/i18n';
import { useLanguage } from '@/lib/LanguageProvider';
import { type GraduationEligibility } from '@/lib/simulator';

type CreditLimitWarningProps = {
  levelLimits: Record<number, number>;
  levels: number[];
};

export const CreditLimitWarning = (props: CreditLimitWarningProps) => {
  const { t } = useLanguage();
  return (
    <Show when={props.levels.length > 0}>
      <div class={ALERT_STYLES.error}>
        {interpolate(t().simulator.overLimit, {
          levels: props.levels
            .map(
              (level) =>
                `L${String(level)} (${String(props.levelLimits[level] ?? 0)})`,
            )
            .join(', '),
        })}
      </div>
    </Show>
  );
};

type GraduationAlertProps = {
  eligibility: GraduationEligibility;
  missingMandatory3yr: string[];
  missingMandatory4yr: string[];
};

// A reminder, while expert mode is on, that prerequisites are not checked.
export const PrerequisitesIgnoredNotice = (props: {
  onTurnOff: () => void;
}) => {
  const { t } = useLanguage();
  return (
    <div
      class={`${ALERT_STYLES.warning} flex flex-wrap items-center justify-between gap-x-3 gap-y-2`}
    >
      <span>
        <span class="font-medium">
          {t().simulator.settings.prerequisitesIgnored}.
        </span>{' '}
        {t().simulator.settings.prerequisitesIgnoredHint}
      </span>
      <button
        class="bg-card hover:bg-muted min-h-8 rounded-md border px-3 text-sm font-medium transition-colors"
        onClick={() => {
          props.onTurnOff();
        }}
        type="button"
      >
        {t().simulator.settings.turnOff}
      </button>
    </div>
  );
};

export const GraduationAlert = (props: GraduationAlertProps) => {
  const { t } = useLanguage();
  const names = useCourseNames();

  const e = () => props.eligibility;
  const showAlert = () =>
    e().credits3yr || e().credits4yr || e().graduated3yr || e().graduated4yr;

  return (
    <Show when={showAlert()}>
      <div class="space-y-2">
        <Show when={e().graduated3yr || e().graduated4yr}>
          <div class={ALERT_STYLES.successBold}>{t().simulator.graduated}</div>
        </Show>
        <Show when={e().canGrad3yr && !e().canGrad4yr && !e().graduated3yr}>
          <div class={ALERT_STYLES.success}>{t().simulator.eligible3yr}</div>
        </Show>
        <Show when={e().credits3yr && !e().canGrad3yr}>
          <div class={ALERT_STYLES.warning}>
            {interpolate(t().simulator.missing3yr, {
              courses: props.missingMandatory3yr
                .map((name) => names().courseName(name))
                .join(', '),
            })}
          </div>
        </Show>
        <Show when={e().canGrad4yr && !e().graduated4yr}>
          <div class={ALERT_STYLES.success}>{t().simulator.eligible4yr}</div>
        </Show>
        <Show when={e().credits4yr && !e().canGrad4yr}>
          <div class={ALERT_STYLES.warning}>
            {interpolate(t().simulator.missing4yr, {
              courses: props.missingMandatory4yr
                .map((name) => names().courseName(name))
                .join(', '),
            })}
          </div>
        </Show>
      </div>
    </Show>
  );
};

// After a setup past the first semester: the required courses are marked,
// and the electives the student passed are the part left to them.
export const ElectivesHint = (props: {
  /** How many required courses the setup marked as passed. */
  count: number;
  onDismiss: () => void;
  onShowElectives: () => void;
}) => {
  const { language, t } = useLanguage();
  return (
    <div
      class={`${ALERT_STYLES.info} flex flex-wrap items-center justify-between gap-x-3 gap-y-2`}
      role="status"
    >
      <span>
        {formatCount(t().simulator.setup.passedHint, {
          count: props.count,
          language: language(),
        })}
      </span>
      <span class="flex flex-wrap gap-2">
        <button
          class="bg-card text-foreground hover:bg-muted min-h-8 rounded-md border px-3 text-sm font-medium transition-colors"
          onClick={() => {
            props.onShowElectives();
          }}
          type="button"
        >
          {t().simulator.setup.showElectives}
        </button>
        <button
          class="text-foreground hover:bg-muted min-h-8 rounded-md px-3 text-sm font-medium transition-colors"
          onClick={() => {
            props.onDismiss();
          }}
          type="button"
        >
          {t().simulator.setup.dismiss}
        </button>
      </span>
    </div>
  );
};
