import {
  type CatalogAccreditation,
  isInactiveAccreditation,
} from '../types/course.ts';
import { en } from './locales/en.ts';
import { mk } from './locales/mk.ts';
import { sq } from './locales/sq.ts';
import { tr } from './locales/tr.ts';

export type Language = 'en' | 'mk' | 'sq' | 'tr';

export type Translations = Localized<typeof en>;
type Localized<T> = T extends string
  ? string
  : { readonly [Key in keyof T]: Localized<T[Key]> };

export const translations: Record<Language, Translations> = { en, mk, sq, tr };

export const languageNames = {
  en: 'English',
  mk: 'Македонски',
  sq: 'Shqip',
  tr: 'Türkçe',
} as const satisfies Record<Language, string>;

export const languageLocales: Record<Language, string> = {
  en: 'en-GB',
  mk: 'mk-MK',
  sq: 'sq-AL',
  tr: 'tr-TR',
};

export const isLanguage = (value: unknown): value is Language =>
  typeof value === 'string' && Object.hasOwn(translations, value);

export const interpolate = (
  template: string,
  values: Record<string, number | string>,
): string =>
  template.replaceAll(/\{(?<key>\w+)\}/gu, (match, ...args) => {
    const { key } = args.at(-1) as { key: string };
    return String(values[key] ?? match);
  });

export type CountTranslations = {
  readonly one: string;
  readonly other: string;
};

// Chrome ships no Macedonian or Albanian number and date data, so Intl silently
// falls back to the browser's own locale. Those languages are then formatted as
// en-US with their own separators. Albanian groups only from five digits.
const FALLBACK_SEPARATORS: Partial<
  Record<
    Language,
    { decimal: string; group: string; useGrouping: 'auto' | 'min2' }
  >
> = {
  mk: { decimal: ',', group: '.', useGrouping: 'auto' },
  sq: { decimal: ',', group: '\u{A0}', useGrouping: 'min2' },
};

export const formatNumber = (
  value: number,
  language: Language,
  options?: Intl.NumberFormatOptions,
): string => {
  const locale = languageLocales[language];
  const separators = FALLBACK_SEPARATORS[language];
  return !separators || Intl.NumberFormat.supportedLocalesOf(locale).length > 0
    ? new Intl.NumberFormat(locale, options).format(value)
    : new Intl.NumberFormat('en-US', {
        ...options,
        useGrouping: separators.useGrouping,
      })
        .formatToParts(value)
        .map(({ type, value: text }) =>
          type === 'decimal' || type === 'group' ? separators[type] : text,
        )
        .join('');
};

export const formatCount = (
  messages: CountTranslations,
  {
    count,
    language,
    values = {},
  }: {
    count: number;
    language: Language;
    values?: Record<string, number | string>;
  },
): string => {
  const category = new Intl.PluralRules(languageLocales[language]).select(
    count,
  );
  return interpolate(messages[category === 'one' ? 'one' : 'other'], {
    ...values,
    count: formatNumber(count, language),
  });
};

export const getTagLabel = (tag: string, t: Translations): string =>
  Object.hasOwn(t.tagLabels, tag)
    ? t.tagLabels[tag as keyof Translations['tagLabels']]
    : tag;

// A program's name in its accreditation: the deactivated ones (2011, 2013)
// reused some codes (ke, pit) for programs that differ from the later ones.
// Without an accreditation, the active programs' names.
export const getStudyProgramName = (
  program: string,
  t: Translations,
  accreditation: CatalogAccreditation | null,
): string | undefined => {
  const names: Record<string, string> =
    accreditation !== null && isInactiveAccreditation(accreditation)
      ? t.studyPrograms2013
      : t.studyPrograms;
  return Object.hasOwn(names, program) ? names[program] : undefined;
};
