#!/usr/bin/env node
import { parseSitemap, pageInfo, buildLlmsTxt } from './build.js';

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

try {
  let { isIndex, locs } = parseSitemap(await get(sitemapUrl));
  if (isIndex) {
    const urls = [];
    for (const sm of locs.slice(0, 10)) urls.push(...parseSitemap(await get(sm)).locs);
    locs = urls;
  }
  locs = [...new Set(locs)].filter((u) => !/\.(xml|pdf|jpe?g|png|gif|webp|svg|zip)(\?|$)/i.test(u)).slice(0, limit);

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

  const name = home.siteName || (home.title.split(/\s[|\-–—]\s/).pop() || base.hostname);
  process.stdout.write(buildLlmsTxt({ name, summary: home.description, pages }));
} catch (e) {
  console.error(`\nFailed: ${e.message}`);
  process.exit(1);
}
