import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSitemap, pageInfo, buildLlmsTxt } from '../src/build.js';

test('reads sitemaps and indexes', () => {
  assert.deepEqual(parseSitemap('<urlset><url><loc> https://a.com/x </loc></url></urlset>'), { isIndex: false, locs: ['https://a.com/x'] });
  assert.equal(parseSitemap('<sitemapindex><sitemap><loc>https://a.com/s.xml</loc></sitemap></sitemapindex>').isIndex, true);
});

test('reads title, description and noindex', () => {
  const p = pageInfo('<title>About &amp; team | Acme</title><meta content="We make things." name="description"><meta name="robots" content="noindex">');
  assert.equal(p.title, 'About & team | Acme');
  assert.equal(p.description, 'We make things.');
  assert.equal(p.noindex, true);
});

test('prefers og:title', () => {
  assert.equal(pageInfo('<title>Long | Acme</title><meta property="og:title" content="Short">').title, 'Short');
});

test('builds grouped output', () => {
  const pages = ['/', '/about', '/blog/a', '/blog/b', '/blog/c'].map((p) => ({ url: 'https://a.com' + p, title: p, description: '' }));
  const out = buildLlmsTxt({ name: 'Acme', summary: 'We make things.', pages });
  assert.match(out, /^# Acme\n\n> We make things\.\n\n## Pages\n/);
  assert.match(out, /## Blog\n\n- \[\/blog\/a\]/);
});

test('robots rules filter pages', async () => {
  const { parseRobots, rulesFor, isAllowed } = await import('../src/robots.js');
  const rules = rulesFor(parseRobots('User-agent: *\nDisallow: /private/\n\nUser-agent: llms-txt\nDisallow: /drafts/'), 'llms-txt').rules;
  assert.equal(isAllowed(rules, '/drafts/x'), false);
  assert.equal(isAllowed(rules, '/private/x'), true);
});
