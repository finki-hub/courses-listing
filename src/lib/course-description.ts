import { z } from 'zod/v4';

import { type Language } from '@/lib/i18n';

const optionalText = z.string().nullish();

const courseDescriptionSchema = z.object({
  content: optionalText,
  // eslint-disable-next-line camelcase -- a Directus field
  content_en: optionalText,
  objectives: optionalText,
  // eslint-disable-next-line camelcase -- a Directus field
  objectives_en: optionalText,
});

export const courseDescriptionsSchema = z.object({
  data: z.array(courseDescriptionSchema),
});

export type CourseDescription = z.infer<typeof courseDescriptionSchema>;

/** A text of the description and the language it is written in. */
export type DescriptionText = { lang: 'en' | 'mk'; text: string };

const CYRILLIC_LETTER = /\p{Script=Cyrillic}/gu;
const LATIN_LETTER = /\p{Script=Latin}/gu;
const STARTS_LOWERCASE = /^\p{Lowercase_Letter}/u;
const ENDS_ITEM = /[:;]$/u;

const countMatches = (text: string, pattern: RegExp) =>
  text.matchAll(pattern).toArray().length;

// Some English fields hold a copy of the Macedonian text.
const isEnglish = (text: string) =>
  countMatches(text, LATIN_LETTER) > countMatches(text, CYRILLIC_LETTER);

// Many texts come from PDFs that break lines in the middle of a sentence. A
// line that starts with a lowercase letter continues the one before it, unless
// that one introduces or ends a list item.
export const joinWrappedLines = (text: string): string => {
  const lines: string[] = [];
  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim();
    if (line === '') continue;
    const previous = lines.at(-1);
    if (
      previous !== undefined &&
      STARTS_LOWERCASE.test(line) &&
      !ENDS_ITEM.test(previous)
    )
      lines[lines.length - 1] = `${previous} ${line}`;
    else lines.push(line);
  }
  return lines.join('\n');
};

// English in English, when there is one; the Macedonian original otherwise.
const pickText = (
  macedonian: null | string | undefined,
  english: null | string | undefined,
  language: Language,
): DescriptionText | undefined => {
  if (language === 'en' && english && isEnglish(english))
    return { lang: 'en', text: joinWrappedLines(english) };
  const text = joinWrappedLines(macedonian ?? '');
  return text === '' ? undefined : { lang: 'mk', text };
};

export const getDescriptionTexts = (
  description: CourseDescription,
  language: Language,
) => ({
  content: pickText(description.content, description.content_en, language),
  objectives: pickText(
    description.objectives,
    description.objectives_en,
    language,
  ),
});

// About how many characters fit on a line of the panel.
const LINE_LENGTH = 75;

// Roughly how many lines a text takes in the panel.
export const estimateLines = (text: string): number =>
  text
    .split('\n')
    .reduce(
      (total, line) =>
        total + Math.max(1, Math.ceil(line.length / LINE_LENGTH)),
      0,
    );
