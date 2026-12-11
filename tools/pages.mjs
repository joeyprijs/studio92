/*
** ---------------------
** Title: pages.mjs
** Description: Which pages the site has, and what goes in each. The parts
**              a page is made of are in templates.mjs.
** ---------------------
*/
import { LINK_SECTIONS, linkCount, linksByDate } from './content.mjs'
import { inline } from './markdown.mjs'
import { SITE } from './site.mjs'
import {
  LIST_LIMIT, entryArticle, linkArticle, linksList, nothingYet, onward, placeOfDay,
  ownOnly, projectArticle, render, sections, titled, workList, writingList,
} from './templates.mjs'
import { count, fullDay, plain } from './text.mjs'

/*
** Fixed pages
** Description: The two pages whose words are written here and not in
**              content/: what the feed is for, and what an address that
**              does not exist shows. A \ at the end of a line: the
**              paragraph goes on there, without a line break in the page.
** ---------------------
*/
// Where "RSS feed" in the menu leads. The feed itself is a file for a feed
// reader, and a browser shows it as raw markup: this page says what it is for.
const feedPage = `<h1>The site as a feed</h1>
<p class="prose_lede">New writing comes to your feed reader in full when it is published, and so \
does every link that is added.</p>

<p>Copy this address into a feed reader:</p>

<pre><code>${SITE.url}/feed.xml</code></pre>

<p>A feed reader is an app that collects new writing from the sites you choose, so you do not \
have to go and look. <a href="/feed.xml">The feed itself</a> is a file for such an app, not a \
page to read.</p>`

// What the host shows for an address that does not exist
const missingPage = `<h1>Nothing at this address.</h1>
<p class="prose_lede">The page may have moved, or the link that brought you here was wrong.</p>

<p>Try the <a href="/writing/">writing</a>, the <a href="/bookmarks/">bookmarks</a> or the \
<a href="/work/">work</a>, or start again at the <a href="/">home page</a>.</p>`

/*
** Pages
** Description: Every page of the site, as [path, html]. A path that ends
**              in / is a folder with an index.html in it. A section's own
**              address shows its list and, beside it, the first item.
**              changed: the day the content last changed, as 2026-12-04.
** ---------------------
*/
// The text that is open beside a list on a wide screen: the first one in
// the house's style. One with a design of its own is only ever shown on its
// own page, in that design, so it is never open here and its row never marked.
const firstBeside = items => items.find(item => !item.style)

