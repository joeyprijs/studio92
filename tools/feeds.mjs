/*
** ---------------------
** Title: feeds.mjs
** Description: What the site offers to programs, not to readers: the feed
**              for a feed reader, the file the search box looks in, and
**              the sitemap for search engines.
** ---------------------
*/
import { SITE } from './site.mjs'
import { entryArticle } from './templates.mjs'
import { curly, escape, plain } from './text.mjs'

/*
** Feed
** Description: What is new as an Atom feed: every entry in full, with
**              the way to what it is about. A feed reader fetches the
**              whole file every time it looks, so the feed holds the
**              newest entries and not all.
** ---------------------
*/
const FEED_ENTRIES = 20

// entries: every entry that is published, the newest first
export function feed(entries) {
  const stamp = iso => `${iso}T12:00:00Z`

  // A reader shows the date and the title itself: leave them out of the text,
  // and make addresses whole. The picture of a link is small in its button:
  // a reader would show it large, so it stays out.
  // path: where the text is on the site.
  const body = ({ article, path }) => article
    .replace(/<img class="button_picture"[^>]*>/, '')
    .replace(/^<p class="prose_meta">.*<\/p>\n/, '')
    .replace(/^<h1>(?!<a)[^\n]*<\/h1>\n?/, '')
    .replace(/(src|href)="\/(?!\/)/g, `$1="${SITE.url}/`)
    .replace(/href="#/g, `href="${SITE.url}${path}#`)

  const items = entries.slice(0, FEED_ENTRIES).map(entry => ({
    date: entry.date, title: entry.title, kind: entry.folder.title,
    path: entry.href, article: entryArticle(entry),
  }))

  return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>${SITE.name}</title>
  <link href="${SITE.url}/"/>
  <link rel="self" href="${SITE.url}/feed.xml"/>
  <id>${SITE.url}/</id>
  <updated>${stamp(items[0]?.date || '1970-01-01')}</updated>
  <author><name>${SITE.name}</name></author>
${items.map(item => `  <entry>
    <title>${curly(escape(item.title))}</title>
    <link href="${SITE.url}${item.path}"/>
    <id>${SITE.url}${item.path}</id>
    <updated>${stamp(item.date)}</updated>
    <category term="${escape(item.kind)}"/>
    <content type="html">${escape(body(item))}</content>
  </entry>`).join('\n')}
</feed>
`
}

/*
** Search
** Description: Everything the search box can find, as one file: the
**              folders, the colophon, and the entries. An entry is found
**              by any word in its text, the folder it is in, and the host
**              its url leads to.
** ---------------------
*/
export function searchIndex({ colophon, site }) {
  // One find: what its row shows (title, sub, kind), where it leads (url),
  // and the words it is found by besides those (text)
  const folders = site.each.filter(folder => folder.entries.length).map(folder => ({
    title: folder.title,
    sub:   folder.description,
    url:   folder.href,
    kind:  '',
    text:  '',
  }))

  const single = colophon ? [{
    title: colophon.title,
    sub:   colophon.description,
    url:   '/colophon/',
    kind:  '',
    text:  plain(colophon.html),
  }] : []

  const entries = site.entries.map(entry => ({
    title: entry.title,
    sub:   entry.sub,
    url:   entry.href,
    kind:  entry.folder.title,
    text:  [entry.host, plain(entry.html)].filter(Boolean).join(' '),
  }))

  // What a row shows is set as on the page
  const finds = [...folders, ...single, ...entries]

  return JSON.stringify(finds.map(find => ({ ...find, title: curly(find.title), sub: curly(find.sub) })))
}

/*
** Sitemap
** Description: The address of every page, for search engines. robots.txt
**              tells them where it is.
** ---------------------
*/
export const sitemap = paths => `<?xml version="1.0" encoding="utf-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map(path => `  <url><loc>${SITE.url}${path}</loc></url>`).join('\n')}
</urlset>
`

export const robots = `Sitemap: ${SITE.url}/sitemap.xml\n`
