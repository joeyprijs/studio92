/*
** ---------------------
** Title: feeds.mjs
** Description: What the site offers to programs, not to readers: the feed
**              for a feed reader, the file the search box looks in, and
**              the sitemap for search engines.
** ---------------------
*/
import { inline } from './markdown.mjs'
import { SITE } from './site.mjs'
import { NAV, entryArticle } from './templates.mjs'
import { escape, plain } from './text.mjs'

/*
** Feed
** Description: The notebook as an Atom feed, full text. A feed reader
**              fetches the whole file every time it looks, so the feed
**              holds the newest entries and not all of them.
** ---------------------
*/
const FEED_ENTRIES = 20

export function feed(entries) {
  const stamp = iso => `${iso}T12:00:00Z`

  // A reader shows the date and the title itself: leave them out of the text,
  // and make addresses whole
  const body = entry => entryArticle(entry)
    .replace(/^<p class="prose_meta">.*<\/p>\n/, '')
    .replace(/^<h1>(?!<a)[^\n]*<\/h1>\n?/, '')
    .replace(/(src|href)="\/(?!\/)/g, `$1="${SITE.url}/`)
    .replace(/href="#/g, `href="${SITE.url}/notebook/${entry.slug}/#`)

  return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>${SITE.name}</title>
  <link href="${SITE.url}/"/>
  <link rel="self" href="${SITE.url}/feed.xml"/>
  <id>${SITE.url}/</id>
  <updated>${stamp(entries[0]?.date || '1970-01-01')}</updated>
  <author><name>${SITE.name}</name></author>
${entries.slice(0, FEED_ENTRIES).map(entry => `  <entry>
    <title>${escape(entry.title)}</title>
    <link href="${SITE.url}/notebook/${entry.slug}/"/>
    <id>${SITE.url}/notebook/${entry.slug}/</id>
    <updated>${stamp(entry.date)}</updated>
    <content type="html">${escape(body(entry))}</content>
  </entry>`).join('\n')}
</feed>
`
}

/*
** Search
** Description: Everything the search box can find, as one file: the
**              sections, then the entries, the projects and the bookmarks.
**              An entry or a project is found by any word in its text.
** ---------------------
*/
export function searchIndex({ about, colophon, entries, projects, folders }) {
  const descriptions = { about: about.description, ...SITE.descriptions }

  // One find: what its row shows (title, sub, kind), where it leads (url),
  // and the words it is found by besides those (text)
  const sections = NAV.map(item => ({
    title: item.label,
    sub:   descriptions[item.id],
    url:   item.href,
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

  const written = entries.map(entry => ({
    title: entry.title,
    sub:   entry.sub,
    url:   `/notebook/${entry.slug}/`,
    kind:  'Notebook',
    text:  plain(entry.html),
  }))

  const made = projects.map(project => ({
    title: project.title,
    sub:   project.sub,
    url:   `/work/${project.slug}/`,
    kind:  'Work',
    text:  plain(project.html),
  }))

  const kept = folders.flatMap(folder => folder.links.map(link => ({
    title: link.title,
    sub:   plain(inline(link.note)),
    url:   link.url,
    kind:  'Bookmarks',
    text:  `${link.host} ${folder.title}`,
  })))

  return JSON.stringify([...sections, ...single, ...written, ...made, ...kept])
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
