/*
** ---------------------
** Title: templates.mjs
** Description: The HTML. Every page is the menu, an optional list pane and
**              the content pane, in that order.
** ---------------------
*/
import { escape, inline, plain, today } from './content.mjs'

// The site's name and address. Change these two to make the site your own.
export const SITE = {
  name: 'studio92',
  url:  'https://studio92.dev',
  descriptions: {
    notebook:  'Entries long and short.',
    bookmarks: 'Things found elsewhere, sorted loosely.',
    work:      'Things made, described plainly.',
  },
}

const NAV = [
  { id: 'about', href: '/', label: 'About' },
  { id: 'notebook', href: '/notebook/', label: 'Notebook' },
  { id: 'bookmarks', href: '/bookmarks/', label: 'Bookmarks' },
  { id: 'work', href: '/work/', label: 'Work' },
]

// The address without https://, and the brand: the name, with the rest of the address set smaller
const DOMAIN = new URL(SITE.url).hostname
const BRAND  = DOMAIN.startsWith(SITE.name) ? `${SITE.name}<span>${DOMAIN.slice(SITE.name.length)}</span>` : SITE.name

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/*
** Helpers
** ---------------------
*/

// Indents every line, except the lines of a <pre> after its first: those are content
const indent = (text, spaces) => {
  let inPre = false

  return text.split('\n').map(line => {
    const out = line && !inPre ? ' '.repeat(spaces) + line : line
    if (line.includes('<pre')) inPre = true
    if (line.includes('</pre>')) inPre = false
    return out
  }).join('\n')
}

const count   = (number, one, many) => `${number} ${number === 1 ? one : many}`
const month   = iso => MONTHS[Number(iso.slice(5, 7)) - 1]
const day     = iso => `${Number(iso.slice(8))} ${month(iso)}`
const fullDay = iso => `${day(iso)} ${iso.slice(0, 4)}`
const current = (isCurrent, exact) => (isCurrent ? ` aria-current="${exact ? 'page' : 'true'}"` : '')

/*
** Menu
** ---------------------
*/
// A section shows how much is in it. The number keys 1 to 4 still lead to
// the sections, without a label: as a label they read as a count. The search
// box lists the keys.
function menu(section, path, { elsewhere = [], counts = {}, colophon = false } = {}) {
  // Your own places on other sites, from the About page. rel="me" tells
  // those sites that this one is yours too.
  const outside = elsewhere.length ? `
  <p class="menu_label" id="menu-elsewhere">Elsewhere</p>
  <ul class="menu_list" role="list" aria-labelledby="menu-elsewhere">
${elsewhere.map(link => `    <li><a class="menu_item external" href="${escape(link.url)}" rel="me">${escape(link.label)}</a></li>`).join('\n')}
  </ul>
` : ''

  const items = NAV.map((item, index) => {
    const key = index + 1
    return `<li><a class="menu_item" href="${item.href}" data-hotkey="${key}" aria-keyshortcuts="${key}"${current(item.id === section, item.href === path)}>${item.label}${item.id in counts ? ` <span class="menu_value">${counts[item.id]}</span>` : ''}</a></li>`
  }).join('\n')

  return `<nav class="pane pane--menu menu" id="menu" popover aria-label="Main">
  <a class="menu_brand" href="/">${BRAND}</a>
  <button class="menu_close" type="button" popovertarget="menu" popovertargetaction="hide" aria-label="Close the menu">×</button>

  <ul class="menu_list" role="list">
${indent(items, 4)}
  </ul>
${outside}
  <p class="menu_label menu_label--foot" id="menu-site">Site</p>
  <ul class="menu_list" role="list" aria-labelledby="menu-site">
    <li><button class="menu_item menu_search" type="button" data-search hidden>Search <span class="menu_value" data-search-key></span></button></li>
${colophon ? `    <li><a class="menu_item menu_foot" href="/colophon/"${current(section === 'colophon', true)}>Colophon</a></li>\n` : ''}    <li><a class="menu_item menu_foot" href="/feed/"${current(section === 'feed', true)}>RSS feed</a></li>
    <li><button class="menu_item menu_theme" type="button" data-theme-switch data-hotkey="t" aria-keyshortcuts="t" hidden>Theme <span class="menu_value" data-theme-label>Auto</span></button></li>
  </ul>
</nav>`
}

