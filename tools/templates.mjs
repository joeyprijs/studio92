/*
** ---------------------
** Title: templates.mjs
** Description: The HTML. Every page is the menu, an optional list pane and
**              the content pane, in that order.
** ---------------------
*/
import { escape, inline } from './content.mjs'

// The site's name and address. Change these two to make the site your own.
export const SITE = {
  name: 'studio92',
  url:  'https://studio92.dev',
  descriptions: {
    notebook:  'Entries long and short: writing, quotes, links and photos.',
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

const KINDS  = [['all', 'All'], ['text', 'Text'], ['quote', 'Quotes'], ['link', 'Links'], ['photo', 'Photos']]
const KIND   = { text: 'Text', quote: 'Quote', link: 'Link', photo: 'Photo' }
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
function menu(section, path, elsewhere = []) {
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
    return `<li><a class="menu_item" href="${item.href}" data-hotkey="${key}" aria-keyshortcuts="${key}"${current(item.id === section, item.href === path)}>${item.label} <kbd class="menu_key" aria-hidden="true">${key}</kbd></a></li>`
  }).join('\n')

  return `<nav class="pane pane--menu menu" id="menu" popover aria-label="Main">
  <a class="menu_brand" href="/">${BRAND}</a>
  <button class="menu_close" type="button" popovertarget="menu" popovertargetaction="hide" aria-label="Close the menu">×</button>

  <ul class="menu_list" role="list">
${indent(items, 4)}
  </ul>
${outside}
  <a class="menu_item menu_feed" href="/feed.xml">RSS feed</a>
  <button class="menu_item menu_theme" type="button" data-theme-switch hidden>
    Theme <span class="menu_value" data-theme-label>Auto</span>
  </button>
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
function listPane({ title, total, chips = '', rows }) {
  return `<section class="pane pane--list" aria-labelledby="list-title">
  <header class="pane_header">
${indent(menuButton, 4)}
    <h2 class="pane_title" id="list-title">${title}</h2>
    <span class="pane_count">${total}</span>
  </header>
${chips ? `\n${indent(chips, 2)}\n` : ''}
  <ol class="list" role="list">
${indent(rows, 4)}
  </ol>
</section>`
}

// Entries from the newest year show the day, older ones the year
function notebookList(entries, currentSlug, exact) {
  const newestYear = entries[0]?.date.slice(0, 4)

  const chips = `<fieldset class="chips">
  <legend class="visibility--visually-hidden">Show</legend>
${KINDS.map(([value, label], index) => `  <label class="chip"><input class="visibility--visually-hidden" type="radio" name="kind" value="${value}"${index === 0 ? ' checked' : ''}> ${label}</label>`).join('\n')}
</fieldset>`

  const rows = entries.map(entry => `<li data-kind="${entry.kind}">
  <a class="list_row" href="/notebook/${entry.slug}/"${current(entry.slug === currentSlug, exact)}>
    <span class="list_kind">${entry.draft ? 'Draft · ' : ''}${KIND[entry.kind]}</span>
    <span class="list_title">${escape(entry.title)}</span>
    <span class="list_sub">${escape(entry.sub)}</span>
    <time class="list_meta" datetime="${entry.date}">${entry.date.startsWith(newestYear) ? day(entry.date) : `${month(entry.date)} ${entry.date.slice(0, 4)}`}</time>
  </a>
</li>`).join('\n')

  return listPane({ title: 'Notebook', total: count(entries.length, 'entry', 'entries'), chips, rows })
}

function workList(projects, currentSlug, exact) {
  const rows = projects.map(project => `<li>
  <a class="list_row" href="/work/${project.slug}/"${current(project.slug === currentSlug, exact)}>
    <span class="list_title">${escape(project.title)}</span>
    <span class="list_sub">${escape(project.sub)}</span>
  </a>
</li>`).join('\n')

  return listPane({ title: 'Work', total: count(projects.length, 'project', 'projects'), rows })
}

function bookmarksList(folders, total) {
  const rows = [{ id: 'all', title: 'All', links: { length: total } }, ...folders].map(folder => `<li>
  <a class="list_row" href="#${folder.id}" data-anchor>
    <span class="list_title">${escape(folder.title)}</span>
    <span class="list_meta">${folder.links.length}</span>
  </a>
</li>`).join('\n')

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

function entryArticle(entry) {
  const meta = `<p class="prose_meta">${KIND[entry.kind]} · <time datetime="${entry.date}">${fullDay(entry.date)}</time>${entry.draft ? ' · Draft' : ''}</p>`

  if (entry.kind === 'quote') {
    const from = [escape(entry.by), entry.source && `<cite>${escape(entry.source)}</cite>`].filter(Boolean).join(', ')

    return `${meta}
<figure class="quote">
  <blockquote class="quote_text">
${indent(entry.html, 4)}
  </blockquote>${from ? `\n  <figcaption>${from}</figcaption>` : ''}
</figure>`
  }

  if (entry.kind === 'link') {
    return `${meta}
<h1><a href="${escape(entry.url)}">${escape(entry.title)}</a></h1>
<p class="prose_note external">${escape(entry.host)}</p>

${entry.html}`
  }

  if (entry.kind === 'photo') {
    return `${meta}
<figure>
  ${entry.image ? `<img src="${escape(entry.image)}" alt="${escape(entry.alt)}">` : '<div class="placeholder">[Photo, the full width of the reading column]</div>'}${entry.caption ? `\n  <figcaption>${entry.caption}</figcaption>` : ''}
</figure>`
  }

  return `${meta}
<h1>${escape(entry.title)}</h1>${entry.lede ? `\n<p class="prose_lede">${entry.lede}</p>` : ''}

${entry.html}`
}

const projectArticle = project => `<p class="prose_meta">Project${project.draft ? ' · Draft' : ''}</p>
<h1>${escape(project.title)}</h1>${project.lede ? `\n<p class="prose_lede">${project.lede}</p>` : ''}

${project.html}`

function bookmarksArticle(folders) {
  return `<h1>Bookmarks</h1>

<nav class="chips chips--stacked" aria-label="Collections">
  <a class="chip" href="#all" data-anchor>All</a>
${folders.map(folder => `  <a class="chip" href="#${folder.id}" data-anchor>${escape(folder.title)}</a>`).join('\n')}
</nav>

${folders.map(folder => `<section class="bookmarks_group" id="${folder.id}">
  <h2>${escape(folder.title)}</h2>
  <ul class="bookmarks_list" role="list">
${folder.links.map(link => `    <li class="bookmark">
      <a class="bookmark_title" href="${escape(link.url)}">${escape(link.title)}</a>
      <span class="bookmark_host external">${escape(link.host)}</span>${link.note ? `\n      <p class="bookmark_note">${inline(link.note)}</p>` : ''}
    </li>`).join('\n')}
  </ul>
</section>`).join('\n\n')}`
}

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

function render({ path, title, description, view, section, list, back, article, elsewhere, articleClass = 'prose', articleId = '' }) {
  const panes = [menu(section, path, elsewhere), list, contentPane({ path, back, article, articleClass, articleId })]
    .filter(Boolean).map(pane => indent(pane, 6)).join('\n\n')

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">

    <title>${escape(title)}</title>
    <meta name="description" content="${escape(description)}">
    <meta name="color-scheme" content="light dark">

    <script src="/assets/javascript/theme.js"></script>
    <link rel="preload" href="/assets/fonts/inter-latin.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="stylesheet" href="/assets/stylesheets/application.css">
    <link rel="icon" href="/assets/images/favicon.svg" type="image/svg+xml">
    <link rel="alternate" href="/feed.xml" type="application/atom+xml" title="${SITE.name} notebook">

    <script src="/assets/javascript/application.js" type="module"></script>
    <script type="speculationrules">${JSON.stringify(SPECULATION)}</script>
  </head>

  <body>
    <a class="skip" href="#content">Skip to content</a>

    <div class="app app--${view}">
${panes}
    </div>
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
export function pages({ about, entries, projects, folders }) {
  const total = folders.reduce((sum, folder) => sum + folder.links.length, 0)
  const out   = []

  // Every page carries the same menu, with the places elsewhere in it
  const page = options => render({ ...options, elsewhere: about.elsewhere })

  out.push(['/', page({
    path: '/', view: 'home', section: 'about',
    title: SITE.name,
    description: about.description,
    article: `<h1>${escape(about.title)}</h1>${about.lede ? `\n<p class="prose_lede">${about.lede}</p>` : ''}

${about.html}`,
  })])

  out.push(['/notebook/', page({
    path: '/notebook/', view: 'list', section: 'notebook',
    title: `Notebook · ${SITE.name}`,
    description: SITE.descriptions.notebook,
    list: notebookList(entries, entries[0]?.slug, false),
    article: entries.length ? entryArticle(entries[0]) : nothingYet,
  })])

  for (const entry of entries) {
    out.push([`/notebook/${entry.slug}/`, page({
      path: `/notebook/${entry.slug}/`, view: 'entry', section: 'notebook',
      title: `${entry.title} · ${SITE.name}`,
      description: entry.sub || entry.title,
      list: notebookList(entries, entry.slug, true),
      back: ['/notebook/', 'Notebook'],
      article: entryArticle(entry),
    })])
  }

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

  for (const project of projects) {
    out.push([`/work/${project.slug}/`, page({
      path: `/work/${project.slug}/`, view: 'entry', section: 'work',
      title: `${project.title} · ${SITE.name}`,
      description: project.sub || project.title,
      list: workList(projects, project.slug, true),
      back: ['/work/', 'Work'],
      article: projectArticle(project),
    })])
  }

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
    .replace(/(src|href)="\//g, `$1="${SITE.url}/`)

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
