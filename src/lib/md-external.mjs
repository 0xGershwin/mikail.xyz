// Markdown plugin (Sätteri hast plugin, Astro 7's default Markdown processor): external
// links (http/https) open in a new tab with rel="noopener noreferrer". Existing rel tokens stay.
export const externalLinks = {
  name: 'external-links',
  element: {
    filter: ['a'],
    visit(node, ctx) {
      const href = String(node.properties?.href ?? '');
      if (!/^https?:\/\//i.test(href)) return;
      const rel = new Set([].concat(node.properties?.rel ?? []).flatMap((r) => String(r).split(/\s+/)).filter(Boolean));
      rel.add('noopener'); rel.add('noreferrer');
      ctx.setProperty(node, 'target', '_blank');
      ctx.setProperty(node, 'rel', [...rel]);
    },
  },
};
