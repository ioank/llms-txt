// Pure helpers: turn sitemap XML and page HTML into an llms.txt draft.

const decode = (s) => s
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ').trim();

export function parseSitemap(xml) {
  const locs = [...String(xml).matchAll(/<loc>\s*([\s\S]*?)\s*<\/loc>/gi)].map((m) => decode(m[1]));
  return { isIndex: /<sitemapindex[\s>]/i.test(xml), locs };
}

function meta(html, attr, name) {
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
    const tag = m[0];
    const key = tag.match(new RegExp(`${attr}\\s*=\\s*["']([^"']*)["']`, 'i'));
    if (key && key[1].toLowerCase() === name) {
      const c = tag.match(/content\s*=\s*("([^"]*)"|'([^']*)')/i);
      if (c) return decode(c[2] ?? c[3]);
    }
  }
  return '';
}

export function pageInfo(html) {
  const t = String(html).match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return {
    title: meta(html, 'property', 'og:title') || (t ? decode(t[1]) : ''),
    description: meta(html, 'name', 'description') || meta(html, 'property', 'og:description'),
    siteName: meta(html, 'property', 'og:site_name'),
    noindex: /noindex/i.test(meta(html, 'name', 'robots')),
  };
}

// Group by first path segment when a section has 3 or more pages.
export function section(url, counts) {
  const seg = new URL(url).pathname.split('/').filter(Boolean)[0] || '';
  if (!seg || counts[seg] < 3) return 'Pages';
  return seg.replace(/[-_]+/g, ' ').replace(/\.html?$/, '').replace(/^\w/, (c) => c.toUpperCase());
}

export function buildLlmsTxt({ name, summary, pages }) {
  const counts = {};
  for (const p of pages) {
    const seg = new URL(p.url).pathname.split('/').filter(Boolean)[0] || '';
    counts[seg] = (counts[seg] || 0) + 1;
  }
  const groups = new Map();
  for (const p of pages) {
    const s = section(p.url, counts);
    if (!groups.has(s)) groups.set(s, []);
    groups.get(s).push(p);
  }
  const order = ['Pages', ...[...groups.keys()].filter((k) => k !== 'Pages').sort()];
  let out = `# ${name}\n`;
  if (summary) out += `\n> ${summary}\n`;
  for (const key of order) {
    if (!groups.has(key)) continue;
    out += `\n## ${key}\n\n`;
    for (const p of groups.get(key)) {
      out += `- [${p.title || p.url}](${p.url})${p.description ? `: ${p.description}` : ''}\n`;
    }
  }
  return out;
}
