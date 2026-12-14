/*
** ---------------------
** Title: pages.mjs
** Description: Which pages the site has, and what goes in each. The parts
**              a page is made of are in templates.mjs.
** ---------------------
*/
import { placeIn } from './content.mjs'
import { SITE } from './site.mjs'
import {
  LIST_LIMIT, entryArticle, filled, folderList, lastAdded, onward, render, titled,
} from './templates.mjs'
import { count, escape, fullDay, weekIndex } from './text.mjs'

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
<p class="prose_lede">Everything that is added to the site comes to your feed reader, in full, \
when it is published.</p>

<p>Copy this address into a feed reader:</p>

<pre><code>${SITE.url}/feed.xml</code></pre>

<p>A feed reader is an app that collects new writing from the sites you choose, so you do not \
have to go and look. <a href="/feed.xml">The feed itself</a> is a file for such an app, not a \
page to read.</p>`

// What the host shows for an address that does not exist: the way to each folder at the top
const missingPage = folders => {
  const links = folders.map(({ href, title }) => `the <a href="${href}">${escape(title.toLowerCase())}</a>`)
  const tried = links.length > 1 ? `${links.slice(0, -1).join(', ')} or ${links.at(-1)}` : links[0]

  return `<h1 data-missing>Nothing at this address.</h1>
<p class="prose_lede">The page may have moved, or the link that brought you here was wrong.</p>

<p>${tried ? `Try ${tried}, or start` : 'Start'} again at the <a href="/">home page</a>.</p>`
}

/*
** Pages
** Description: Every page of the site, as [path, html, copy]. A path that
**              ends in / is a folder with an index.html in it. A folder's
**              own address shows its list and, beside it, the newest entry.
**              copy: the page shows an entry that has an address of its
**              own, here beside the list of a folder it is in (the
**              sitemap leaves such pages out).
**              site: what content.mjs read (readSite). changed: the day
**              the content last changed, as 2026-12-04.
** ---------------------
*/
export function pages({ about, elsewhere = [], colophon, site, changed }) {
  const out = []
  const { entries, each } = site

  // What was added in each week of each year, for the ribbon. A draft is not
  // counted, so the preview shows what the site will.
  const added = {}

  for (const { date } of entries.filter(entry => !entry.draft)) {
    (added[date.slice(0, 4)] ??= Array(52).fill(0))[weekIndex(date)]++
  }

  // Every page carries the same menu: the folders that hold something, the
  // places elsewhere, and the colophon if there is one
  const folders = filled(site.folders)
  const shared  = { elsewhere, folders, colophon: Boolean(colophon), added, changed }
  const page    = options => render({ ...options, shared })

  // The home page: the About text, and under it the day something was last
  // added. Its place in the year is the day the content last changed.
  const latest = lastAdded(entries)

  out.push(['/', page({
    path: '/', view: 'home', here: 'about',
    crumb: 'index.html', // the address ends at the brand: the bar names the file it is
    title: SITE.name,
    description: about.description,
    article: `${titled(about)}\n\n${about.html}${latest && `\n\n${latest}`}`,
    day: changed,
  })])

  // Each folder: its list, with the newest entry beside it, and each entry
  // in it or under it, with that list beside it: so the list you open an
  // entry from stays where it is, and so do Newer, Older and the way back.
  // Beside the list of a folder at the top, that is the entry's own address.
  for (const folder of each.filter(candidate => candidate.entries.length)) {
    const { href, path, title, description } = folder
    const all   = folder.entries
    const place = entry => placeIn(folder, entry)

    // What stands in the third pane: one entry of the list, the rows on
    // either side of it, its day (for the ribbon) and its own design, if it has one
    const at = index => {
      const entry = all[index]
      const row   = (label, other) => other && [label, place(other), other.title]

      return {
        article:  entryArticle(entry) + onward(row('Newer', all[index - 1]), row('Older', all[index + 1])),
        day:      entry.date,
        style:    entry.style,
        listName: escape(title),
      }
    }

    const listPage = (address, whole) => page({
      path: address, view: 'list', here: path,
      title: `${whole ? 'Every entry · ' : ''}${title} · ${SITE.name}`,
      description: description || `${title}: ${count(all.length, 'entry', 'entries')}, the newest first.`,
      list: folderList(folder, place(all[0]), false, whole),
      ...at(0),
      crumb: all[0].slug, // the entry beside the list
    })

    out.push([href, listPage(href, false)])

    // Every one in one list: where a list that is cut short leads
    if (all.length > LIST_LIMIT) out.push([`${href}all/`, listPage(`${href}all/`, true)])

    all.forEach((entry, index) => {
      const address = place(entry)

      out.push([address, page({
        path: address, view: 'entry', here: path, canonical: entry.href,
        title: `${entry.title} · ${SITE.name}`,
        description: entry.sub || entry.title,
        list: folderList(folder, address, true),
        back: [href, escape(title)],
        ...at(index),
      }), address !== entry.href])
    })
  }

  // How the site is made. Under the text, what this build was made from. It
  // names the day the content last changed and not the day of the build: so
  // a build of the same content is the same page, and has nothing to upload.
  if (colophon) {
    const held  = entries.filter(entry => !entry.draft).length
    const holds = [count(held, 'entry', 'entries'), count(each.length, 'folder', 'folders')]
    const built = `Built from ${holds[0]} in ${holds[1]}.`
    const when  = `Last changed on ${fullDay(changed)}.`

    out.push(['/colophon/', page({
      path: '/colophon/', view: 'home', here: 'colophon',
      title: `${colophon.title} · ${SITE.name}`,
      description: colophon.description,
      article: `${titled(colophon)}\n\n${colophon.html}\n\n<p class="prose_note">${built}<br>${when}</p>`,
      day: changed,
    })])
  }

  out.push(['/feed/', page({
    path: '/feed/', view: 'home', here: 'feed',
    title: `Feed · ${SITE.name}`,
    description: 'What is new on the site as a feed, for a feed reader.',
    article: feedPage,
  })])

  out.push(['/404.html', page({
    path: '/404/', view: 'home', here: '',
    title: `Not found · ${SITE.name}`,
    description: 'There is nothing at this address.',
    article: missingPage(folders),
  })])

  return out
}
