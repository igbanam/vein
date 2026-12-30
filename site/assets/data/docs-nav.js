// Adding a page: follow docs/website.md ("Adding a docs page"); site/docs/index.html's cards must match.
// The docs navigation: groups, pages, order. Pure data and helpers (no DOM).
// The sidebar, the pager, the search crawl and the docs index cards all follow this order.
// A page lives at docs/<slug>/index.html.

export const DOCS = [
  {
    group: 'Start',
    pages: [
      { slug: 'introduction', title: 'Introduction', summary: 'What Vein is, what it aims for, and what it is not trying to be.' },
      { slug: 'status', title: 'Status and roadmap', summary: 'What is built, what is being built, and what comes later.' },
      { slug: 'installation', title: 'Installation', summary: 'Getting the Blood toolchain and the vein command onto your machine.' },
      { slug: 'first-pulse', title: 'First Pulse', summary: 'The tutorial: a small blog, from an empty folder to a live page behind sign-in.' },
    ],
  },
  {
    group: 'Concepts',
    pages: [
      { slug: 'the-app', title: 'The app', summary: 'The folder layout, the one binary, configuration and credentials.' },
      { slug: 'routing', title: 'Routing and controllers', summary: 'Services as controllers, routes as annotations, and the composition root.' },
      { slug: 'models', title: 'Models and records', summary: 'Validations that need no database, records over SQL, and migrations.' },
      { slug: 'views', title: 'Views and templates', summary: 'Tagged HTML strings that escape by default, layouts and view helpers.' },
      { slug: 'rich-text', title: 'Rich text', summary: 'Formatted text written in the Lexxy editor, sanitised on write and on render, with files embedded by signed reference.' },
      { slug: 'live-updates', title: 'Live updates', summary: 'Turbo frames and streams, and broadcasts that reach every open page.' },
      { slug: 'channels', title: 'Channels', summary: 'WebSocket channels: two-way messages with a page, denied by default.' },
      { slug: 'pipeline', title: 'The request pipeline', summary: 'What happens to a request before and after your action runs.' },
      { slug: 'jobs', title: 'Jobs', summary: 'Work that runs outside the request: queued, retried and resumable.' },
      { slug: 'mail', title: 'Mail', summary: 'Mailers, templates and delivery.' },
      { slug: 'inbound-mail', title: 'Inbound mail', summary: 'Mail a relay hands to the app: stored once, routed by recipient, swept on a schedule.' },
      { slug: 'files', title: 'Files and media', summary: 'Uploads, signed paths, image variants and previews, on disk or in S3.' },
      { slug: 'cache', title: 'Cache', summary: 'Memory, database and Redis stores behind one set of guarantees, and rate limits.' },
      { slug: 'testing', title: 'Testing', summary: 'Browser-style request tests, a database per test and typed fixtures.' },
      { slug: 'authentication', title: 'Authentication', summary: 'Generated sign-in, sessions, password reset and API tokens.' },
      { slug: 'security', title: 'Security', summary: 'Sessions, CSRF, credentials, and what is still unaudited.' },
      { slug: 'deployment', title: 'Deployment', summary: 'The Docker image, the Kamal files, and what the deployed app does.' },
    ],
  },
  {
    group: 'Reference',
    pages: [
      { slug: 'cli', title: 'The vein command', summary: 'Generators, the server, migrations and the other subcommands.' },
      { slug: 'upgrading', title: 'Upgrading', summary: 'Moving an app to v0.7.0, step by step, and the known limits of that version.' },
      { slug: 'philosophy', title: 'Philosophy', summary: 'Convention over configuration, explicit capabilities, and the trade-offs.' },
      { slug: 'rails-to-vein', title: 'Rails to Vein', summary: 'A map from Rails ideas to their Vein counterparts.' },
      { slug: 'design', title: 'Design documents', summary: 'The design, the package contracts and the work packages on GitHub.' },
    ],
  },
];

/** Every page in reading order, each with its group name. */
export function flatPages() {
  return DOCS.flatMap((g) => g.pages.map((p) => ({ ...p, group: g.group })));
}

/** The pages before and after `slug` in reading order (null at either end or for an unknown slug). */
export function neighbours(slug) {
  const pages = flatPages();
  const i = pages.findIndex((p) => p.slug === slug);
  if (i < 0) return { prev: null, next: null };
  return { prev: i > 0 ? pages[i - 1] : null, next: i < pages.length - 1 ? pages[i + 1] : null };
}

/** A relative link to a docs page: from the docs index (`fromIndex`) or from another docs page. */
export function hrefFor(slug, fromIndex) {
  return fromIndex ? `${slug}/` : `../${slug}/`;
}
