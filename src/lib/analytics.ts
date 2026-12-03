import { startAnalytics } from './analytics-client.ts';
import { createAnalyticsConfig } from './analytics-privacy';

const DEFAULT_HOST = 'https://eu.i.posthog.com';

const readEnv = (value: unknown): string =>
  typeof value === 'string' ? value : '';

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
      import('posthog-js/dist/web-vitals').catch(() => undefined),
    ]);
    posthog.init(
      key,
      createAnalyticsConfig(key, host, import.meta.env['VITE_APP_REVISION']),
    );
    return posthog;
  });
};
