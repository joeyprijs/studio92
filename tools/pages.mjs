/*
** ---------------------
** Title: pages.mjs
** Description: Which pages the site has, and what goes in each. The parts
**              a page is made of are in templates.mjs.
** ---------------------
*/
import { CATEGORIES, LINK_SECTIONS, everyLink, linkCount, linksByDate } from './content.mjs'
import { inline } from './markdown.mjs'
import { SITE } from './site.mjs'
import {
  LIST_LIMIT, favoritesList, entryArticle, lately, linkArticle, linksList, nothingYet, onward,
  projectArticle, render, sectionPick, sections, titled, workList, writingList,
} from './templates.mjs'
import { count, fullDay, plain, weekIndex } from './text.mjs'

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

<p>Try the <a href="/writing/">writing</a>, the <a href="/favorites/">favorites</a> or the \
<a href="/work/">work</a>, or start again at the <a href="/">home page</a>.</p>`

/*
** Pages
** Description: Every page of the site, as [path, html]. A path that ends
**              in / is a folder with an index.html in it. A section's own
**              address shows its list and, beside it, the first item.
**              changed: the day the content last changed, as 2026-12-04.
** ---------------------
*/
export function pages({ about, colophon, entries, projects, links, changed }) {
  const out = []

  // Every page carries the same menu: how much each section holds, the places
  // elsewhere, and the colophon if there is one. The favorites have no count of
  // their own: theirs is the links' and the music's, which stand right under them.
  const counts = {
    writing: entries.length,
    work:    projects.length,
    ...Object.fromEntries(LINK_SECTIONS.map(id => [id, linkCount(links[id])])),
    ...Object.fromEntries(CATEGORIES.map(id => [id, entries.filter(entry => entry.category === id).length])),
  }
  // What was added in each week of each year, for the ribbon: every entry, project
  // and link that has a day. A draft is not counted, so the preview shows what the site will.
  const added = {}
  const days  = [
    ...[...entries, ...projects].filter(item => !item.draft).map(item => item.date),
    ...LINK_SECTIONS.flatMap(id => everyLink(links[id]).map(link => link.date)),
  ]

  for (const date of days.filter(Boolean)) (added[date.slice(0, 4)] ??= Array(52).fill(0))[weekIndex(date)]++

  const shared = { elsewhere: about.elsewhere, counts, colophon: Boolean(colophon), added, changed }
  const page   = options => render({ ...options, shared })

  // What stands in the third pane: one text of a list, as its own page has
  // it and as the page of its list has it. With it go the rows that lead on
  // from it, its day (for the ribbon) and its own design, if it has one.
  // base: where the list is, unless an item knows its own address (href).
  // labels: what the rows before and after are called.
  const open = (items, index, article, base, labels) => {
    const item = items[index]
    const row  = (label, other) => other && [label, other.href ?? `${base}${other.slug}/`, other.title]

    if (!item) return { article: nothingYet }

    return {
      article: article(item) + onward(row(labels[0], items[index - 1]), row(labels[1], items[index + 1])),
      day:     item.date,
      style:   item.style,
    }
  }

  const projectAt = index => open(projects, index, projectArticle, '/work/', ['Previous', 'Next'])

  // The home page: the About text, and under it what was added lately. Its
  // place in the year is the day the content last changed.
  const latest = lately({ entries, projects, links })

  out.push(['/', page({
    path: '/', view: 'home', section: 'about',
    title: SITE.name,
    description: about.description,
    article: `${titled(about)}\n\n${about.html}${latest && `\n\n${latest}`}`,
    day: changed,
  })])

  // The writing: every entry in one list, and each category its own, as the
  // favorites and their kinds. An entry's page is in its category, with that
  // list beside it; an entry in none has the list of them all.
  const shelves = sections(counts).filter(item => item.id === 'writing' || item.under === 'writing')

  for (const shelf of shelves) {
    const { id, href, label } = shelf
    const all     = id === 'writing' ? entries : entries.filter(entry => entry.category === id)
    const entryAt = index => open(all, index, entryArticle, href, ['Newer', 'Older'])
    const pick    = sectionPick('writing', counts, id)
    const list    = (slug, exact, whole) => writingList(all, slug, exact, whole, shelf, pick)

    out.push([href, page({
      path: href, view: 'list', section: id,
      title: `${label} · ${SITE.name}`,
      description: SITE.descriptions[id] ?? SITE.descriptions.writing,
      list: list(all[0]?.slug, false),
      ...entryAt(0),
    })])

    // Every entry in one list: where a list that is cut short leads
    if (all.length > LIST_LIMIT) {
      out.push([`${href}all/`, page({
        path: `${href}all/`, view: 'list', section: id,
        title: `Every entry · ${label} · ${SITE.name}`,
        description: SITE.descriptions[id] ?? SITE.descriptions.writing,
        list: list(all[0].slug, false, true),
        ...entryAt(0),
      })])
    }

    all.forEach((entry, index) => {
      if (id === 'writing' && entry.category) return // its page is in its category

      out.push([entry.href, page({
        path: entry.href, view: 'entry', section: id,
        title: `${entry.title} · ${SITE.name}`,
        description: entry.sub || entry.title,
        list: list(entry.slug, true),
        back: [href, label],
        ...entryAt(index),
      })])
    })
  }

  // The favorites: the links and the music in one list, the newest first. A
  // favorite's page is in its own section; this page shows the newest beside
  // the list, as a section does its first.
  const kinds     = sections(counts).filter(item => LINK_SECTIONS.includes(item.id))
  const favorites = kinds
    .flatMap(({ id, href, label }) => linksByDate(links[id]).map(link => (
      { ...link, kind: label, href: `${href}${link.slug}/` }
    )))
    .sort((a, b) => b.date.localeCompare(a.date))

  const kindPick = sectionPick('favorites', counts, 'favorites') // the way to each kind's own list

  out.push(['/favorites/', page({
    path: '/favorites/', view: 'list', section: 'favorites',
    title: `Favorites · ${SITE.name}`,
    description: SITE.descriptions.favorites,
    list: favoritesList(favorites, favorites[0]?.href, false, false, kindPick),
    ...open(favorites, 0, linkArticle, '', ['Previous', 'Next']),
  })])

  if (favorites.length > LIST_LIMIT) {
    out.push(['/favorites/all/', page({
      path: '/favorites/all/', view: 'list', section: 'favorites',
      title: `Every favorite · ${SITE.name}`,
      description: SITE.descriptions.favorites,
      list: favoritesList(favorites, favorites[0].href, false, true, kindPick),
      ...open(favorites, 0, linkArticle, '', ['Previous', 'Next']),
    })])
  }

  // The links and the music: links in folders. Every link has a page,
  // with the list of them all beside it, as an entry of the writing has.
  for (const section of kinds) {
    const { id, href, label } = section
    const folders = links[id]
    const all     = linksByDate(folders)
    const linkAt  = index => open(all, index, linkArticle, href, ['Previous', 'Next'])

    out.push([href, page({
      path: href, view: 'list', section: id,
      title: `${label} · ${SITE.name}`,
      description: SITE.descriptions[id],
      list: linksList(section, folders, all[0]?.slug, false),
      ...linkAt(0),
    })])

    // Every link in one list, as for the writing
    if (all.length > LIST_LIMIT) {
      out.push([`${href}all/`, page({
        path: `${href}all/`, view: 'list', section: id,
        title: `Every link · ${label} · ${SITE.name}`,
        description: SITE.descriptions[id],
        list: linksList(section, folders, all[0].slug, false, true),
        ...linkAt(0),
      })])
    }

    all.forEach((link, index) => {
      out.push([`${href}${link.slug}/`, page({
        path: `${href}${link.slug}/`, view: 'entry', section: id,
        title: `${link.title} · ${SITE.name}`,
        description: plain(inline(link.note)) || link.title,
        list: linksList(section, folders, link.slug, true),
        back: [href, label],
        ...linkAt(index),
      })])
    })
  }

  out.push(['/work/', page({
    path: '/work/', view: 'list', section: 'work',
    title: `Work · ${SITE.name}`,
    description: SITE.descriptions.work,
    list: workList(projects, projects[0]?.slug, false),
    ...projectAt(0),
  })])

  // Every project in one list, as for the writing
  if (projects.length > LIST_LIMIT) {
    out.push(['/work/all/', page({
      path: '/work/all/', view: 'list', section: 'work',
      title: `Every project · ${SITE.name}`,
      description: SITE.descriptions.work,
      list: workList(projects, projects[0].slug, false, true),
      ...projectAt(0),
    })])
  }

  projects.forEach((project, index) => {
    out.push([`/work/${project.slug}/`, page({
      path: `/work/${project.slug}/`, view: 'entry', section: 'work',
      title: `${project.title} · ${SITE.name}`,
      description: project.sub || project.title,
      list: workList(projects, project.slug, true),
      back: ['/work/', 'Work'],
      ...projectAt(index),
    })])
  })

  // How the site is made. Under the text, what this build was made from. It
  // names the day the content last changed and not the day of the build: so
  // a build of the same content is the same page, and has nothing to upload.
  if (colophon) {
    const holds = [
      count(entries.length, 'entry', 'entries'),
      count(favorites.length, 'favorite', 'favorites'),
      count(projects.length, 'project', 'projects'),
    ]
    const built = `Built from ${holds[0]}, ${holds[1]} and ${holds[2]}.`
    const when  = `Last changed on ${fullDay(changed)}.`

    out.push(['/colophon/', page({
      path: '/colophon/', view: 'home', section: 'colophon',
      title: `${colophon.title} · ${SITE.name}`,
      description: colophon.description,
      article: `${titled(colophon)}\n\n${colophon.html}\n\n<p class="prose_note">${built}<br>${when}</p>`,
      day: changed,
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
