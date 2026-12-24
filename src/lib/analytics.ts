import { capture, startAnalytics } from './analytics-client.ts';
import { observeErrors } from './analytics-errors.ts';
import { createAnalyticsConfig, SERVICE } from './analytics-privacy';

const DEFAULT_HOST = 'https://eu.i.posthog.com';

const readEnv = (value: unknown): string =>
  typeof value === 'string' ? value : '';

const loadWebVitals = async (): Promise<void> => {
  try {
    await import('posthog-js/dist/web-vitals');
  } catch {
    // Without the bundle the SDK only skips web vitals.
  }
};

export const initAnalytics = (): void => {
  const key = readEnv(import.meta.env['VITE_POSTHOG_KEY']).trim();

  if (key === '') return;

  const host =
    readEnv(import.meta.env['VITE_POSTHOG_HOST']).trim() || DEFAULT_HOST;

  void startAnalytics(async () => {
    const [{ posthog }] = await Promise.all([
      import('posthog-js'),
      // Bundled because external scripts are never loaded. Optional: a failed
      // chunk only loses web vitals, not the rest of analytics.
      loadWebVitals(),
    ]);
    posthog.init(
      key,
      createAnalyticsConfig(key, host, import.meta.env['VITE_APP_REVISION']),
    );
    return posthog;
  });
  observeErrors(SERVICE, capture);
};
