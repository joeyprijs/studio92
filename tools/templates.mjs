/*
** ---------------------
** Title: templates.mjs
** Description: The HTML. Every page is the menu, an optional list pane and
**              the content pane, in that order. This file holds those
**              parts and what goes in them; pages.mjs says which pages
**              there are.
** ---------------------
*/
import { entryHref, kindHref, linkCount, linksByDate } from './content.mjs'
import { inline, markdown } from './markdown.mjs'
import { DOMAIN, SITE } from './site.mjs'
import { count, curly, day, escape, fullDay, month, span, weekIndex, weekMonth } from './text.mjs'

// In the order of the menu. What grows fastest comes first: the favorites.
// Their kinds, the links, the music and any you add in site.json, stand a
// step in under them (under). The favorites themselves are every kind in one list.
// So do the categories of the writing and of the work, under them.
const KINDS = Object.entries(SITE.favorites ?? {}).map(([id, label]) => (
  { id, href: kindHref(id), label, under: 'favorites' }
))

const categoryRows = section => Object.entries(SITE[section] ?? {}).map(([id, label]) => (
  { id, href: `/${section}/${id}/`, label, under: section }
))

export const NAV = [
  { id: 'about', href: '/', label: 'About' },
  { id: 'favorites', href: '/favorites/', label: 'Favorites' },
  ...KINDS,
  { id: 'writing', href: '/writing/', label: 'Writing' },
  ...categoryRows('writing'),
  { id: 'work', href: '/work/', label: 'Work' },
  ...categoryRows('work'),
]

// The sections a site has: all of these, but a kind of favorites or a category
// only when it holds some. Without them the menu has no such row and the site no such page.
export const sections = counts => NAV.filter(item => !item.under || counts[item.id] > 0)

// The sections a number key leads to: the four that stand first in the menu
const keyed = items => items.filter(item => !item.under)

// The brand: the name, with the rest of the address set smaller
const BRAND = DOMAIN.startsWith(SITE.name)
  ? `${SITE.name}<span>${DOMAIN.slice(SITE.name.length)}</span>`
  : SITE.name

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

/*
** Menu
** ---------------------
*/
const CHEVRON = '<svg viewBox="2 0 8 12" width="8" height="12" aria-hidden="true">'
  + '<path d="M4.5 2.5 8 6l-3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>'

// The rows of a menu, the site's or the admin's (row: one section's link;
// counted: whether it says how much is in it). A section with sections
// under it is a group: they are in a box that a chevron at the end of its
// row opens and closes. It is open where you are (here: your section),
// and closed elsewhere, so the menu stays short however many there are.
// A group's row has no count: the sections under it each have theirs.
export function menuRows(shown, here, row) {
  return shown.filter(item => !item.under).map(item => {
    const subs = shown.filter(sub => sub.under === item.id)
    if (!subs.length) return `<li>${row(item, true)}</li>`

    const open  = [item, ...subs].some(each => each.id === here) ? ' open' : ''
    const names = subs.map(sub => sub.label)
    const said  = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]

    return `<li class="menu_group">
  ${row(item, false)}
  <details class="menu_subs"${open}>
    <summary class="menu_toggle" aria-label="${escape(said)}">${CHEVRON}</summary>
    <ul class="menu_list" role="list">
${subs.map(sub => `      <li>${row(sub, true)}</li>`).join('\n')}
    </ul>
  </details>
</li>`
  }).join('\n')
}

