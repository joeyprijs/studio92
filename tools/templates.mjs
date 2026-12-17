/*
** ---------------------
** Title: templates.mjs
** Description: The HTML. Every page is the menu, an optional list pane and
**              the content pane, in that order. This file holds those
**              parts and what goes in them; pages.mjs says which pages
**              there are.
** ---------------------
*/
import { DOMAIN, SITE } from './site.mjs'
import { count, curly, day, escape, fullDay, month, weekIndex, weekMonth } from './text.mjs'

// The brand: the name, with the rest of the address set smaller. It ends in
// the slash after the domain: read across, the bars beside it say the address.
// It is spelled as the address is, so a name in capitals ("Studio92") is not.
const NAMED = DOMAIN.toLowerCase().startsWith(SITE.name.toLowerCase())
const BRAND = NAMED
  ? `${DOMAIN.slice(0, SITE.name.length)}<span>${DOMAIN.slice(SITE.name.length)}/</span>`
  : `${SITE.name}<span>/</span>`

// The home page: the brand leads there, and takes the first number key
export const ABOUT = { path: 'about', href: '/', title: 'About', folders: [] }

// The house before the brand, drawn as the site's other marks are: lines of
// one and a half, square at their ends and corners. It is part of the name:
// as tall as its capitals and a little more, in its colour. Its door is solid.
export const HOUSE = '<svg class="menu_house" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">'
  + '<path d="M1.75 6.75 8 1.5l6.25 5.25v7.5H1.75z" fill="none" stroke="currentColor" stroke-width="1.5"/>'
  + '<path d="M6.5 9.75h3v4.5h-3z" fill="currentColor"/></svg>'

// The brand's link: to the home page, by the first number key. home: whether this is that page.
export const brandLink = (href, words, folders, home) => {
  const here = home ? ' aria-current="page"' : ''

  return `<a class="menu_brand" href="${href}"${hotkey(ABOUT, folders)}${here}>`
    + `${HOUSE}<span class="menu_name">${words}</span></a>`
}

/*
** Helpers
** ---------------------
*/

// Indents every line, except the lines of a <pre> after its first: those are content
export const indent = (text, spaces) => {
  let inPre = false

  return text.split('\n').map(line => {
    const out = line && !inPre ? ' '.repeat(spaces) + line : line
    if (line.includes('<pre')) inPre = true
    if (line.includes('</pre>')) inPre = false
    return out
  }).join('\n')
}

const current = (isCurrent, exact) => (isCurrent ? ` aria-current="${exact ? 'page' : 'true'}"` : '')

// The folders that hold something, with only those under them that do: what the site shows
export const filled = folders => folders
  .filter(folder => folder.entries.length)
  .map(folder => ({ ...folder, folders: filled(folder.folders) }))

// Is a page of this folder (here: its path), or of one under it?
const within = (folder, here) => here === folder.path || here.startsWith(`${folder.path}/`)

/*
** Menu
** ---------------------
*/
// Its line is in the middle of its box, open or closed, so it stands under the house
const CHEVRON = '<svg viewBox="0 0 10 15" width="10" height="15" aria-hidden="true">'
  + '<path d="M2.875 3.25 7.125 7.5l-4.25 4.25" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>'

// The rows of a menu, the site's or the admin's: the folders, each with the
// folders in it (row: the link of one). A folder with folders in it is a
// group: they are in a box that the arrow at the start of its row opens and
// closes. It is open where you are (here: the path of the folder you are in),
// and closed elsewhere, so the menu stays short however many there are. Each
// row says how much is in it, and its depth (--depth) sets how far it stands in.
export function menuRows(folders, here, row, depth = 0) {
  const step = depth ? ` style="--depth: ${depth}"` : ''

  return folders.map(folder => {
    if (!folder.folders.length) return `<li${step}>${row(folder)}</li>`

    const open  = within(folder, here) ? ' open' : ''
    const names = folder.folders.map(sub => sub.title)
    const said  = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]

    return `<li class="menu_group"${step}>
  ${row(folder)}
  <details class="menu_subs"${open}>
    <summary class="menu_toggle" aria-label="${escape(said)}">${CHEVRON}</summary>
    <ul class="menu_list" role="list">
${indent(menuRows(folder.folders, here, row, depth + 1), 6)}
    </ul>
  </details>
</li>`
  }).join('\n')
}

