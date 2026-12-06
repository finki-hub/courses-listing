import solid from '@solidjs/vite-plugin';
import tailwindcss from '@tailwindcss/vite';
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import process from 'node:process';

import { localizeHtml } from './src/lib/page-metadata.ts';

const posthogModulePattern = /node_modules[\\/]posthog-js[\\/]/u;

const SITE_URL = 'https://courses.finki-hub.com';
const COURSES_URL = 'https://data.finki-hub.com/catalog/courses.json';

// The same link value as getCourseLinkValue: either accreditation's code, or the name.
const courseLinkValue = (course) =>
  [course['2023-code'], course['2018-code']].find(Boolean) ?? course.name;

const escapeXml = (value) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');

const fetchCourses = async () => {
  const response = await fetch(COURSES_URL, {
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
};

// Every course is its own page (`/?course=CODE`); a failed fetch is retried,
// and still publishes the listing itself.
const fetchCourseUrls = async (attempts = 3) => {
  try {
    const courses = await fetchCourses();
    return [
      ...new Set(
        courses.map(
          (course) =>
            `${SITE_URL}/?course=${encodeURIComponent(courseLinkValue(course))}`,
        ),
      ),
    ];
  } catch (error) {
    if (attempts > 1) return fetchCourseUrls(attempts - 1);
    process.emitWarning(`sitemap: courses unavailable (${String(error)})`);
    return [];
  }
};

const seoFiles = {
  apply: 'build',
  name: 'seo-files',
  async writeBundle(options, bundle) {
    const index = bundle['index.html'];
    if (index?.type !== 'asset' || !options.dir) return;
    const urls = [`${SITE_URL}/`, ...(await fetchCourseUrls())];
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- Vite's own output directory.
    writeFileSync(
      join(options.dir, 'sitemap.xml'),
      [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ...urls.map((url) => `  <url><loc>${escapeXml(url)}</loc></url>`),
        '</urlset>',
        '',
      ].join('\n'),
    );
    // Cloudflare Pages serves 404.html with a 404 status for unknown paths
    // instead of falling back to index.html with a 200.
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- Vite's own output directory.
    writeFileSync(
      join(options.dir, '404.html'),
      String(index.source).replace(
        '<head>',
        '<head>\n    <meta name="robots" content="noindex" />',
      ),
    );
  },
};

export default function config() {
  return {
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'posthog',
                test: posthogModulePattern,
              },
            ],
          },
        },
      },
    },
    define: {
      // The deployment workflow checks out the triggering commit before this build.
      // Local/non-GitHub builds intentionally have no trusted revision.
      'import.meta.env.VITE_APP_REVISION': JSON.stringify(
        process.env.GITHUB_ACTIONS === 'true'
          ? (process.env.GITHUB_SHA ?? '')
          : '',
      ),
    },
    plugins: [
      tailwindcss(),
      solid(),
      {
        name: 'localized-metadata',
        transformIndexHtml: (html) => localizeHtml(html),
      },
      seoFiles,
    ],
    resolve: {
      alias: {
        '@': resolve(import.meta.dirname, './src'),
      },
    },
  };
}
