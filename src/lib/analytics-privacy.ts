/* eslint-disable camelcase -- PostHog's configuration and wire fields use snake_case. */
import type { CaptureResult, PostHogConfig } from 'posthog-js';

import { sanitizeException } from './analytics-errors.ts';
import { pageviewReferrerKind } from './analytics-referrer.ts';
import { withAppRevision } from './analytics-revision.ts';

export const SERVICE = 'courses-listing';

const UUID_PATTERN = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/iu;
const VERSION_PATTERN = /^\d+\.\d+\.\d+$/u;
const ID_FIELDS = [
  'distinct_id',
  '$device_id',
  '$session_id',
  '$window_id',
  'search_attempt_id',
];
const DEVICE_FIELDS = ['$browser', '$device_type', '$os'];
const MAX_DEVICE_LENGTH = 64;

const isUuid = (value: unknown): value is string =>
  typeof value === 'string' && UUID_PATTERN.test(value);

const isString = (value: unknown): value is string => typeof value === 'string';
const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const isBoolean = (value: unknown): value is boolean =>
  typeof value === 'boolean';
const isOneOf =
  (...allowed: readonly string[]) =>
  (value: unknown): value is string =>
    typeof value === 'string' && allowed.includes(value);
const isVital = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;
// Only the metric values: the `_event` objects carry URLs and DOM targets.
const WEB_VITALS_FIELDS: Record<string, (value: unknown) => boolean> = {
  $web_vitals_CLS_value: isVital,
  $web_vitals_FCP_value: isVital,
  $web_vitals_INP_value: isVital,
  $web_vitals_LCP_value: isVital,
};
const hasVital = (input: Record<string, unknown>): boolean =>
  Object.entries(WEB_VITALS_FIELDS).some(([field, validate]) =>
    validate(input[field]),
  );
const PAGE_EVENTS = new Set(['$pageview', '$web_vitals']);
// Reduces the SDK's page URL to its origin. The app is a single page served for
// any path, so the path (like the query, hash and credentials) is never sent.
const pageFields = (url: unknown): Record<string, string> | undefined => {
  if (typeof url !== 'string') return undefined;
  try {
    const { host, protocol } = new URL(url);
    if (protocol !== 'http:' && protocol !== 'https:') return undefined;
    return {
      $current_url: `${protocol}//${host}/`,
      $host: host,
      $pathname: '/',
    };
  } catch {
    return undefined;
  }
};

const EVENT_FIELDS: Record<
  string,
  Record<string, (value: unknown) => boolean>
> = {
  // Rebuilt by sanitizeException, which needs the whole exception.
  $exception: {},
  $pageview: {},
  $web_vitals: WEB_VITALS_FIELDS,
  catalog_query_intent: { result_count: isCount },
  catalog_refinement: { result_count: isCount },
  course_saved: { result_id: isString, saved: isBoolean },
  master_layout_changed: { layout: isOneOf('curriculum', 'list') },
  plan_filled: { result_count: isCount },
  prerequisite_explorer_used: { result_id: isString },
  related_course_opened: {
    result_id: isString,
    source: isOneOf('prerequisite', 'required_for'),
  },
  result_clicked: { position: isCount, result_id: isString },
  saved_link_added: { result_count: isCount },
  saved_link_opened: { result_count: isCount },
  saved_list_shared: { result_count: isCount },
  search_zero_results: {},
  simulator_expert_mode: { enabled: isBoolean },
  simulator_shared: {},
};

const copyTechnicalFields = (
  input: Record<string, unknown>,
  properties: Record<string, unknown>,
): void => {
  for (const field of ID_FIELDS) {
    if (isUuid(input[field])) properties[field] = input[field];
  }
  for (const field of DEVICE_FIELDS) {
    const value = input[field];
    if (value !== '' && isString(value) && value.length <= MAX_DEVICE_LENGTH)
      properties[field] = value;
  }
  if (
    typeof input['$lib_version'] === 'string' &&
    VERSION_PATTERN.test(input['$lib_version'])
  ) {
    properties['$lib_version'] = input['$lib_version'];
  }
};

// Fields rebuilt from other input than their own; null drops the event.
const derivedFields = (
  event: string,
  input: Record<string, unknown>,
): null | Record<string, unknown> => {
  if (event === '$exception') return sanitizeException(input, SERVICE);
  if (!PAGE_EVENTS.has(event)) return {};
  const page = pageFields(input['$current_url']);
  if (!page) return null;
  return event === '$pageview'
    ? {
        ...page,
        referrer_kind: pageviewReferrerKind(input['navigation_type']),
      }
    : page;
};

// Rebuild both levels rather than recursively redacting an open-ended SDK payload.
// In particular, top-level $set/$set_once can bypass property-only sanitization.
export const sanitizeAnalyticsEvent = (
  event: CaptureResult | null,
  token: string,
  revision: unknown,
): CaptureResult | null => {
  if (!event || !isUuid(event.uuid)) return null;
  const fields = Object.hasOwn(EVENT_FIELDS, event.event)
    ? EVENT_FIELDS[event.event]
    : undefined;
  if (!fields) return null;
  const { properties: input } = event;
  // A report without any valid metric carries nothing worth sending.
  if (event.event === '$web_vitals' && !hasVital(input)) return null;
  const properties: Record<string, unknown> = {
    // Ask PostHog not to resolve the request IP to a location.
    $geoip_disable: true,
    $lib: 'web',
    $process_person_profile: false,
    analytics_schema_version: 2,
    service: SERVICE,
    token,
  };

  for (const [field, validate] of Object.entries(fields)) {
    if (validate(input[field])) properties[field] = input[field];
  }

  const derived = derivedFields(event.event, input);
  if (!derived) return null;
  Object.assign(properties, derived);

  copyTechnicalFields(input, properties);

  return {
    event: event.event,
    properties: withAppRevision(properties, revision),
    ...(event.timestamp instanceof Date &&
      Number.isFinite(event.timestamp.getTime()) && {
        timestamp: event.timestamp,
      }),
    uuid: event.uuid,
  };
};

export const createAnalyticsConfig = (
  token: string,
  host: string,
  revision: unknown,
): Partial<PostHogConfig> => ({
  advanced_disable_flags: true,
  api_host: host,
  autocapture: false,
  before_send: (event) => sanitizeAnalyticsEvent(event, token, revision),
  capture_exceptions: false,
  capture_heatmaps: false,
  capture_pageleave: false,
  capture_pageview: 'history_change',
  capture_performance: {
    network_timing: false,
    web_vitals: true,
    web_vitals_attribution: false,
  },
  disable_capture_url_hashes: true,
  disable_conversations: true,
  disable_external_dependency_loading: true,
  disable_scroll_properties: true,
  disable_session_recording: true,
  disable_surveys: true,
  disableDeviceModel: true,
  // These transports do not use event before_send.
  logs: { beforeSend: () => null, captureConsoleLogs: false },
  metrics: { beforeSend: () => null, network: false },
  // Keep identifiers in memory only: no cookie or storage, so a visitor is not
  // followed across page loads or sibling subdomains.
  persistence: 'memory',
  person_profiles: 'never',
  rageclick: false,
  respect_dnt: true,
  save_campaign_params: false,
  save_referrer: false,
});