// How much a row of the menu holds, at its end
export const menuValue = amount => `<span class="menu_value">${amount}</span>`

// The number keys lead to the rows at the top, 1 to the home page by the brand, without a label:
// as a label they read as a count. The search box lists the keys.
export const hotkey = (folder, top) => {
  const key = [ABOUT, ...top].findIndex(item => item.path === folder.path) + 1
  return key ? ` data-hotkey="${key}" aria-keyshortcuts="${key}"` : ''
}

// here: the path of the folder the page is in, or the name of a page of its own (about, colophon, feed)
function menu(here, path, { elsewhere = [], folders = [], colophon = false } = {}) {
  const row = folder => {
    const mark   = current(folder.path === here, folder.href === path)
    const amount = folder.entries ? ` ${menuValue(folder.entries.length)}` : ''

    return `<a class="menu_item" href="${folder.href}"${hotkey(folder, folders)}${mark}>`
      + `${escape(folder.title)}${amount}</a>`
  }
  const items = menuRows(folders, here, row)

  // Your own places on other sites, from the About page. rel="me" tells
  // those sites that this one is yours too.
  const places = elsewhere.map(link => (
    `<a class="menu_item" href="${escape(link.url)}" rel="me">${ICONS.out}${escape(link.label)}</a>`
  ))

  // The rows of the site itself. Search waits for script (application.js). The
  // colophon has a row of its own when the site has one.
  const at   = name => current(here === name, true)
  const site = [
    `<button class="menu_item menu_search" type="button" data-search hidden>${ICONS.search}Search</button>`,
    ...colophon
      ? [`<a class="menu_item" href="/colophon/"${at('colophon')}>${ICONS.colophon}Colophon</a>`]
      : [],
    `<a class="menu_item" href="/feed/"${at('feed')}>${ICONS.feed}RSS feed</a>`,
  ]
  const list = rows => rows.map(row => `<li>${row}</li>`).join('\n')

  // The foot of the menu, apart from the folders: your places elsewhere, and
  // under a rule the rows of the site itself. The places need no heading: the
  // mark of a link that leaves says it, and the list is named for a reader.
  const elsewhereRows = places.length ? `
    <ul class="menu_list" role="list" aria-label="Elsewhere">
${indent(list(places), 6)}
    </ul>
` : ''

  return `<nav class="pane pane--menu menu" id="menu" popover aria-label="Main">
  ${brandLink('/', BRAND, folders, here === 'about')}
  <button class="menu_close" type="button" popovertarget="menu" popovertargetaction="hide" aria-label="Close the menu">×</button>

  <ul class="menu_list menu_list--folders" role="list">
${indent(items, 4)}
  </ul>

  <div class="menu_base">${elsewhereRows}
    <ul class="menu_list" role="list" aria-label="Site">
${indent(list(site), 6)}
    </ul>
  </div>
</nav>`
}

// The icons of the menu's foot and of the bar, drawn as the house, the
// chevron and the marks of arrow.css are: straight lines of one weight with
// square ends, on the half dots of a 16 grid so they stay sharp, corners cut
// at the angle of the house's roof, and at most one solid block, as its door
const glyph = (drawn, name = '') => `<svg${name && ` class="${name}"`} viewBox="0 0 16 16" width="16" `
  + 'height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5">'
  + `${drawn}</svg>`

const solid = box => `<path d="${box}" fill="currentColor" stroke="none"/>`

