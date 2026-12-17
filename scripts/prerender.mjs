// Injects the build-time markup from src/prerender.tsx into the built HTML,
// writing one file per public route. Run after `vite build` and the SSR build.
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';

const DIST = 'dist';
const shell = readFileSync(join(DIST, 'index.html'), 'utf8');

const { render, faqs, posts } = await import('../dist-ssr/prerender.js');
const routes = render();

// The FAQPage block in index.html is a placeholder; the real one is written
// here from the same array the page renders, so the answer an engine quotes
// and the answer a person reads can never disagree.
const faqLd = JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faqs.map(f => ({
    '@type': 'Question',
    name: f.q,
    acceptedAnswer: { '@type': 'Answer', text: f.a },
  })),
}, null, 2);

// Swap the title, description and canonical URL per route, so /privacy and
// /terms stop claiming to be the landing page in search results and link
// previews. The canonical is what tells Google chumoku.co, not the old
// hershymedia.com that still redirects here, is the address to index.
const retitle = (html, title, description, path) =>
  html
    .replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`)
    .replace(/(<link rel="canonical" href=")[^"]*(")/, `$1https://chumoku.co${path}$2`)
    .replace(/(<meta property="og:url" content=")[^"]*(")/, `$1https://chumoku.co${path}$2`)
    .replace(
      /(<meta name="description" content=")[^"]*(")/,
      `$1${description.replace(/"/g, '&quot;')}$2`,
    );

// Each page is a file of its own, asked for by the main one. Named in the head it
// comes at the same time instead of after: the app for whoever is signed in on
// this device, the page itself for everyone else.
const files = readdirSync(join(DIST, 'assets'));
const file = name => {
  const f = files.find(x => x.startsWith(`${name}-`) && x.endsWith('.js'));
  if (!f) throw new Error(`No ${name} file in the build - was the page renamed?`);
  return `/assets/${f}`;
};
const PAGE = { '/privacy': 'PrivacyPolicy', '/terms': 'TermsOfService' };
const early = path => {
  const own = file(path === '/' ? 'LandingPage' : PAGE[path] ?? 'BlogPage');
  if (path !== '/') return `<link rel="modulepreload" href="${own}">`;
  return `<script>(function(){var a=0;try{for(var k in localStorage)if(/^sb-.*-auth-token$/.test(k))a=1}catch(e){}var l=document.createElement('link');l.rel='modulepreload';l.href=a?'${file('TrackerApp')}':'${own}';document.head.appendChild(l)})()</script>`;
};

let count = 0;
for (const route of routes) {
  if (!route.html || route.html.length < 500) {
    throw new Error(`Prerender produced almost nothing for ${route.path} - refusing to ship an empty page`);
  }

  let page = retitle(shell, route.title, route.description, route.path);
  const before = page;
  // A route may bring its own structured data - a guide carries an Article and
  // its own questions. Anything that does not inherits the landing page's FAQ.
  const ld = route.jsonLd ? JSON.stringify(route.jsonLd, null, 2) : faqLd;
  page = page.replace(
    /<script type="application\/ld\+json">\s*\{\s*"@context": "https:\/\/schema\.org",\s*"@type": "FAQPage"[\s\S]*?<\/script>/,
    `<script type="application/ld+json">\n${ld}\n    </script>`,
  );
  if (page === before) {
    throw new Error('Could not find the FAQPage block to replace - the placeholder in index.html has moved');
  }
  page = page.replace('</head>', `  ${early(route.path)}\n  </head>`);
  page = page.replace('<div id="root"></div>', `<div id="root">${route.html}</div>`);
  if (!page.includes('id="root">')) {
    throw new Error(`Could not find the root div to fill for ${route.path}`);
  }

  // "/" is index.html; every other route becomes a directory with its own
  // index.html, which is what static hosting serves for a clean URL.
  const out = route.path === '/' ? join(DIST, 'index.html') : join(DIST, route.path, 'index.html');
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, page);
  console.log(`  prerendered ${route.path.padEnd(10)} ${(route.html.length / 1024).toFixed(1)} KB of markup -> ${out}`);
  count++;
}
console.log(`prerender: ${count} routes`);

// The sitemap is generated from the routes that were just rendered, never
// hand-written. The checked-in version listed three URLs and went stale the
// moment a page was added, which is the failure mode a hand-kept index of a
// growing thing always has. There is no public/sitemap.xml any more: this is
// the only one, and it cannot disagree with what shipped.
const today = new Date().toISOString().slice(0, 10);
const sitemap = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...routes.map(r => [
    '  <url>',
    `    <loc>https://chumoku.co${r.path === '/' ? '/' : r.path}</loc>`,
    `    <lastmod>${today}</lastmod>`,
    `    <changefreq>${r.changefreq ?? (r.path === '/' ? 'weekly' : 'yearly')}</changefreq>`,
    `    <priority>${r.priority ?? (r.path === '/' ? '1.0' : '0.3')}</priority>`,
    '  </url>',
  ].join('\n')),
  '</urlset>',
  '',
].join('\n');
writeFileSync(join(DIST, 'sitemap.xml'), sitemap);
console.log(`sitemap: ${routes.length} urls -> ${join(DIST, 'sitemap.xml')}`);

// The feed. A blog without one cannot be followed by anything that reads feeds,
// which now includes a fair number of the aggregators that answer engines crawl.
// Generated from the same array the index page renders.
const rfc822 = iso => new Date(`${iso}T09:00:00Z`).toUTCString();
const esc = str =>
  str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const rss = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
  '  <channel>',
  '    <title>Chumoku</title>',
  '    <link>https://chumoku.co/blog</link>',
  '    <description>How short-form video actually holds people, written for the people making it.</description>',
  '    <language>en</language>',
  `    <lastBuildDate>${posts.length ? rfc822(posts[0].published) : new Date().toUTCString()}</lastBuildDate>`,
  '    <atom:link href="https://chumoku.co/rss.xml" rel="self" type="application/rss+xml" />',
  ...posts.map(p => [
    '    <item>',
    `      <title>${esc(p.h1)}</title>`,
    `      <link>https://chumoku.co/blog/${p.slug}</link>`,
    `      <guid isPermaLink="true">https://chumoku.co/blog/${p.slug}</guid>`,
    `      <pubDate>${rfc822(p.published)}</pubDate>`,
    // The summary rather than the whole post: it is the one paragraph written
    // to stand alone, which is exactly what a feed item wants.
    `      <description>${esc(p.summary)}</description>`,
    '    </item>',
  ].join('\n')),
  '  </channel>',
  '</rss>',
  '',
].join('\n');
writeFileSync(join(DIST, 'rss.xml'), rss);
console.log(`rss: ${posts.length} items -> ${join(DIST, 'rss.xml')}`);

// llms.txt lists the writing, from the same array again. public/llms.txt carries
// a marker rather than a hand-kept list, for the reason the sitemap is generated:
// a list of a growing thing, kept by hand, is a list that goes stale silently.
const LLMS_MARKER = '<!-- posts: generated by scripts/prerender.mjs -->';
const llmsPath = join(DIST, 'llms.txt');
const llms = readFileSync(llmsPath, 'utf8');
if (!llms.includes(LLMS_MARKER)) {
  throw new Error(`public/llms.txt has lost the "${LLMS_MARKER}" marker - nothing would list the posts`);
}
writeFileSync(
  llmsPath,
  llms.replace(
    LLMS_MARKER,
    posts
      .map(p => `- [${p.h1}](https://chumoku.co/blog/${p.slug}): ${p.description}`)
      .join('\n'),
  ),
);
console.log(`llms.txt: ${posts.length} posts listed`);
