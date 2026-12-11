import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// Gershwin posts: one markdown file per post in src/content/gershwin/.
const gershwin = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/gershwin' }),
  schema: z.object({
    title: z.string(),
    type: z.enum(['flow', 'built', 'bake-off']),
    summary: z.string(),
    status: z.enum(['draft', 'published']).default('draft'),
    order: z.number(),
  }),
});

// Long pages (Folio write-up, take-home case study, GTII report).
const longform = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/longform' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
  }).passthrough(),
});

// Product pages (/campus-explorer/, /glovebox/, /puma/, /doubles-rush/): one markdown file each.
const products = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/products' }),
  schema: z.object({
    title: z.string(),
    outline: z.string(),
    description: z.string(),
    icon: z.string(),
    meta: z.string(),
    status: z.string(),
    // null = no confirmed public link yet: renders a clearly marked placeholder
    live: z.object({ label: z.string(), url: z.string().nullable() }).nullable().default(null),
    notes: z.array(z.string()).default([]),
  }),
});

export const collections = { gershwin, longform, products };
