/*
** ---------------------
** Title: feeds.mjs
** Description: What the site offers to programs, not to readers: the feed
**              for a feed reader, the file the search box looks in, and
**              the sitemap for search engines.
** ---------------------
*/
import { CATEGORIES, LINK_SECTIONS, everyLink, kindHref, linkCount } from './content.mjs'
import { inline, markdown } from './markdown.mjs'
import { SITE } from './site.mjs'
import { NAV, entryArticle, linkArticle, sections } from './templates.mjs'
import { curly, escape, plain } from './text.mjs'

/*
** Feed
** Description: What is new as an Atom feed: the writing in full, and the
**              links and the music that have a day, each with what it
**              is, your remark on it and the way to it. A feed reader
**              fetches the whole file every time it looks, so the feed
**              holds the newest of them and not all.
** ---------------------
*/
const FEED_ENTRIES = 20

// links: the folders of every section that is links, by the section's name
export function feed(entries, links = {}) {
  const stamp = iso => `${iso}T12:00:00Z`
  const label = id => NAV.find(item => item.id === id).label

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

  const written = entries.map(entry => ({
    date: entry.date, title: entry.title, kind: label('writing'),
    path: entry.href, article: entryArticle(entry),
  }))

  // A link without a day has no place among the days, and stays out
  const dated = id => everyLink(links[id] ?? []).filter(link => link.date)
  const kept  = LINK_SECTIONS.flatMap(id => dated(id).map(link => ({
    date: link.date, title: link.title, kind: label(id),
    path: `${kindHref(id)}${link.slug}/`, article: linkArticle(link),
  })))

  // The newest first. On one day an entry comes before a link.
  const items = [...written, ...kept].sort((a, b) => b.date.localeCompare(a.date)).slice(0, FEED_ENTRIES)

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
**              sections, then the entries, the projects, the links
**              and the music. An entry or a project is found by any word
**              in its text, a link also by your remark on it.
** ---------------------
*/
export function searchIndex({ about, colophon, entries, projects, links }) {
  const descriptions = { about: about.description, ...SITE.descriptions }
  const label        = id => NAV.find(item => item.id === id).label

  // One find: what its row shows (title, sub, kind), where it leads (url),
  // and the words it is found by besides those (text)
  const counts = {
    ...Object.fromEntries(LINK_SECTIONS.map(id => [id, linkCount(links[id])])),
    ...Object.fromEntries(CATEGORIES.map(id => [id, entries.filter(entry => entry.category === id).length])),
  }
  const parts  = sections(counts).map(item => ({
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
    url:   entry.href,
    kind:  'Writing',
    text:  plain(entry.html),
  }))

  const made = projects.map(project => ({
    title: project.title,
    sub:   project.sub,
    url:   `/work/${project.slug}/`,
    kind:  'Work',
    text:  plain(project.html),
  }))

  // A link is found by its title, its note, its host, its folder and your
  // remark on it. The find leads to its page here, not away from the site.
  const kept = LINK_SECTIONS.flatMap(id => everyLink(links[id]).map(link => ({
    title: link.title,
    sub:   plain(inline(link.note)),
    url:   `${kindHref(id)}${link.slug}/`,
    kind:  label(id),
    text:  [link.host, link.folder.title, plain(markdown(link.remark, '/'))].filter(Boolean).join(' '),
  })))

  // What a row shows is set as on the page
  const finds = [...parts, ...single, ...written, ...made, ...kept]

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
