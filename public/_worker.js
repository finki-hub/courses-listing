/* global HTMLRewriter -- provided by the Cloudflare Workers runtime */

// Cloudflare Pages runs this for `/` only (see _routes.json). A `?course=`
// link gets that course's title, description, canonical URL and Course data
// in its HTML, for link previews and crawlers that do not run JavaScript.
// Everything else is served as is.

// The course data, loaded once per isolate.
const cache = { coursePages: undefined };

const fetchCoursePages = async (env, url) => {
  try {
    const response = await env.ASSETS.fetch(new URL('/course-pages.json', url));
    return response.ok ? await response.json() : {};
  } catch {
    return {};
  }
};

// Concurrent requests share one fetch; it never rejects.
const loadCoursePages = async (env, url) => {
  cache.coursePages ??= fetchCoursePages(env, url);
  const pages = await cache.coursePages;
  return pages ?? {};
};

const setContent = (value) => ({
  element: (element) => {
    element.setAttribute('content', value);
  },
});

const coursePageResponse = (response, page) =>
  new HTMLRewriter()
    .on('title', {
      element: (element) => {
        element.setInnerContent(page.title);
      },
    })
    .on(
      'meta[name="description"], meta[property="og:description"], meta[name="twitter:description"]',
      setContent(page.description),
    )
    .on(
      'meta[property="og:title"], meta[name="twitter:title"], meta[property="og:image:alt"]',
      setContent(page.title),
    )
    .on('meta[property="og:url"]', setContent(page.url))
    .on('link[rel="canonical"]', {
      element: (element) => {
        element.setAttribute('href', page.url);
      },
    })
    .on('head', {
      element: (element) => {
        element.append(
          `<script type="application/ld+json">${page.jsonLd}</script>`,
          { html: true },
        );
      },
    })
    .transform(response);

const worker = {
  async fetch(request, env) {
    const response = await env.ASSETS.fetch(request);
    const url = new URL(request.url);
    const course = url.searchParams.get('course');
    if (
      !course ||
      url.pathname !== '/' ||
      !response.ok ||
      !response.headers.get('content-type')?.includes('text/html')
    ) {
      return response;
    }

    const pages = await loadCoursePages(env, url);
    const page = pages[course.trim().toLocaleLowerCase()];
    return page ? coursePageResponse(response, page) : response;
  },
};

export default worker;