/*
** Menu button
** Description: Opens the menu on small screens, where it has no pane of
**              its own. It works without script: the menu is a popover.
** ---------------------
*/
const menuButton = `<button class="pane_menu" type="button" popovertarget="menu" aria-label="Menu">
  <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M2 4.5h12M2 8h12M2 11.5h12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
</button>`

/*
** List pane
** ---------------------
*/
// A list longer than this is cut short on a page: its first rows, then a row
// that leads to the page with all of them (all: its address and its words).
// application.js puts the other rows in place when that row is reached, so
// with script the list simply goes on.
const LIST_LIMIT = 30

function listPane({ title, total, rows, all }) {
  const shown = all ? [...rows.slice(0, LIST_LIMIT), `<a class="list_row list_row--more" href="${all[0]}" data-list-more>
  <span class="list_title">${all[1]}</span>
</a>`] : rows

  return `<section class="pane pane--list" aria-labelledby="list-title">
  <header class="pane_header">
${indent(menuButton, 4)}
    <h2 class="pane_title" id="list-title">${title}</h2>
    <span class="pane_count">${total}</span>
  </header>

  <ol class="list" role="list">
${shown.map(row => `    <li>\n${indent(row, 6)}\n    </li>`).join('\n')}
  </ol>
</section>`
}

// One row of the notebook. Entries from the newest year show the day, older ones the year.
const entryRow = (entry, newestYear, mark = '') => `<a class="list_row" href="/notebook/${entry.slug}/"${mark}>
  ${entry.draft ? '<span class="list_kind">Draft</span>\n  ' : ''}<span class="list_title">${escape(entry.title)}</span>
  <span class="list_sub">${escape(entry.sub)}</span>
  <time class="list_meta" datetime="${entry.date}">${entry.date.startsWith(newestYear) ? day(entry.date) : `${month(entry.date)} ${entry.date.slice(0, 4)}`}</time>
</a>`

const projectRow = (project, mark = '') => `<a class="list_row" href="/work/${project.slug}/"${mark}>
  <span class="list_title">${escape(project.title)}</span>
  <span class="list_sub">${escape(project.sub)}</span>
</a>`

// whole: every row, however many. That is the page a list that is cut short leads to.
function notebookList(entries, currentSlug, exact, whole = false) {
  const newestYear = entries[0]?.date.slice(0, 4)

  return listPane({
    title: 'Notebook',
    total: count(entries.length, 'entry', 'entries'),
    rows:  entries.map(entry => entryRow(entry, newestYear, current(entry.slug === currentSlug, exact))),
    all:   !whole && entries.length > LIST_LIMIT ? ['/notebook/all/', `All ${entries.length} entries`] : undefined,
  })
}

function workList(projects, currentSlug, exact, whole = false) {
  return listPane({
    title: 'Work',
    total: count(projects.length, 'project', 'projects'),
    rows:  projects.map(project => projectRow(project, current(project.slug === currentSlug, exact))),
    all:   !whole && projects.length > LIST_LIMIT ? ['/work/all/', `All ${projects.length} projects`] : undefined,
  })
}

function bookmarksList(folders, total) {
  const rows = [{ id: 'all', title: 'All', links: { length: total } }, ...folders].map(folder => `<a class="list_row" href="#${folder.id}" data-anchor>
  <span class="list_title">${escape(folder.title)}</span>
  <span class="list_meta">${folder.links.length}</span>
</a>`)

  return listPane({ title: 'Bookmarks', total: count(total, 'link', 'links'), rows })
}

/*
** Content pane
** ---------------------
*/
function contentPane({ path, back, article, articleClass, articleId }) {
  const parts  = path.split('/').filter(Boolean)
  const crumbs = [['/', DOMAIN], ...parts.map((part, index) => [`/${parts.slice(0, index + 1).join('/')}/`, part])]
  const items  = crumbs.map(([href, label], index) => (index === crumbs.length - 1
    ? `<li aria-current="page">${label}</li>`
    : `<li><a href="${href}">${label}</a></li>`)).join('\n')

  return `<main class="pane pane--content">
  <nav class="pane_bar" aria-label="Breadcrumb">
${back ? `    <a class="pane_back" href="${back[0]}">${back[1]}</a>` : indent(menuButton, 4)}
    <ol class="crumbs" role="list">
${indent(items, 6)}
    </ol>
  </nav>

  <div class="pane_body" id="content" tabindex="-1">
    <article class="${articleClass}"${articleId ? ` id="${articleId}"` : ''}>
${indent(article, 6)}
    </article>
  </div>
</main>`
}

