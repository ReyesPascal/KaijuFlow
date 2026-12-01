/**
 * The settings app's page addresses (spec #323, #324). Each answers with the app's page, ahead of the manifest-key
 * routes, which answer 404 JSON for any first path segment that isn't a manifest key. The app's own list is
 * ui/src/app/pages.ts; the browser test (tests/integration/ui-shell.mjs) loads every page it links.
 * The old settings app stays at /old/ until it is retired (#341).
 */
export const UI_PAGE_SEGMENTS = ['status', 'indexers', 'usenet', 'results', 'playback', 'install', 'account', 'setup'] as const;

/** A path the new app answers: one of its pages, or below one (the setup steps). */
export const UI_PAGE_PATH = new RegExp(`^/(?:${UI_PAGE_SEGMENTS.join('|')})(?:/.*)?$`);

/** The old app, at its fallback address. */
export const OLD_UI_PATH = /^\/old(?:\/.*)?$/;
