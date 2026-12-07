#!/usr/bin/env node
import { parseSitemap, pageInfo, buildLlmsTxt } from './build.js';
import { parseRobots, rulesFor, isAllowed } from './robots.js';

const args = process.argv.slice(2);
const site = args.find((a) => !a.startsWith('--'));
const limit = Number((args.find((a) => a.startsWith('--limit=')) || '--limit=50').split('=')[1]);
if (!site) {
  console.error('Usage: llms-txt <site or sitemap URL> [--limit=50] > llms.txt');
  process.exit(1);
}

const get = async (url) => {
  const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(15000), headers: { 'user-agent': 'llms-txt (+https://github.com/ioank/llms-txt)' } });
  if (!res.ok) throw new Error(`${url} returned ${res.status}`);
  return res.text();
};

const base = new URL(/^https?:\/\//.test(site) ? site : `https://${site}`);
const sitemapUrl = /\.xml($|\?)/.test(base.pathname) ? base.href : `${base.origin}/sitemap.xml`;

// Respect the site's robots.txt for our user agent (or *).
const robotsRules = async () => {
  const res = await fetch(`${base.origin}/robots.txt`, { redirect: 'follow', signal: AbortSignal.timeout(10000) });
  if (res.status >= 500) throw new Error(`robots.txt returned ${res.status}, so crawlers should wait. Nothing was fetched; try again later.`);
  return res.ok ? rulesFor(parseRobots(await res.text()), 'llms-txt').rules : [];
};

try {
  const rules = await robotsRules();
  const allowed = (url) => { const u = new URL(url); return isAllowed(rules, u.pathname + u.search); };
  if (!allowed(base.origin + '/')) throw new Error('robots.txt asks crawlers not to read this site, so nothing was fetched.');

  let { isIndex, locs } = parseSitemap(await get(sitemapUrl));
  if (isIndex) {
    const urls = [];
    for (const sm of locs.slice(0, 10)) urls.push(...parseSitemap(await get(sm)).locs);
    locs = urls;
  }
  const unique = [...new Set(locs)];
  const blocked = unique.filter((u) => !allowed(u)).length;
  locs = unique.filter(allowed).filter((u) => !/\.(xml|pdf|jpe?g|png|gif|webp|svg|zip)(\?|$)/i.test(u)).slice(0, limit);

  const home = pageInfo(await get(base.origin + '/'));
  const pages = [];
  for (let i = 0; i < locs.length; i += 4) {
    const batch = await Promise.all(locs.slice(i, i + 4).map(async (url) => {
      try { return { url, ...pageInfo(await get(url)) }; } catch { return null; }
    }));
    pages.push(...batch.filter((p) => p && !p.noindex));
    process.stderr.write(`\rRead ${Math.min(i + 4, locs.length)} of ${locs.length} pages`);
  }
  process.stderr.write('\n');
  if (blocked) process.stderr.write(`Skipped ${blocked} page(s) because robots.txt asks crawlers not to read them.\n`);

  const name = home.siteName || (home.title.split(/\s[|\-–—]\s/).pop() || base.hostname);
  process.stdout.write(buildLlmsTxt({ name, summary: home.description, pages }));
} catch (e) {
  console.error(`\nFailed: ${e.message}`);
  process.exit(1);
}
