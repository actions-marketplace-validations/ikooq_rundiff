/**
 * The Content-Security-Policy of the page, in one place. The local server sends it as a
 * header; GitHub Pages cannot set headers, so index.html carries the same policy in a
 * <meta> element (a test keeps the two equal).
 *
 * The page loads its own scripts and styles, talks only to api.github.com, and draws
 * images from data: URLs. Nothing inline runs: no 'unsafe-inline' and no 'unsafe-eval'.
 */
const DIRECTIVES = [
  ['default-src', "'self'"],
  ['connect-src', 'https://api.github.com'],
  ['script-src', "'self'"],
  ['style-src', "'self'"],
  ['img-src', "'self' data:"],
  ['object-src', "'none'"],
  ['base-uri', "'none'"],
];

/** What a <meta> element can enforce. */
export const META_POLICY = DIRECTIVES.map(([name, value]) => `${name} ${value}`).join('; ');

/** Browsers ignore frame-ancestors in a <meta> element, so only the header can forbid framing. */
export const HEADER_POLICY = `${META_POLICY}; frame-ancestors 'none'`;
