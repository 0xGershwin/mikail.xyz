// Astro integration: after the build, scan every HTML file in dist/ and fail the build
// if an external <a> (http/https) is missing target="_blank" or rel="noopener noreferrer".
// Catches links that come in through set:html strings as well as components and markdown.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function badExternalLinks(html) {
  const bad = [];
  for (const m of html.matchAll(/<a\b[^>]*>/gi)) {
    const tag = m[0];
    const href = /\shref=["']?([^"'\s>]+)/i.exec(tag)?.[1] ?? '';
    if (!/^https?:\/\//i.test(href)) continue;
    const target = /\starget=["']?([^"'\s>]+)/i.exec(tag)?.[1];
    const rel = (/\srel=["']([^"']*)["']/i.exec(tag)?.[1] ?? '').split(/\s+/);
    if (target !== '_blank' || !rel.includes('noopener') || !rel.includes('noreferrer')) bad.push(href);
  }
  return bad;
}

export default function checkExternal() {
  return {
    name: 'check-external-links',
    hooks: {
      'astro:build:done': ({ dir, logger }) => {
        const root = fileURLToPath(dir);
        const problems = [];
        const scan = (d) => {
          for (const f of fs.readdirSync(d, { withFileTypes: true })) {
            const p = path.join(d, f.name);
            if (f.isDirectory()) scan(p);
            else if (f.name.endsWith('.html')) for (const h of badExternalLinks(fs.readFileSync(p, 'utf8'))) problems.push(`${path.relative(root, p)}: ${h}`);
          }
        };
        scan(root);
        if (problems.length) throw new Error(`External links without target="_blank" rel="noopener noreferrer":\n${problems.join('\n')}`);
        logger.info('every external link opens in a new tab with rel="noopener noreferrer"');
      },
    },
  };
}
