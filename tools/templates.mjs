/*
** ---------------------
** Title: templates.mjs
** Description: The HTML. Every page is the menu, an optional list pane and
**              the content pane, in that order. This file holds those
**              parts and what goes in them; pages.mjs says which pages
**              there are.
** ---------------------
*/
import { trail } from './content.mjs'
import { DOMAIN, SITE } from './site.mjs'
import { count, curly, day, escape, fullDay, month, span, weekIndex, weekMonth } from './text.mjs'

// The brand: the name, with the rest of the address set smaller
const BRAND = DOMAIN.startsWith(SITE.name)
  ? `${SITE.name}<span>${DOMAIN.slice(SITE.name.length)}</span>`
  : SITE.name

// The first row of the menu, above the folders: the home page
export const ABOUT = { path: 'about', href: '/', title: 'About', folders: [] }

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
const CHEVRON = '<svg viewBox="2 0 8 12" width="8" height="12" aria-hidden="true">'
  + '<path d="M4.5 2.5 8 6l-3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>'

// The rows of a menu, the site's or the admin's: the folders, each with the
// folders in it (row: the link of one; counted: whether it says how much is
// in it). A folder with folders in it is a group: they are in a box that a
// chevron at the end of its row opens and closes. It is open where you are
// (here: the path of the folder you are in), and closed elsewhere, so the
// menu stays short however many there are. A group's row has no count: the
// folders in it each have theirs.
export function menuRows(folders, here, row, depth = 0) {
  return folders.map(folder => {
    if (!folder.folders.length) return `<li>${row(folder, true, depth)}</li>`

    const open  = within(folder, here) ? ' open' : ''
    const names = folder.folders.map(sub => sub.title)
    const said  = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]

    return `<li class="menu_group">
  ${row(folder, false, depth)}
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

// The number keys lead to the rows at the top, 1 to About, without a label:
// as a label they read as a count. The search box lists the keys.
export const hotkey = (folder, top) => {
  const key = [ABOUT, ...top].findIndex(item => item.path === folder.path) + 1
  return key ? ` data-hotkey="${key}" aria-keyshortcuts="${key}"` : ''
}

// The class of a row: a step in for each folder it is in (depth). How many
// steps is said when it is more than one.
export const rowClass = depth => {
  if (!depth) return 'class="menu_item"'

  return `class="menu_item menu_item--under"${depth > 1 ? ` style="--depth: ${depth}"` : ''}`
}

// here: the path of the folder the page is in, or the name of a page of its own (about, colophon, feed)
function menu(here, path, { elsewhere = [], folders = [], colophon = false } = {}) {
  const row = (folder, counted, depth) => {
    const mark   = current(folder.path === here, folder.href === path)
    const amount = counted && folder.entries ? ` ${menuValue(folder.entries.length)}` : ''

    return `<a ${rowClass(depth)} href="${folder.href}"${hotkey(folder, folders)}${mark}>`
      + `${escape(folder.title)}${amount}</a>`
  }
  const items = menuRows([ABOUT, ...folders], here, row)

  // Your own places on other sites, from the About page. rel="me" tells
  // those sites that this one is yours too.
  const places = elsewhere.map(link => (
    `    <li><a class="menu_item external" href="${escape(link.url)}" rel="me">${escape(link.label)}</a></li>`
  ))

  const outside = places.length ? `
  <p class="menu_label" id="menu-elsewhere">Elsewhere</p>
  <ul class="menu_list" role="list" aria-labelledby="menu-elsewhere">
${places.join('\n')}
  </ul>
` : ''

  // The colophon has a row of its own when the site has one
  const at          = name => current(here === name, true)
  const colophonRow = colophon
    ? `    <li><a class="menu_item menu_foot" href="/colophon/"${at('colophon')}>Colophon</a></li>\n`
    : ''

  return `<nav class="pane pane--menu menu" id="menu" popover aria-label="Main">
  <a class="menu_brand" href="/">${BRAND}</a>
  <button class="menu_close" type="button" popovertarget="menu" popovertargetaction="hide" aria-label="Close the menu">×</button>

  <ul class="menu_list" role="list">
${indent(items, 4)}
  </ul>
${outside}
  <p class="menu_label menu_label--foot" id="menu-site">Site</p>
  <ul class="menu_list" role="list" aria-labelledby="menu-site">
    <li><button class="menu_item menu_search" type="button" data-search hidden>Search</button></li>
${colophonRow}    <li><a class="menu_item menu_foot" href="/feed/"${at('feed')}>RSS feed</a></li>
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
export const LIST_LIMIT = 30

// pick: a choice that stands in the bar with the count (see folderPick)
function listPane({ title, total, rows, all, pick }) {
  const more = all && `<a class="list_row list_row--more" href="${all[0]}" data-list-more>
  <span class="list_title">${all[1]}</span>
</a>`

  const shown = all ? [...rows.slice(0, LIST_LIMIT), more] : rows
  const count = [`<span class="pane_count">${total}</span>`, pick].filter(Boolean).join('\n')

  return `<section class="pane pane--list" id="list" popover aria-labelledby="list-title">
  <header class="pane_header">
${indent(menuButton, 4)}
    <h2 class="pane_title" id="list-title">${title}</h2>
${indent(count, 4)}
  </header>

  <ol class="list" role="list">
${shown.map(row => `    <li>\n${indent(row, 6)}\n    </li>`).join('\n')}
  </ol>
</section>`
}

// One row of a list: the title of an entry, its lede, and under them one
// line: a draft says so, then the folder it is in and its day. The admin
// shows the same rows: there a row leads to a form (href). mark: what says
// that a row is the current one. A day from the newest year of the list
// (newestYear) is said as 7 Dec, an older one as Aug 2025.
export const newestOf = entries => entries.map(entry => entry.date).sort().at(-1)?.slice(0, 4)

export function entryRow(entry, { newestYear, mark = '', href = entry.href }) {
  const when = entry.date.startsWith(newestYear)
    ? day(entry.date)
    : `${month(entry.date)} ${entry.date.slice(0, 4)}`
  const said = [
    entry.draft && 'Draft',
    escape(entry.folder.title),
    `<time datetime="${entry.date}">${when}</time>`,
  ].filter(Boolean)
  const sub = entry.sub ? `\n  <span class="list_sub">${escape(entry.sub)}</span>` : ''

  return `<a class="list_row" href="${href}"${mark}>
  <span class="list_title">${escape(entry.title)}</span>${sub}
  <span class="list_kind">${said.join(' · ')}</span>
</a>`
}

// A choice that stands in a list's bar in the place of its count: this
// folder, All, and each folder in it, each with how much it holds. Picking
// one goes to its page (hrefOf: where a folder's page is; the admin has its
// own). It is there when there is a folder in it to pick.
// application.js puts it in the count's place.
export function folderPick(folder, hrefOf = each => each.href) {
  const subs  = folder.folders.filter(sub => sub.entries.length)
  const total = folder.entries.length
  if (!subs.length) return ''

  const options = [[folder, 'All'], ...subs.map(sub => [sub, sub.title])].map(([each, title]) => (
    `    <option value="${hrefOf(each)}"${each === folder ? ' selected' : ''} `
      + `data-count="${each.entries.length}">${escape(title)} ${each.entries.length}</option>`
  ))

  return `<label class="pane_pick" hidden>
  <span class="pane_picked" aria-hidden="true"><span>All</span> <span class="pane_count">${total}</span></span>
  <select data-list-pick aria-label="Folder">
${options.join('\n')}
  </select>
</label>`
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
    title: escape(folder.title),
    total: count(entries.length, 'entry', 'entries'),
    rows:  entries.map(entry => entryRow(entry, { newestYear, mark: mark(entry) })),
    pick:  folderPick(folder),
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

function contentPane({ path, back, article, day, listName, shared }) {
  // The last part of the page's address. What leads up to it is said beside
  // it: by the brand and the list's title, or on a small screen by the link back.
  const last = path.split('/').filter(Boolean).pop()

  const opener = listName
    && `<button class="pane_back pane_back--list" type="button" popovertarget="list">${listName}</button>`
  const year  = Number((day ?? shared.changed).slice(0, 4))
  const band  = !listName && ribbon(year, day, shared.added[year])

  const bar = [
    back ? `<a class="pane_back" href="${back[0]}">${back[1]}</a>` : menuButton,
    opener,
    `<p class="crumbs">${last ? `/${last}` : DOMAIN}</p>`,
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

// The page of one entry: the folder it is in and its day, its title and
// lede, its text, and the way to what it is about when it has an url
export function entryArticle(entry) {
  const draft = entry.draft ? ' · Draft' : ''
  const open  = entry.url ? `\n\n${opening(entry)}` : ''
  const text  = entry.html ? `\n\n${entry.html}` : ''

  return `<p class="prose_meta">${escape(entry.folder.title)} · ${dated(entry.date)}${draft}</p>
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
** Lately
** Description: Under the About text on the home page, one sentence: the
**              newest of each folder at the top, and under it the days
**              they were added between. Each is told with the verb of the
**              nearest folder it is in that names one (folder.md, verb:
**              wrote), or else as added to its folder.
** ---------------------
*/
export function lately(folders) {
  const newest = folders.map(folder => folder.entries.find(entry => !entry.draft)).filter(Boolean)
  if (!newest.length) return ''

  const told = entry => {
    const link = `<a href="${entry.href}">${escape(entry.title)}</a>`
    const path = trail(entry.folder)
    const verb = path.findLast(folder => folder.verb)?.verb

    return verb ? `${escape(verb)} ${link}` : `added ${link} to the ${escape(path[0].title.toLowerCase())}`
  }

  const parts = newest.map(told)
  const said  = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0]
  const days  = newest.map(entry => entry.date).sort()

  return `<h2>Lately</h2>
<p>I ${said}.</p>
<p class="prose_meta">${span(days[0], days.at(-1))}</p>`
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
const searchBox = keys => `<dialog class="search" aria-label="Search">
  <input class="search_field" type="text" placeholder="Search" aria-label="Search" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go">
  <ol class="list search_results" role="list"></ol>
  <p class="search_none" hidden>Nothing with those words.</p>
  <p class="search_none" data-search-failed hidden>The search could not be loaded.</p>

  <p class="search_keys">
    Keys
    <span><kbd>1</kbd>–<kbd>${keys}</kbd> Sections</span>
    <span><kbd>J</kbd> <kbd>K</kbd> List</span>
    <span><kbd data-search-key>Ctrl K</kbd> Search</span>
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
// listName: what the list beside it is called.
// shared: what every page has the same: see pages.mjs.
export function render({
  path, title, description, view, here, list, back, article, shared, day, style = '', listName = '',
}) {
  const content = contentPane({ path, back, article, day, listName: style && listName, shared })
  const panes   = [menu(here, path, shared), list, content].filter(Boolean).map(pane => indent(pane, 6))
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
    <meta name="color-scheme" content="light dark">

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
