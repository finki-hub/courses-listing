// Where a visit came from, as a fixed category. The referrer itself is never sent.

// Checked in order: Gemini and Copilot live on search engines' domains.
const REFERRER_DOMAINS = [
  ['internal', ['finki-hub.com']],
  ['finki', ['finki.ukim.mk']],
  ['discord', ['discord.com', 'discord.gg', 'discordapp.com']],
  [
    'ai',
    [
      'chat.mistral.ai',
      'chatgpt.com',
      'claude.ai',
      'copilot.microsoft.com',
      'deepseek.com',
      'gemini.google.com',
      'grok.com',
      'openai.com',
      'perplexity.ai',
    ],
  ],
  [
    'search',
    [
      'bing.com',
      'duckduckgo.com',
      'ecosia.org',
      'kagi.com',
      'qwant.com',
      'search.brave.com',
      'search.yahoo.com',
      'startpage.com',
      'yandex.com',
      'yandex.ru',
    ],
  ],
  [
    'social',
    [
      'facebook.com',
      'instagram.com',
      'linkedin.com',
      'lnkd.in',
      'messenger.com',
      'reddit.com',
      't.co',
      't.me',
      'threads.com',
      'threads.net',
      'tiktok.com',
      'twitter.com',
      'x.com',
      'youtube.com',
    ],
  ],
] as const;

// Exact hosts, so Classroom or Gmail do not count as a search.
const GOOGLE_SEARCH = /^(?:w{3}\.)?google\.(?:[a-z]{2,3}|com?\.[a-z]{2})$/u;

export type ReferrerKind =
  'direct' | 'other' | (typeof REFERRER_DOMAINS)[number][0];

// How the SDK marks a pageview made by the site's own router.
const NAVIGATION_TYPES: ReadonlySet<unknown> = new Set([
  'popstate',
  'pushState',
  'replaceState',
]);

export const referrerKind = (referrer: string): ReferrerKind => {
  if (referrer === '') return 'direct';
  let hostname: string;
  try {
    ({ hostname } = new URL(referrer));
  } catch {
    return 'other';
  }
  if (GOOGLE_SEARCH.test(hostname)) return 'search';
  const match = REFERRER_DOMAINS.find(([, domains]) =>
    domains.some(
      (domain) => hostname === domain || hostname.endsWith(`.${domain}`),
    ),
  );
  return match?.[0] ?? 'other';
};

export const pageviewReferrerKind = (navigationType: unknown): ReferrerKind => {
  if (NAVIGATION_TYPES.has(navigationType)) return 'internal';
  return referrerKind('document' in globalThis ? document.referrer : '');
};
