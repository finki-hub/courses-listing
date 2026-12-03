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
    const { posthog } = await import('posthog-js');
    posthog.init(
      key,
      createAnalyticsConfig(key, host, import.meta.env['VITE_APP_REVISION']),
    );
    return posthog;
  });
};