export function pages({ about, colophon, entries, projects, links, changed }) {
  const out = []

  // Every page carries the same menu: how much each section holds, the places
  // elsewhere, and the colophon if there is one
  const counts = {
    writing:   entries.length,
    bookmarks: linkCount(links.bookmarks),
    work:      projects.length,
    music:     linkCount(links.music),
  }
  const shared = { elsewhere: about.elsewhere, counts, colophon: Boolean(colophon) }
  const page   = options => render({ ...options, shared })

  // The home page: the About text, and nothing under it. Its place in the
  // year is the day the content last changed.
  out.push(['/', page({
    path: '/', view: 'home', section: 'about',
    title: SITE.name,
    description: about.description,
    article: `${titled(about)}\n\n${about.html}`,
    place: placeOfDay(changed),
  })])

  const entry = firstBeside(entries)

  out.push(['/writing/', page({
    path: '/writing/', view: 'list', section: 'writing',
    title: `Writing · ${SITE.name}`,
    description: SITE.descriptions.writing,
    list: writingList(entries, entry?.slug, false),
    article: entry ? entryArticle(entry) : entries.length ? ownOnly : nothingYet,
    place: placeOfDay(entry?.date),
  })])

  // Every entry in one list: where a list that is cut short leads
  if (entries.length > LIST_LIMIT) {
    out.push(['/writing/all/', page({
      path: '/writing/all/', view: 'list', section: 'writing',
      title: `Every entry · ${SITE.name}`,
      description: SITE.descriptions.writing,
      list: writingList(entries, entry?.slug, false, true),
      article: entry ? entryArticle(entry) : ownOnly,
      place: placeOfDay(entry?.date),
    })])
  }

  entries.forEach((entry, index) => {
    const newer = entries[index - 1]
    const older = entries[index + 1]
    const links = onward(
      newer && ['Newer', `/writing/${newer.slug}/`, newer.title],
      older && ['Older', `/writing/${older.slug}/`, older.title],
    )

    out.push([`/writing/${entry.slug}/`, page({
      path: `/writing/${entry.slug}/`, view: 'entry', section: 'writing',
      title: `${entry.title} · ${SITE.name}`,
      description: entry.sub || entry.title,
      list: writingList(entries, entry.slug, true),
      back: ['/writing/', 'Writing'],
      article: entryArticle(entry) + links,
      place: placeOfDay(entry.date),
      style: entry.style,
    })])
  })

  // The bookmarks and the music: links in folders. Every link has a page,
  // with the list of them all beside it, as an entry of the writing has.
  for (const section of sections(counts).filter(item => LINK_SECTIONS.includes(item.id))) {
    const { id, href, label } = section
    const folders = links[id]
    const all     = linksByDate(folders)

    out.push([href, page({
      path: href, view: 'list', section: id,
      title: `${label} · ${SITE.name}`,
      description: SITE.descriptions[id],
      list: linksList(section, folders, all[0]?.slug, false),
      article: all.length ? linkArticle(all[0]) : nothingYet,
      place: placeOfDay(all[0]?.date),
    })])

    // Every link in one list, as for the writing
    if (all.length > LIST_LIMIT) {
      out.push([`${href}all/`, page({
        path: `${href}all/`, view: 'list', section: id,
        title: `Every link · ${label} · ${SITE.name}`,
        description: SITE.descriptions[id],
        list: linksList(section, folders, all[0].slug, false, true),
        article: linkArticle(all[0]),
        place: placeOfDay(all[0].date),
      })])
    }

    all.forEach((link, index) => {
      const previous = all[index - 1]
      const next     = all[index + 1]
      const beside   = onward(
        previous && ['Previous', `${href}${previous.slug}/`, previous.title],
        next && ['Next', `${href}${next.slug}/`, next.title],
      )

      out.push([`${href}${link.slug}/`, page({
        path: `${href}${link.slug}/`, view: 'entry', section: id,
        title: `${link.title} · ${SITE.name}`,
        description: plain(inline(link.note)) || link.title,
        list: linksList(section, folders, link.slug, true),
        back: [href, label],
        article: linkArticle(link) + beside,
        place: placeOfDay(link.date),
      })])
    })
  }

  const project = firstBeside(projects)

  out.push(['/work/', page({
    path: '/work/', view: 'list', section: 'work',
    title: `Work · ${SITE.name}`,
    description: SITE.descriptions.work,
    list: workList(projects, project?.slug, false),
    article: project ? projectArticle(project) : projects.length ? ownOnly : nothingYet,
    place: placeOfDay(project?.date),
  })])

  // Every project in one list, as for the writing
  if (projects.length > LIST_LIMIT) {
    out.push(['/work/all/', page({
      path: '/work/all/', view: 'list', section: 'work',
      title: `Every project · ${SITE.name}`,
      description: SITE.descriptions.work,
      list: workList(projects, project?.slug, false, true),
      article: project ? projectArticle(project) : ownOnly,
      place: placeOfDay(project?.date),
    })])
  }

  projects.forEach((project, index) => {
    const previous = projects[index - 1]
    const next     = projects[index + 1]
    const links    = onward(
      previous && ['Previous', `/work/${previous.slug}/`, previous.title],
      next && ['Next', `/work/${next.slug}/`, next.title],
    )

    out.push([`/work/${project.slug}/`, page({
      path: `/work/${project.slug}/`, view: 'entry', section: 'work',
      title: `${project.title} · ${SITE.name}`,
      description: project.sub || project.title,
      list: workList(projects, project.slug, true),
      back: ['/work/', 'Work'],
      article: projectArticle(project) + links,
      place: placeOfDay(project.date),
      style: project.style,
    })])
  })

  // How the site is made. Under the text, what this build was made from. It
  // names the day the content last changed and not the day of the build: so
  // a build of the same content is the same page, and has nothing to upload.
  if (colophon) {
    const holds = [
      count(entries.length, 'entry', 'entries'),
      count(counts.bookmarks, 'bookmark', 'bookmarks'),
      count(projects.length, 'project', 'projects'),
    ]
    const built = `Built from ${holds[0]}, ${holds[1]} and ${holds[2]}.`
    const when  = `Last changed on ${fullDay(changed)}.`

    out.push(['/colophon/', page({
      path: '/colophon/', view: 'home', section: 'colophon',
      title: `${colophon.title} · ${SITE.name}`,
      description: colophon.description,
      article: `${titled(colophon)}\n\n${colophon.html}\n\n<p class="prose_note">${built}<br>${when}</p>`,
      place: placeOfDay(changed),
    })])
  }

  out.push(['/feed/', page({
    path: '/feed/', view: 'home', section: 'feed',
    title: `Feed · ${SITE.name}`,
    description: 'What is new on the site as a feed, for a feed reader.',
    article: feedPage,
  })])

  out.push(['/404.html', page({
    path: '/404/', view: 'home', section: '',
    title: `Not found · ${SITE.name}`,
    description: 'There is nothing at this address.',
    article: missingPage,
  })])

  return out
}