// A section shows how much is in it. The number keys lead to the sections
// that stand first, 1 to the first, without a label: as a label they read as
// a count. A kind of favorites has none: there may be many. The search box
// lists the keys.
function menu(section, path, { elsewhere = [], counts = {}, colophon = false } = {}) {
  const shown = sections(counts)
  const row   = (item, counted) => {
    const key    = keyed(shown).indexOf(item) + 1
    const keys   = key ? ` data-hotkey="${key}" aria-keyshortcuts="${key}"` : ''
    const mark   = current(item.id === section, item.href === path)
    const amount = counted && item.id in counts ? ` <span class="menu_value">${counts[item.id]}</span>` : ''
    const kind   = item.under ? 'menu_item menu_item--under' : 'menu_item'

    return `<a class="${kind}" href="${item.href}"${keys}${mark}>${item.label}${amount}</a>`
  }
  const items = menuRows(shown, section, row)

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
  const here        = name => current(section === name, true)
  const colophonRow = colophon
    ? `    <li><a class="menu_item menu_foot" href="/colophon/"${here('colophon')}>Colophon</a></li>\n`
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
${colophonRow}    <li><a class="menu_item menu_foot" href="/feed/"${here('feed')}>RSS feed</a></li>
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

// The rows of a list. The admin shows the same rows: there a row leads to a
// form (href). mark: what says that a row is the current one.
// Over the title of each stands one line, as over the text of its page: a
// draft says so, then where it is (its category, kind or folder) and its day.
// Where it is is left out in a list of only that: the bar says it there.
// A day from the newest year of the list (newestYear) is said as 7 Dec, an
// older one as Aug 2025.
export const newestOf = items => items.map(item => item.date).filter(Boolean).sort().at(-1)?.slice(0, 4)

const labelOf = id => NAV.find(item => item.id === id)?.label ?? ''

function kicker(item, where, newestYear) {
  const when = item.date && (item.date.startsWith(newestYear)
    ? day(item.date)
    : `${month(item.date)} ${item.date.slice(0, 4)}`)
  const said = [
    item.draft && 'Draft',
    where && escape(where),
    when && `<time datetime="${item.date}">${when}</time>`,
  ].filter(Boolean)

  return said.length ? `<span class="list_kind">${said.join(' · ')}</span>\n  ` : ''
}

// within: the category whose list it is, if it is one
const placed = (item, within) => (item.category && item.category !== within ? labelOf(item.category) : '')

// One row of the writing
export function entryRow(entry, { newestYear, mark = '', href = entryHref(entry), within = '' }) {
  const over = kicker(entry, placed(entry, within), newestYear)

  return `<a class="list_row" href="${href}"${mark}>
  ${over}<span class="list_title">${escape(entry.title)}</span>
  <span class="list_sub">${escape(entry.sub)}</span>
</a>`
}

export function projectRow(project, { newestYear, mark = '', href = project.href, within = '' }) {
  const over = kicker(project, placed(project, within), newestYear)

  return `<a class="list_row" href="${href}"${mark}>
  ${over}<span class="list_title">${escape(project.title)}</span>
  <span class="list_sub">${escape(project.sub)}</span>
</a>`
}

// One row of the links or of the music: a link by its title, with the
// folder it is in. link: one of linksByDate(). where: what it says in place
// of the folder, as the kind in the list of every favorite.
export function linkRow(link, { newestYear, mark = '', href, where = link.folder.title }) {
  return `<a class="list_row" href="${href}" data-folder="${link.folder.id}"${mark}>
  ${kicker(link, where, newestYear)}<span class="list_title">${escape(link.title)}</span>
</a>`
}

// A choice that stands in a list's bar in the place of its count. options:
// [value, title, amount] each; picked: the value it shows first; label: what
// is chosen; go: its values are pages to go to, not folders to show.
// application.js puts it in the count's place and does what picking says.
function choice(options, picked, label, go = false) {
  const option = ([value, title, amount]) => `<option value="${value}"${value === picked ? ' selected' : ''} `
    + `data-count="${amount}">${escape(title)} ${amount}</option>`
  const [, title, amount] = options.find(([value]) => value === picked)

  return `<label class="pane_pick" hidden>
  <span class="pane_picked" aria-hidden="true"><span>${escape(title)}</span> <span class="pane_count">${amount}</span></span>
  <select data-list-pick${go ? '="go"' : ''} aria-label="${label}">
${options.map(each => `    ${option(each)}`).join('\n')}
  </select>
</label>`
}

// The choice of a folder, for the bar of a list of links: all of them, or one
// folder, each with how many links it holds. It is there when there is more
// than one folder to pick from, and shows the rows of the folder that is picked.
export function folderPick(folders) {
  const filled = folders.filter(folder => folder.links.length)
  if (filled.length < 2) return ''

  const options = filled.map(folder => [folder.id, folder.title, folder.links.length])
  return choice([['', 'All', linkCount(folders)], ...options], '', 'Folder')
}

// The choice of the sections under another, for the bar of its list and of
// theirs: all, the favorites, the writing or the work (parent), or one kind or category.
// Picking one goes to its page (hrefOf: where a section's page is; the admin
// has its own). here: the section whose list it is. It is there when the
// section has some under it to pick.
export function sectionPick(parent, counts, here, hrefOf = item => item.href) {
  const top  = NAV.find(item => item.id === parent)
  const subs = sections(counts).filter(item => item.under === parent)
  if (!subs.length) return ''

  const all     = counts[parent] ?? subs.reduce((sum, sub) => sum + counts[sub.id], 0)
  const options = [[hrefOf(top), 'All', all], ...subs.map(sub => [hrefOf(sub), sub.label, counts[sub.id]])]
  const picked  = hrefOf(NAV.find(item => item.id === here))

  return choice(options, picked, parent === 'favorites' ? 'Kind' : 'Category', true)
}

// whole: every row, however many. That is the page a list that is cut short leads to.
// section: the writing or the work, or one of its categories (its row in NAV).
// pick: the choice of category (sectionPick). With it the bar says which,
// so the title stays the section's.
const WRITING = NAV.find(item => item.id === 'writing')
const WORK    = NAV.find(item => item.id === 'work')

export function writingList(entries, currentSlug, exact, whole = false, section = WRITING, pick = '') {
  const newestYear = newestOf(entries)
  const cut        = !whole && entries.length > LIST_LIMIT
  const mark       = entry => current(entry.slug === currentSlug, exact)

  return listPane({
    title: WRITING.label,
    total: count(entries.length, 'entry', 'entries'),
    rows:  entries.map(entry => entryRow(entry, { newestYear, mark: mark(entry), within: section.id })),
    pick,
    all:   cut ? [`${section.href}all/`, `All ${entries.length} entries`] : undefined,
  })
}

export function workList(projects, currentSlug, exact, whole = false, section = WORK, pick = '') {
  const newestYear = newestOf(projects)
  const cut        = !whole && projects.length > LIST_LIMIT
  const row        = project => projectRow(project, {
    newestYear, mark: current(project.slug === currentSlug, exact), within: section.id,
  })

  return listPane({
    title: WORK.label,
    total: count(projects.length, 'project', 'projects'),
    rows:  projects.map(row),
    pick,
    all:   cut ? [`${section.href}all/`, `All ${projects.length} projects`] : undefined,
  })
}

// The list pane of the links or of the music: every link, the newest
// first. section: its row in NAV.
export function linksList({ id, label }, folders, currentSlug, exact, whole = false) {
  const links = linksByDate(folders)
  const cut   = !whole && links.length > LIST_LIMIT
  const row   = link => linkRow(link, {
    newestYear: newestOf(links),
    mark: current(link.slug === currentSlug, exact),
    href: `${kindHref(id)}${link.slug}/`,
  })

  return listPane({
    title: label,
    total: count(links.length, 'link', 'links'),
    rows:  links.map(row),
    all:   cut ? [`${kindHref(id)}all/`, `All ${links.length} links`] : undefined,
    pick:  folderPick(folders),
  })
}

// The list pane of the favorites: the links and the music in one list, the
// newest first. A row says which of the two it is, and leads to its page
// there. favorites: every one of them, as pages.mjs gathers them.
export function favoritesList(favorites, currentHref, exact, whole = false, pick = '') {
  const cut = !whole && favorites.length > LIST_LIMIT
  const row = link => linkRow(link, {
    newestYear: newestOf(favorites),
    mark:  current(link.href === currentHref, exact),
    href:  link.href,
    where: link.kind,
  })

  return listPane({
    title: 'Favorites',
    total: count(favorites.length, 'favorite', 'favorites'),
    rows:  favorites.map(row),
    pick,
    all:   cut ? ['/favorites/all/', `All ${favorites.length} favorites`] : undefined,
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

export function entryArticle(entry) {
  const draft = entry.draft ? ' · Draft' : ''

  return `<p class="prose_meta">${dated(entry.date)}${draft}</p>
${titled(entry)}

${entry.html}`
}

// The page of one project. The day it was published stands above its title, when its file names one.
// The way out of a page, to what it is about: a favorite, or where a project can be had.
// small: a picture of it, in the button.
const opening = ({ url, host }, small = '') => `<p class="prose_open">
  <a class="button button--filled external" href="${escape(url)}">${small}${escape(host)}</a>
</p>`

export function projectArticle(project) {
  const published = project.date ? ` · ${dated(project.date)}` : ''
  const open      = project.url ? `\n\n${opening(project)}` : ''

  return `<p class="prose_meta">Project${published}${project.draft ? ' · Draft' : ''}</p>
${titled(project)}

${project.html}${open}`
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

// The page of one link, among the links or the music: the folder it is
// in and the day it was added, its title, what it is (the note), why it is
// here (your remark, as the text of the page), and the way to it. A picture
// that is kept for it lies small in the button. link: one of linksByDate().
export function linkArticle(link) {
  const remark = link.remark ? `\n\n${markdown(link.remark, '/')}` : ''
  const added  = link.date ? ` · ${dated(link.date)}` : ''

  const { src, width, height } = link.cover ?? {}
  const small = src
    ? `<img class="button_picture" src="${src}" width="${width}" height="${height}" alt="">`
    : ''

  return `<p class="prose_meta">${escape(link.folder.title)}${added}</p>
${titled({ title: link.title, lede: inline(link.note) })}${remark}

${opening(link, small)}`
}

/*
** Lately
** Description: Under the About text on the home page, one sentence: the
**              newest of each section, told with a verb of its own, and
**              under it the days they were added between. Only what has
**              a day takes part, as on the ribbon.
** ---------------------
*/
// What each section's newest is told with. A kind of favorites you add is
// told plainly: "added Dune to the books".
const TOLD = {
  writing: title => `wrote ${title}`,
  links:   title => `kept a link to ${title}`,
  music:   title => `listened to ${title}`,
  work:    title => `put ${title} in the work`,
}

const told = ({ id, label }) => TOLD[id] ?? (title => `added ${title} to the ${label.toLowerCase()}`)

export function lately({ entries, projects, links }) {
  const newest = items => items.filter(item => item.date).sort((a, b) => b.date.localeCompare(a.date))[0]
  const items  = {
    writing: newest(entries),
    ...Object.fromEntries(KINDS.map(({ id }) => [id, newest(linksByDate(links[id] ?? []))])),
    work:    newest(projects),
  }

  // The writing first, then the favorites, then the work
  const order = ['writing', ...KINDS.map(({ id }) => id), 'work']
  const shown = order.map(id => NAV.find(item => item.id === id)).filter(({ id }) => items[id])
  if (!shown.length) return ''

  const where = ({ id, href }) => items[id].href ?? `${href}${items[id].slug}/` // an entry knows its own
  const link  = section => `<a href="${where(section)}">${escape(items[section.id].title)}</a>`
  const parts = shown.map(section => told(section)(link(section)))
  const said  = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0]
  const days  = shown.map(({ id }) => items[id].date).sort()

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

// style: the design of the text on this page, when it has one of its own: a
// stylesheet for this page alone. Its rules are fenced to what is under the
// bar, so none can reach the bar, the menu, the list or the search box.
// :scope is that part of the page. The house's styles are in layers, so any
// rule of the text wins. Such a text always has the stage: the whole window,
// with the menu and the list beside it only when asked for (stage.css).
export function render({
  path, title, description, view, section, list, back, article, shared, day, style = '',
}) {
  const listName = style && NAV.find(item => item.id === section).label
  const content  = contentPane({ path, back, article, day, listName, shared })
  const panes    = [menu(section, path, shared), list, content].filter(Boolean).map(pane => indent(pane, 6))
  const own      = style && `\n    <style>@scope (.pane_body) {\n${style.replaceAll('</', '<\\/')}\n}</style>`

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

${indent(searchBox(keyed(sections(shared.counts)).length), 4)}
  </body>
</html>
`
}