/*
** Articles
** ---------------------
*/
const nothingYet = '<p>Nothing here yet.</p>'

const entryArticle = entry => `<p class="prose_meta"><time datetime="${entry.date}">${fullDay(entry.date)}</time>${entry.draft ? ' · Draft' : ''}</p>
<h1>${escape(entry.title)}</h1>${entry.lede ? `\n<p class="prose_lede">${entry.lede}</p>` : ''}

${entry.html}`

const projectArticle = project => `<p class="prose_meta">Project${project.draft ? ' · Draft' : ''}</p>
<h1>${escape(project.title)}</h1>${project.lede ? `\n<p class="prose_lede">${project.lede}</p>` : ''}

${project.html}`

// The rows on either side of this one, at the foot of its text: on a small
// screen the list is not beside it. Each is a label, an address and a title.
function onward(...rows) {
  const links = rows.filter(Boolean).map(([label, href, title]) => `  <a class="list_row" href="${href}">
    <span class="list_kind">${label}</span>
    <span class="list_title">${escape(title)}</span>
  </a>`)

  return links.length ? `\n\n<nav class="rows rows--onward" aria-label="More to read">\n${links.join('\n')}\n</nav>` : ''
}

// A few rows of a section on the home page, under the section's name
const HOME_ENTRIES = 3

const group = (label, href, rows) => (rows.length ? `

<a class="rows_label" href="${href}">${label}</a>
<nav class="rows" aria-label="${label}">
${rows.map(row => indent(row, 2)).join('\n')}
</nav>` : '')

// The admin shows this same page. There a bookmark leads to its form
// (href), and every folder has something beside its name (add).
export function bookmarksArticle(folders, { href = link => link.url, add } = {}) {
  return `<h1>Bookmarks</h1>

<nav class="tabs" aria-label="Folders">
  <a class="tab" href="#all" data-anchor>All <span class="tab_count">${folders.reduce((sum, folder) => sum + folder.links.length, 0)}</span></a>
${folders.map(folder => `  <a class="tab" href="#${folder.id}" data-anchor>${escape(folder.title)} <span class="tab_count">${folder.links.length}</span></a>`).join('\n')}
</nav>

${folders.map(folder => `<section class="bookmarks_group" id="${folder.id}">
  ${add ? `<header class="bookmarks_head">\n    <h2>${escape(folder.title)}</h2>\n    ${add(folder)}\n  </header>` : `<h2>${escape(folder.title)}</h2>`}
  <ul class="bookmarks_list" role="list">
${folder.links.map((link, index) => `    <li class="bookmark">
      <a class="bookmark_title" href="${escape(href(link, folder, index))}">${escape(link.title)}</a>
      <span class="bookmark_host external">${escape(link.host)}</span>${link.note ? `\n      <p class="bookmark_note">${inline(link.note)}</p>` : ''}
    </li>`).join('\n')}
  </ul>
</section>`).join('\n\n')}`
}

/*
** Search
** Description: A box over the page to find a page by its words. It is
**              opened from the menu. application.js fills the list from
**              search.json, one row from the template for each find.
**              At its foot are the keys that work anywhere on the site:
**              the one place that shows them.
** ---------------------
*/
const searchBox = `<dialog class="search" aria-label="Search">
  <input class="search_field" type="text" placeholder="Search" aria-label="Search" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go">
  <ol class="list search_results" role="list"></ol>
  <p class="search_none" hidden>Nothing with those words.</p>

  <p class="search_keys">
    Keys
    <span><kbd>1</kbd>–<kbd>4</kbd> Sections</span>
    <span><kbd>J</kbd> <kbd>K</kbd> Down and up the list</span>
    <span><kbd>T</kbd> Theme</span>
  </p>

  <template>
    <li>
      <a class="list_row">
        <span class="list_title"></span>
        <span class="list_sub"></span>
        <span class="list_meta"></span>
      </a>
    </li>
  </template>
</dialog>`