const DRAWN = {
  // A link that leaves: the window, and the corner of the one behind it, as in arrow.css
  out:      '<path d="M2.75 6.75h6.5v6.5h-6.5zM6.75 4.25v-1.5h6.5v6.5h-1.5"/>',
  search:   '<path d="M5 2.25h3.5l2.25 2.25v3.5L8.5 10.25H5L2.75 8V4.5zM10 10l4.25 4.25"/>',
  colophon: '<path d="M3.25 1.75h6.25l3.25 3.25v9.25h-9.5z"/>'
    + solid('M5.5 10.5h5v1.5h-5z'),
  feed:     `<path d="M2.75 2.75h4l6.5 6.5v4M2.75 7h1.5l4.75 4.75v1.5"/>${solid('M2 11.5h2.5v2.5H2z')}`,
  menu:     '<path d="M2 4.75h12M2 8.25h12M2 11.75h12"/>',

  // The admin's foot: two sliders, the house of the site, and a sheet going up out of a tray
  settings: '<path d="M2 4.75h7.75M13 4.75h1M9.75 2.75h2.5v4h-2.5zM2 11.25h1.5M7 11.25h7"/>'
    + solid('M3.5 9.25h3v4h-3z'),
  site:     '<path d="M1.75 6.75 8 1.5l6.25 5.25v7.5H1.75z"/>' + solid('M6.5 9.75h3v4.5h-3z'),
  publish:  '<path d="M2.75 9.75v3.5h10.5v-3.5M7.75 10.5V2.75M4.5 6l3.25-3.25L11 6"/>',
}

export const ICONS = Object.fromEntries(
  Object.entries(DRAWN).map(([key, drawn]) => [key, glyph(drawn, 'menu_icon')]),
)

// One of the same icons, with a class of its own, for elsewhere (the admin's bar and fields)
export const icon = (key, name) => glyph(DRAWN[key], name)

/*
** Menu and search buttons
** Description: On small screens, where the menu has no pane of its own.
**              The menu button works without script: the menu is a popover.
** ---------------------
*/
// Opens the search box where the menu, with Search at its foot, is out of sight.
// It waits hidden for script, as Search in the menu does.
const searchButton = '<button class="pane_menu pane_search" type="button" aria-label="Search" '
  + `data-search hidden>\n  ${glyph(DRAWN.search)}\n</button>`

const menuButton = '<button class="pane_menu" type="button" popovertarget="menu" aria-label="Menu">'
  + `\n  ${glyph(DRAWN.menu)}\n</button>`

/*
** List pane
** ---------------------
*/
// A list longer than this is cut short on a page: its first rows, then a row
// that leads to the page with all of them (all: its address and its words).
// application.js puts the other rows in place when that row is reached, so
// with script the list simply goes on.
export const LIST_LIMIT = 30

function listPane({ title, rows, all, intro = '' }) {
  const more = all && `<a class="list_row list_row--more" href="${all[0]}" data-list-more>
  <span class="list_title">${all[1]}</span>
</a>`

  const shown = all ? [...rows.slice(0, LIST_LIMIT), more] : rows

  return `<section class="pane pane--list" id="list" popover aria-labelledby="list-title">
  <header class="pane_header">
${indent(menuButton, 4)}
    <h2 class="pane_title" id="list-title">${title}</h2>
${indent(searchButton, 4)}
  </header>
${intro && `\n${indent(intro, 2)}\n`}
  <ol class="list" role="list">
${shown.map(row => `    <li>\n${indent(row, 6)}\n    </li>`).join('\n')}
  </ol>
</section>`
}

// One row of a list: the title of an entry, and under it one line: a draft
// says so, then its day and the folder it is in. The day comes first: days are
// near enough one width, so the folders after them start in one place. The
// lede is left out: the entry is open beside the list, and a list reads more
// evenly without it.
// Search still shows it (its row template, below). The admin shows the same
// rows: there a row leads to a form (href). mark: what says that a row is the
// current one. A day from the newest year of the list
// (newestYear) is said as 7 Dec, an older one as Aug 2025.
export const newestOf = entries => entries.map(entry => entry.date).sort().at(-1)?.slice(0, 4)

export function entryRow(entry, { newestYear, mark = '', href = entry.href }) {
  const when = entry.date.startsWith(newestYear)
    ? day(entry.date)
    : `${month(entry.date)} ${entry.date.slice(0, 4)}`
  const said = escape(entry.folder.title) + (entry.draft ? ', a draft' : '')

  // The folder under the title, the day at the far end of that line
  return `<a class="list_row" href="${href}"${mark}>
  <span class="list_title">${escape(entry.title)}</span>
  <span class="list_kind">${said}</span>
  <time class="list_when" datetime="${entry.date}">${when}</time>
</a>`
}

