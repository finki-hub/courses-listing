import { type Language, translations } from './i18n.ts';

const openGraphLocales: Record<Language, string> = {
  en: 'en_GB',
  mk: 'mk_MK',
  sq: 'sq_AL',
  tr: 'tr_TR',
};

const getPageMetadata = (language: Language) => {
  const t = translations[language];
  return {
    author: t.brand,
    description: t.metadataDescription,
    language,
    locale: openGraphLocales[language],
    title: t.appTitle,
  };
};

const escapeHtml = (value: string): string =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');

export const localizeHtml = (
  html: string,
  language: Language = 'mk',
): string => {
  let localized = html;
  const entries = Object.entries(getPageMetadata(language));
  for (const [key, value] of entries) {
    localized = localized.replaceAll(`__LOCALIZED_${key.toUpperCase()}__`, () =>
      escapeHtml(value),
    );
  }
  return localized;
};

export const SITE_URL = 'https://courses.finki-hub.com';

// What a page shows on top of the listing, such as an open course, with its
// own title, description and canonical URL.
export type PageDetail = (language: Language) => {
  description: string;
  title: string;
  url: string;
};

const state: {
  detail: null | PageDetail;
  detailShown: boolean;
  language: Language;
} = { detail: null, detailShown: false, language: 'mk' };

export const updatePageMetadata = (
  language: Language,
  page: Document,
): void => {
  state.language = language;
  const metadata = getPageMetadata(language);
  const detail = state.detail?.(language);
  const title = detail?.title ?? metadata.title;
  const description = detail?.description ?? metadata.description;
  page.documentElement.lang = language;
  page.title = title;
  const tags = [
    ['meta[name="author"]', metadata.author],
    ['meta[name="description"]', description],
    ['meta[property="og:title"]', title],
    ['meta[property="og:description"]', description],
    ['meta[property="og:locale"]', metadata.locale],
    ['meta[name="twitter:title"]', title],
    ['meta[name="twitter:description"]', description],
  ] as const;
  for (const [selector, content] of tags) {
    page.head.querySelector(selector)?.setAttribute('content', content);
  }
  // The listing keeps the static canonical URL until a detail replaces it.
  if (detail === undefined && !state.detailShown) return;
  const url = detail?.url ?? SITE_URL;
  page.head
    .querySelector('meta[property="og:url"]')
    ?.setAttribute('content', url);
  page.head.querySelector('link[rel="canonical"]')?.setAttribute('href', url);
  state.detailShown = detail !== undefined;
};

export const setPageDetail = (
  detail: null | PageDetail,
  page: Document,
): void => {
  state.detail = detail;
  updatePageMetadata(state.language, page);
};
