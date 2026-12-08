/*
** ---------------------
** Title: pages.mjs
** Description: Which pages the site has, and what goes in each. The parts
**              a page is made of are in templates.mjs.
** ---------------------
*/
import { linkCount } from './content.mjs'
import { SITE } from './site.mjs'
import {
  LIST_LIMIT, bookmarksArticle, bookmarksList, entryArticle, entryRow, group, nothingYet, notebookList,
  onward, projectArticle, projectRow, render, titled, workList,
} from './templates.mjs'
import { count, fullDay } from './text.mjs'

// How many of the newest entries the home page shows
const HOME_ENTRIES = 3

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
const feedPage = `<h1>The notebook as a feed</h1>
<p class="prose_lede">New entries come to your feed reader, in full, when they are published.</p>

<p>Copy this address into a feed reader:</p>

<pre><code>${SITE.url}/feed.xml</code></pre>

<p>A feed reader is an app that collects new writing from the sites you choose, so you do not \
have to go and look. <a href="/feed.xml">The feed itself</a> is a file for such an app, not a \
page to read.</p>`

// What the host shows for an address that does not exist
const missingPage = `<h1>Nothing at this address.</h1>
<p class="prose_lede">The page may have moved, or the link that brought you here was wrong.</p>

<p>Try the <a href="/notebook/">notebook</a>, the <a href="/bookmarks/">bookmarks</a> or the \
<a href="/work/">work</a>, or start again at the <a href="/">home page</a>.</p>`

/*
** Pages
** Description: Every page of the site, as [path, html]. A path that ends
**              in / is a folder with an index.html in it. A section's own
**              address shows its list and, beside it, the first item.
**              changed: the day the content last changed, as 2026-12-04.
** ---------------------
*/
export function pages({ about, colophon, entries, projects, folders, changed }) {
  const total = linkCount(folders)
  const out   = []

  // Every page carries the same menu: how much each section holds, the places
  // elsewhere, and the colophon if there is one
  const counts = { notebook: entries.length, bookmarks: total, work: projects.length }
  const shared = { elsewhere: about.elsewhere, counts, colophon: Boolean(colophon) }
  const page   = options => render({ ...options, shared })

  // The home page: the About text, then the newest entries and the projects
  const newestYear = entries[0]?.date.slice(0, 4)
  const newest     = entries.slice(0, HOME_ENTRIES).map(entry => entryRow(entry, { newestYear }))
  const rows       = [
    group('Notebook', '/notebook/', newest),
    group('Work', '/work/', projects.map(project => projectRow(project))),
  ]

  out.push(['/', page({
    path: '/', view: 'home', section: 'about',
    title: SITE.name,
    description: about.description,
    article: `${titled(about)}\n\n${about.html}${rows.join('')}`,
  })])

  out.push(['/notebook/', page({
    path: '/notebook/', view: 'list', section: 'notebook',
    title: `Notebook · ${SITE.name}`,
    description: SITE.descriptions.notebook,
    list: notebookList(entries, entries[0]?.slug, false),
    article: entries.length ? entryArticle(entries[0]) : nothingYet,
  })])

  // Every entry in one list: where a list that is cut short leads
  if (entries.length > LIST_LIMIT) {
    out.push(['/notebook/all/', page({
      path: '/notebook/all/', view: 'list', section: 'notebook',
      title: `Every entry · ${SITE.name}`,
      description: SITE.descriptions.notebook,
      list: notebookList(entries, entries[0].slug, false, true),
      article: entryArticle(entries[0]),
    })])
  }

  entries.forEach((entry, index) => {
    const newer = entries[index - 1]
    const older = entries[index + 1]
    const links = onward(
      newer && ['Newer', `/notebook/${newer.slug}/`, newer.title],
      older && ['Older', `/notebook/${older.slug}/`, older.title],
    )

    out.push([`/notebook/${entry.slug}/`, page({
      path: `/notebook/${entry.slug}/`, view: 'entry', section: 'notebook',
      title: `${entry.title} · ${SITE.name}`,
      description: entry.sub || entry.title,
      list: notebookList(entries, entry.slug, true),
      back: ['/notebook/', 'Notebook'],
      article: entryArticle(entry) + links,
    })])
  })

  out.push(['/bookmarks/', page({
    path: '/bookmarks/', view: 'both', section: 'bookmarks',
    title: `Bookmarks · ${SITE.name}`,
    description: SITE.descriptions.bookmarks,
    list: bookmarksList(folders),
    articleClass: 'prose bookmarks', articleId: 'all',
    article: bookmarksArticle(folders),
  })])

  out.push(['/work/', page({
    path: '/work/', view: 'list', section: 'work',
    title: `Work · ${SITE.name}`,
    description: SITE.descriptions.work,
    list: workList(projects, projects[0]?.slug, false),
    article: projects.length ? projectArticle(projects[0]) : nothingYet,
  })])

  // Every project in one list, as for the notebook
  if (projects.length > LIST_LIMIT) {
    out.push(['/work/all/', page({
      path: '/work/all/', view: 'list', section: 'work',
      title: `Every project · ${SITE.name}`,
      description: SITE.descriptions.work,
      list: workList(projects, projects[0].slug, false, true),
      article: projectArticle(projects[0]),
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
    })])
  })

  // How the site is made. Under the text, what this build was made from. It
  // names the day the content last changed and not the day of the build: so
  // a build of the same content is the same page, and has nothing to upload.
  if (colophon) {
    const holds = [
      count(entries.length, 'entry', 'entries'),
      count(total, 'bookmark', 'bookmarks'),
      count(projects.length, 'project', 'projects'),
    ]
    const built = `Built from ${holds[0]}, ${holds[1]} and ${holds[2]}.`
    const when  = `Last changed on ${fullDay(changed)}.`

    out.push(['/colophon/', page({
      path: '/colophon/', view: 'home', section: 'colophon',
      title: `${colophon.title} · ${SITE.name}`,
      description: colophon.description,
      article: `${titled(colophon)}\n\n${colophon.html}\n\n<p class="prose_note">${built}<br>${when}</p>`,
    })])
  }

  out.push(['/feed/', page({
    path: '/feed/', view: 'home', section: 'feed',
    title: `Feed · ${SITE.name}`,
    description: 'The notebook as a feed, for a feed reader.',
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