// The title of a list: the folder's part of the address, every folder in it
// by its name on disk, each of those leading up to its own list (hrefOf: the
// address of a folder's list, which in the admin is the admin's). It ends in
// a slash, as the brand does: a slash ends a folder, and what is shown beside
// it goes on from there.
export const listPath = (folder, hrefOf = each => each.href) => {
  const slash = '<span class="pane_slash">/</span>'
  const up    = []
  for (let each = folder.parent; each; each = each.parent) {
    up.unshift(`<a class="pane_up" href="${hrefOf(each)}">${escape(each.slug)}</a>${slash}`)
  }

  return `<span class="pane_path">${up.join('')}${escape(folder.slug)}${slash}</span>`
}

// The list pane of a folder: everything in it and under it, the newest first.
// currentHref: the row that is marked. whole: every row, however many: that
// is the page a list that is cut short leads to.
export function folderList(folder, currentHref, exact, whole = false) {
  const { entries } = folder
  const newestYear  = newestOf(entries)
  const cut         = !whole && entries.length > LIST_LIMIT
  const mark        = entry => current(entry.href === currentHref, exact)

  return listPane({
    title: listPath(folder),
    intro: listIntro(folder),
    rows:  entries.map(entry => entryRow(entry, { newestYear, mark: mark(entry) })),
    all:   cut ? [`${folder.href}all/`, `All ${entries.length} entries`] : undefined,
  })
}

/*
** Content pane
** Description: day: the page's day. Under the bar lies a ribbon, the year
**              of that day in its weeks (see ribbon.css), and the week of
**              that day is its bright one. No day, no bright week: then
**              the ribbon is of the year the content last changed.
**              listName: what the list is called, for a text that has
**              the whole window (see stage.css). No ribbon lies over
**              such a text, and its bar has a button that opens the list.
** ---------------------
*/
// The ribbon: the year in its 52 weeks, grouped by month. A week is as strong as
// what was added in it (added: how many things, for each week of the year), and
// the week of the page's day is bright.
function ribbon(year, day, added = []) {
  const here   = day ? weekIndex(day) : -1
  const level  = amount => (amount >= 3 ? ' data-added="2"' : amount ? ' data-added="1"' : '')
  const months = [...Array(12)].map(() => [])

  for (let week = 0; week < 52; week++) {
    months[weekMonth(year, week)].push(`<i${week === here ? ' data-here' : level(added[week])}></i>`)
  }

  const groups = months.map(weeks => `<span>${weeks.join('')}</span>`)

  return `<div class="ribbon" aria-hidden="true">${groups.join('')}</div>`
}

// crumb: the last part of the page's address. What leads up to it is said
// beside it: by the brand and the list's title, or on a small screen by the
// link back. Its slash is in a box of its own: see Crumbs in app.css.
function contentPane({ path, back, article, day, listName, shared, crumb }) {
  const last = crumb ?? path.split('/').filter(Boolean).pop() ?? ''

  const opener = listName
    && `<button class="pane_back pane_back--list" type="button" popovertarget="list">${listName}</button>`
  const year  = Number((day ?? shared.changed).slice(0, 4))
  const band  = !listName && ribbon(year, day, shared.added[year])

  const bar = [
    back ? `<a class="pane_back" href="${back[0]}">${back[1]}</a>` : menuButton,
    opener,
    `<p class="crumbs"><span class="crumbs_slash">/</span>${last}</p>`,
    searchButton,
    band,
  ]

  return `<main class="pane pane--content">
  <nav class="pane_bar" aria-label="Breadcrumb">
${indent(bar.filter(Boolean).join('\n'), 4)}
  </nav>

  <div class="pane_body" id="content" tabindex="-1">
    <article class="prose">
${indent(article, 6)}
    </article>
  </div>
</main>`
}

/*
** Articles
** ---------------------
*/
export const nothingYet = '<p>Nothing here yet.</p>'

