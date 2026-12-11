// Every link that leaves the site opens in a new tab without leaking the opener or referrer.
// Spread into an <a>: <a href={url} {...EXT}>. Markdown links get the same treatment from
// src/lib/md-external.mjs, and the build fails if any external <a> in dist/ lacks it
// (src/lib/check-external.mjs).
export const EXT = { target: '_blank', rel: 'noopener noreferrer' } as const;
export const isExternal = (href: string) => /^https?:\/\//i.test(href);
