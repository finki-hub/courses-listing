type Capture = (event: string, properties: Record<string, unknown>) => void;

// Reports each course chosen on the map once. The course an external link
// opened counts only if it is chosen again after another one.
export const createChoiceReporter = (
  capture: Capture,
  openedByLink: boolean,
) => {
  const reported = new Set<string>();
  let current: string | undefined;
  let skipNext = openedByLink;
  return (name: string | undefined): void => {
    const skipped = skipNext;
    skipNext = false;
    if (name === current) return;
    current = name;
    if (name === undefined || skipped || reported.has(name)) return;
    reported.add(name);
    // eslint-disable-next-line camelcase -- PostHog event props are snake_case
    capture('prerequisite_explorer_used', { result_id: name });
  };
};