// The title of a text, and under it the lede when there is one
export const titled = ({ title, lede }) => (
  `<h1>${escape(title)}</h1>${lede ? `\n<p class="prose_lede">${lede}</p>` : ''}`
)

// A day, as a reader sees it and as a program reads it
const dated = iso => `<time datetime="${iso}">${fullDay(iso)}</time>`

// The way out of a page, to what it is about: a link that is kept, or where
// a thing can be had. Its picture, when one is kept, lies small in the button.
function opening({ url, host, cover }) {
  const { src, width, height } = cover ?? {}
  const picture = `<img class="button_picture" src="${src}" width="${width}" height="${height}" alt="">`
  const small   = src ? picture : ''

  return `<p class="prose_open">
  <a class="button button--filled external" href="${escape(url)}">${small}${escape(host)}</a>
</p>`
}

// The page of one entry: its day and the folder it is in, its title and
// lede, its text, and the way to what it is about when it has an url
export function entryArticle(entry) {
  const draft = entry.draft ? ', a draft' : ''
  const open  = entry.url ? `\n\n${opening(entry)}` : ''
  const text  = entry.html ? `\n\n${entry.html}` : ''
  const where = `<a href="${entry.folder.href}">${escape(entry.folder.title)}</a>`

  // A sentence, as the line over a folder's page is: its day, and the folder it is in
  return `<p class="prose_meta">${dated(entry.date)}, in ${where}${draft}</p>
${titled(entry)}${text}${open}`
}

// The rows on either side of this one, at the foot of its text: on a small
// screen the list is not beside it. Each is a label, an address and a title.
export function onward(...rows) {
  const links = rows.filter(Boolean).map(([label, href, title]) => `  <a class="list_row" href="${href}">
    <span class="list_kind">${label}</span>
    <span class="list_title">${escape(title)}</span>
  </a>`)

  if (!links.length) return ''

  return `\n\n<nav class="rows rows--onward" aria-label="More to read">\n${links.join('\n')}\n</nav>`
}

/*
** A folder's own page
** Description: What stands beside a folder's list at the folder's own
**              address, where nothing in the list is picked yet: the
**              folder itself. Above its name, how much is in it and since
**              when; under it, the line its folder.md gives it, or a word
**              on what to do; and the folders in it, if it has any.
** ---------------------
*/
export function folderArticle(folder) {
  const all    = folder.entries
  const newest = all.find(entry => !entry.draft) ?? all[0]
  const held   = `${count(all.length, 'entry', 'entries')}, the newest from ${dated(newest.date)}`
  const lede   = escape(folder.description || 'Pick something from the list.')
  const inside = subfolders(folder) && `\n\n<p>${subfolders(folder)}</p>`

  return `<p class="prose_meta">${held}</p>\n${titled({ title: folder.title, lede })}${inside}`
}

// The folders in a folder that hold something, as one line of links
function subfolders(folder) {
  const links = folder.folders.filter(each => each.entries.length)
    .map(each => `<a href="${each.href}">${escape(each.title)}</a>`)
  const named = links.length > 1 ? `${links.slice(0, -1).join(', ')} and ${links.at(-1)}` : links[0]

  return named ? `In folders of its own: ${named}.` : ''
}

// The same, over the list where the text beside it is out of sight, on a
// small screen: the line of its folder.md and the folders in it, if it has them
function listIntro(folder) {
  const said  = [folder.description && escape(folder.description), subfolders(folder)].filter(Boolean)
  const lines = said.map(line => `  <p>${line}</p>`).join('\n')

  return said.length ? `<div class="list_intro">\n${lines}\n</div>` : ''
}

/*
** Last added
** Description: Under the About text on the home page, one line: the day
**              something was last added to the site. A draft does not count.
** ---------------------
*/
export function lastAdded(entries) {
  const newest = entries.find(entry => !entry.draft)

  return newest ? `<p class="prose_meta">Last added on ${dated(newest.date)}</p>` : ''
}

