# llms-txt

Drafts an [`llms.txt`](https://llmstxt.org) file for a website from its sitemap.

`llms.txt` is a short Markdown file at the root of a site that gives AI assistants a clean list of your important pages, with a line on what each one is about. It is a proposed standard, not an official one, and support across AI tools is still uneven. But it is cheap to add and easy to keep up to date.

This tool reads your sitemap, visits each page, takes its title and meta description, and writes the file for you. You then edit it by hand.

## Use it

Needs Node.js 18 or newer. No dependencies.

```
git clone https://github.com/ioank/llms-txt
cd llms-txt
node src/cli.js example.com > llms.txt
```

It looks for `/sitemap.xml`. You can also pass the sitemap URL directly: `node src/cli.js https://example.com/sitemap_index.xml`.

By default it reads the first 50 pages. Change that with `--limit=100`.

Example output:

```
# Example Co

> What we do, taken from the homepage meta description.

## Pages

- [About us](https://example.com/about): Who we are and how we work.
- [Contact](https://example.com/contact): Ways to reach us.

## Blog

- [Choosing a CRM](https://example.com/blog/choosing-a-crm): What to compare before you buy.
```

## Then edit it

The draft is only as good as your titles and descriptions. Before you upload it:

- remove pages nobody needs (thank-you pages, tag archives, legal boilerplate)
- put the most important pages first
- rewrite any description that is vague or missing

Upload the result to the root of your site, so it opens at `https://yoursite.com/llms.txt`.

## Limits

- It reads the site's `robots.txt` first and skips anything it asks crawlers to leave alone (user agent `llms-txt`, or `*`).
- Pages marked `noindex` are skipped.
- Sections come from the first part of the URL path, so `/blog/...` becomes "Blog".
- It does not render JavaScript. Pages that only fill in their title with JavaScript will show the raw URL.

## Tests

```
npm test
```

## Licence

MIT. Made by [IOANK](https://ioank.com).