/*
** Page
** ---------------------
*/
// A page of the site is fetched as soon as its link is hovered or pressed,
// so it is already there when the click comes. Browsers that do not know
// these rules skip them.
const SPECULATION = {
  prefetch: [{
    where: { and: [{ selector_matches: '.app a' }, { href_matches: '/*' }, { not: { href_matches: '/feed.xml' } }] },
    eagerness: 'moderate',
  }],
}

// A link that leaves the site opens in a tab of its own, so the site is
// still there when you come back. A full address of the site itself stays.
const outgoing = html => html.replace(/<a\s[^>]*?href="(https?:\/\/[^"]*)"[^>]*>/g, (tag, href) => (
  `${href}/`.startsWith(`${SITE.url}/`) || tag.includes(' target=') ? tag : `${tag.slice(0, -1)} target="_blank">`))

function render({ path, title, description, view, section, list, back, article, shared, articleClass = 'prose', articleId = '' }) {
  const panes = outgoing([menu(section, path, shared), list, contentPane({ path, back, article, articleClass, articleId })]
    .filter(Boolean).map(pane => indent(pane, 6)).join('\n\n'))

  // What a chat or a social site shows when the page's address is pasted there
  const suffix = ` · ${SITE.name}`
  const pasted = title.endsWith(suffix) ? title.slice(0, -suffix.length) : title

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">

    <title>${escape(title)}</title>
    <meta name="description" content="${escape(description)}">
    <meta name="color-scheme" content="light dark">

    <meta property="og:title" content="${escape(pasted)}">
    <meta property="og:description" content="${escape(description)}">
    <meta property="og:url" content="${SITE.url}${path}">
    <meta property="og:site_name" content="${SITE.name}">

    <script src="/assets/javascript/theme.js"></script>
    <link rel="preload" href="/assets/fonts/inter-latin.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="stylesheet" href="/assets/stylesheets/application.css">
    <link rel="icon" href="/assets/images/favicon.svg" type="image/svg+xml">
    <link rel="apple-touch-icon" href="/assets/images/apple-touch-icon.png">
    <link rel="alternate" href="/feed.xml" type="application/atom+xml" title="${SITE.name} notebook">

    <script src="/assets/javascript/application.js" type="module"></script>
    <script type="speculationrules">${JSON.stringify(SPECULATION)}</script>
  </head>

  <body>
    <a class="skip" href="#content">Skip to content</a>

    <div class="app app--${view}">
${panes}
    </div>

${indent(searchBox, 4)}
  </body>
</html>
`
}

/*
** Pages
** Description: Every page of the site, as [path, html]. A path that ends
**              in / is a folder with an index.html in it. A section's own
**              address shows its list and, beside it, the first item.
** ---------------------
*/
export function pages({ about, colophon, entries, projects, folders }) {
  const total = folders.reduce((sum, folder) => sum + folder.links.length, 0)
  const out   = []

  // Every page carries the same menu: how much each section holds, the places
  // elsewhere, and the colophon if there is one
  const counts = { notebook: entries.length, bookmarks: total, work: projects.length }
  const page   = options => render({ ...options, shared: { elsewhere: about.elsewhere, counts, colophon: Boolean(colophon) } })

  out.push(['/', page({
    path: '/', view: 'home', section: 'about',
    title: SITE.name,
    description: about.description,
    article: `<h1>${escape(about.title)}</h1>${about.lede ? `\n<p class="prose_lede">${about.lede}</p>` : ''}

${about.html}${group('Notebook', '/notebook/', entries.slice(0, HOME_ENTRIES).map(entry => entryRow(entry, entries[0].date.slice(0, 4))))}${group('Work', '/work/', projects.map(project => projectRow(project)))}`,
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

    out.push([`/notebook/${entry.slug}/`, page({
      path: `/notebook/${entry.slug}/`, view: 'entry', section: 'notebook',
      title: `${entry.title} · ${SITE.name}`,
      description: entry.sub || entry.title,
      list: notebookList(entries, entry.slug, true),
      back: ['/notebook/', 'Notebook'],
      article: entryArticle(entry) + onward(newer && ['Newer', `/notebook/${newer.slug}/`, newer.title], older && ['Older', `/notebook/${older.slug}/`, older.title]),
    })])
  })

  out.push(['/bookmarks/', page({
    path: '/bookmarks/', view: 'entry', section: 'bookmarks',
    title: `Bookmarks · ${SITE.name}`,
    description: SITE.descriptions.bookmarks,
    list: bookmarksList(folders, total),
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

    out.push([`/work/${project.slug}/`, page({
      path: `/work/${project.slug}/`, view: 'entry', section: 'work',
      title: `${project.title} · ${SITE.name}`,
      description: project.sub || project.title,
      list: workList(projects, project.slug, true),
      back: ['/work/', 'Work'],
      article: projectArticle(project) + onward(previous && ['Previous', `/work/${previous.slug}/`, previous.title], next && ['Next', `/work/${next.slug}/`, next.title]),
    })])
  })

  // How the site is made. Under the text, what this build was made from.
  if (colophon) {
    out.push(['/colophon/', page({
      path: '/colophon/', view: 'home', section: 'colophon',
      title: `${colophon.title} · ${SITE.name}`,
      description: colophon.description,
      article: `<h1>${escape(colophon.title)}</h1>${colophon.lede ? `\n<p class="prose_lede">${colophon.lede}</p>` : ''}

${colophon.html}

<p class="prose_note">Built on ${fullDay(today())} from ${count(entries.length, 'entry', 'entries')}, ${count(total, 'bookmark', 'bookmarks')} and ${count(projects.length, 'project', 'projects')}.</p>`,
    })])
  }

  // Where "RSS feed" in the menu leads. The feed itself is a file for a feed
  // reader, and a browser shows it as raw markup: this page says what it is for.
  out.push(['/feed/', page({
    path: '/feed/', view: 'home', section: 'feed',
    title: `Feed · ${SITE.name}`,
    description: 'The notebook as a feed, for a feed reader.',
    article: `<h1>The notebook as a feed</h1>
<p class="prose_lede">New entries come to your feed reader, in full, when they are published.</p>

<p>Copy this address into a feed reader:</p>

<pre><code>${SITE.url}/feed.xml</code></pre>

<p>A feed reader is an app that collects new writing from the sites you choose, so you do not have to go and look. <a href="/feed.xml">The feed itself</a> is a file for such an app, not a page to read.</p>`,
  })])

  // What the host shows for an address that does not exist
  out.push(['/404.html', page({
    path: '/404/', view: 'home', section: '',
    title: `Not found · ${SITE.name}`,
    description: 'There is nothing at this address.',
    article: `<h1>Nothing at this address.</h1>
<p class="prose_lede">The page may have moved, or the link that brought you here was wrong.</p>

<p>Try the <a href="/notebook/">notebook</a>, the <a href="/bookmarks/">bookmarks</a> or the <a href="/work/">work</a>, or start again at the <a href="/">home page</a>.</p>`,
  })])

  return out
}

/*
** Feed
** Description: The notebook as an Atom feed, full text
** ---------------------
*/
export function feed(entries) {
  const stamp = iso => `${iso}T12:00:00Z`

  // A reader shows the date and the title itself: leave them out of the text, and make addresses whole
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
${entries.map(entry => `  <entry>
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

  return JSON.stringify([
    ...NAV.map(item => ({ title: item.label, sub: descriptions[item.id], url: item.href, kind: '', text: '' })),
    ...(colophon ? [{ title: colophon.title, sub: colophon.description, url: '/colophon/', kind: '', text: plain(colophon.html) }] : []),
    ...entries.map(entry => ({ title: entry.title, sub: entry.sub, url: `/notebook/${entry.slug}/`, kind: 'Notebook', text: plain(entry.html) })),
    ...projects.map(project => ({ title: project.title, sub: project.sub, url: `/work/${project.slug}/`, kind: 'Work', text: plain(project.html) })),
    ...folders.flatMap(folder => folder.links.map(link => ({ title: link.title, sub: plain(inline(link.note)), url: link.url, kind: 'Bookmarks', text: `${link.host} ${folder.title}` }))),
  ])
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