/*
** Search
** Description: A box over the page to find a page by its words. It is
**              opened from the menu. application.js fills the list from
**              search.json, one row from the template for each find.
**              At its foot are the keys that work anywhere on the site:
**              the one place that shows them.
**              The admin has the box too, with an index of its own and
**              its own keys added at the foot (more).
** ---------------------
*/
export const searchBox = (keys, { index = '/search.json', more = '' } = {}) => `<dialog class="search" `
  + `aria-label="Search" data-index="${index}">
  <div class="search_head">
    <input class="search_field" type="text" placeholder="Search" aria-label="Search" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go">
    <button class="search_cancel" type="button">Cancel</button>
  </div>
  <ol class="list search_results" role="list"></ol>
  <p class="search_none" hidden>Nothing with those words.</p>
  <p class="search_none" data-search-failed hidden>The search could not be loaded.</p>

  <p class="search_keys">
    Keys
    <span><kbd>1</kbd>–<kbd>${keys}</kbd> Home and folders</span>
    <span><kbd>J</kbd> <kbd>K</kbd> List</span>
    <span><kbd data-search-key>Ctrl K</kbd> Search</span>${more && `\n    ${more}`}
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
    where: { and: [
      { selector_matches: '.app a' },
      { href_matches: '/*' },
      { not: { href_matches: '/feed.xml' } },
    ] },
    eagerness: 'moderate',
  }],
}

// A link that leaves the site opens in a tab of its own, so the site is
// still there when you come back. A full address of the site itself stays.
const outgoing = html => html.replace(/<a\s[^>]*?href="(https?:\/\/[^"]*)"[^>]*>/g, (tag, href) => {
  const own = `${href}/`.startsWith(`${SITE.url}/`)

  return own || tag.includes(' target=') ? tag : `${tag.slice(0, -1)} target="_blank">`
})

// here: the folder the page is in, by its path, or the name of a page of its own.
// style: the design of the text on this page, when it has one of its own: a
// stylesheet for this page alone. Its rules are fenced to what is under the
// bar, so none can reach the bar, the menu, the list or the search box.
// :scope is that part of the page. The house's styles are in layers, so any
// rule of the text wins. Such a text always has the stage: the whole window,
// with the menu and the list beside it only when asked for (stage.css).
// listName: what the list beside it is called. crumb: the last part of the
// address, when it is not the last part of path.
// shared: what every page has the same: see pages.mjs.
export function render({
  path, title, description, view, here, list, back, article, shared, day, style = '', listName = '', crumb,
}) {
  const content = contentPane({ path, back, article, day, listName: style && listName, shared, crumb })
  const panes   = [menu(here, path, shared), list, content]
    .filter(Boolean)
    .map(pane => indent(pane, 6))
  const own     = style && `\n    <style>@scope (.pane_body) {\n${style.replaceAll('</', '<\\/')}\n}</style>`

  // What a chat or a social site shows when the page's address is pasted there
  const suffix = ` · ${SITE.name}`
  const pasted = title.endsWith(suffix) ? title.slice(0, -suffix.length) : title

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">

    <title>${curly(escape(title))}</title>
    <meta name="description" content="${escape(description)}">
    <meta name="color-scheme" content="dark">

    <meta property="og:title" content="${escape(pasted)}">
    <meta property="og:description" content="${escape(description)}">
    <meta property="og:url" content="${SITE.url}${path}">
    <meta property="og:site_name" content="${SITE.name}">

    <script src="/assets/javascript/theme.js"></script>
    <link rel="preload" href="/assets/fonts/inter-latin.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="stylesheet" href="/assets/stylesheets/application.css">${own}
    <link rel="icon" href="/assets/images/favicon.svg" type="image/svg+xml">
    <link rel="apple-touch-icon" href="/assets/images/apple-touch-icon.png">
    <link rel="alternate" href="/feed.xml" type="application/atom+xml" title="${SITE.name}">

    <script src="/assets/javascript/application.js" type="module"></script>
    <script type="speculationrules">${JSON.stringify(SPECULATION)}</script>
  </head>

  <body>
    <a class="skip" href="#content">Skip to content</a>

    <div class="app app--${view}${style ? ' app--stage' : ''}">
${outgoing(curly(panes.join('\n\n')))}
    </div>

${indent(searchBox(shared.folders.length + 1), 4)}
  </body>
</html>
`
}
