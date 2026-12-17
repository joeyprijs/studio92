/*
** ---------------------
** Title: application.js
** Description: Small extras. The site works without any of them.
** ---------------------
*/

/*
** Search
** Description: A box over the page that finds a page by its words. It opens
**              from its row in the menu, or with Cmd+K (Ctrl+K off a Mac).
**              What can be found is one file, made by the build and fetched
**              when the box first opens: the one its data-index names. A
**              find has every word you typed, and the finds with those
**              words in their title come first.
**              The arrow keys choose a find and Enter opens it.
** ---------------------
<button type="button" data-search hidden>Search</button>

<dialog class="search" data-index="/search.json">
  <input class="search_field">
  <ol class="search_results"></ol>
  <p class="search_none" hidden>Nothing with those words.</p>
  <p class="search_none" data-search-failed hidden>The search could not be loaded.</p>
  <p class="search_keys"><kbd data-search-key>Ctrl K</kbd> Search</p>
  <template><li><a class="list_row">…</a></li></template>
</dialog>
** ---------------------
*/
const search = document.querySelector('.search')

if (search) {
  const field   = search.querySelector('.search_field')
  const results = search.querySelector('.search_results')
  const none    = search.querySelector('.search_none')
  const failed  = search.querySelector('[data-search-failed]')
  const row     = search.querySelector('template').content
  const buttons = document.querySelectorAll('[data-search]') // in the menu, and in the bar on a small screen

  let items

  // Words in small letters, with a curly quote and the one a keyboard types taken as one
  const plainly = text => text.toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"')

  const find = () => {
    if (!items) return // typed before the file was here: it is asked again when it is

    const words = plainly(field.value).split(/\s+/).filter(Boolean)
    const named = item => words.every(word => plainly(item.title).includes(word))
    const found = items
      .filter(item => words.every(word => item.words.includes(word)))
      .sort((a, b) => named(b) - named(a))
      .slice(0, 20)

    results.replaceChildren(...found.map(item => {
      // A copy of the row, taken into this page so the link's address is read from here
      const copy = document.importNode(row, true)
      const link = copy.querySelector('a')

      link.href = item.url
      if (link.origin !== location.origin) link.target = '_blank'

      copy.querySelector('.list_title').textContent = item.title
      copy.querySelector('.list_sub').textContent   = item.sub
      copy.querySelector('.list_meta').textContent  = item.kind

      return copy
    }))

    results.querySelector('a')?.setAttribute('aria-current', 'true')
    none.hidden = found.length > 0
  }

  // Everything that can be found, each with its words plainly, to look through
  const load = async () => {
    const file = await fetch(search.dataset.index || '/search.json')

    return (await file.json()).map(item => ({
      ...item,
      words: plainly(`${item.title} ${item.sub} ${item.text}`),
    }))
  }

  const open = async () => {
    putBack()
    search.showModal()
    field.select()
    failed.hidden = true

    // Without the file there is nothing to find. The box says so, and asks for it again next time.
    try {
      items ??= await load()
      find()
    } catch {
      failed.hidden = false
    }
  }

  field.addEventListener('input', find)

  field.addEventListener('keydown', event => {
    const finds   = [...results.querySelectorAll('a')]
    const current = finds.findIndex(link => link.hasAttribute('aria-current'))
    const next    = finds[current + { ArrowDown: 1, ArrowUp: -1 }[event.key]]

    if (event.key === 'Enter') finds[current]?.click()
    if (!next) return

    event.preventDefault()
    finds[current].removeAttribute('aria-current')
    next.setAttribute('aria-current', 'true')
    next.scrollIntoView({ block: 'nearest' })
  })

  // A find that opens in another tab leaves this page as it was. A click beside the box closes it.
  results.addEventListener('click', () => search.close())
  search.addEventListener('click', event => { if (event.target === search) search.close() })
  search.querySelector('.search_cancel').addEventListener('click', () => search.close())

  document.addEventListener('keydown', event => {
    if (event.key !== 'k' || !(event.metaKey || event.ctrlKey)) return

    event.preventDefault()
    if (search.open) search.close()
    else open()
  })

  // On a touch screen, moving the list puts the keyboard away, so all of it can be seen
  results.addEventListener('touchmove', () => field.blur(), { passive: true })

  // The foot of the box names the keys that open it: on a Mac, the Mac's own
  if (/Mac/.test(navigator.platform)) search.querySelector('[data-search-key]').textContent = '⌘K'

  for (const button of buttons) {
    button.addEventListener('click', open)
    button.hidden = false
  }
}

/*
** Not found
** Description: The page for an address that does not exist is one file,
**              which the host sends for every such address. Its bar says
**              the address that was asked for, not the file's.
** ---------------------
<p class="crumbs"><span class="crumbs_slash">/</span>404</p>
<h1 data-missing>Nothing at this address.</h1>
** ---------------------
*/
if (document.querySelector('[data-missing]')) {
  const asked = location.pathname.replace(/^\/|\/$/g, '')
  document.querySelector('.crumbs').lastChild.textContent = asked
}

/*
** Menu groups
** Description: A group of the menu that you open or close stays so, from
**              page to page and from visit to visit, as in the sidebar of
**              an app. The page itself opens the groups on the way to where
**              you are (menuRows() in templates.mjs), and those stay open
**              too when you go on: a group closes only when you close it.
**              The ones you opened before are opened here. A group is
**              known by the address of its row.
** ---------------------
<li class="menu_group">
  <a class="menu_item" href="/favorites/">Favorites</a>
  <details class="menu_subs" open>
    <summary class="menu_toggle">…</summary>
  </details>
</li>
** ---------------------
*/
const groups = document.querySelectorAll('.menu_subs')

if (groups.length) {
  const kept   = 'menu: open'
  const nameOf = group => group.previousElementSibling.getAttribute('href')

  let opened = []
  try { opened = JSON.parse(localStorage.getItem(kept)) ?? [] } catch {}

  // What this menu says now. Groups it does not have, as the admin's on the site, are left as they were.
  const here = new Set([...groups].map(nameOf))
  const keep = () => {
    const open = [...groups].filter(group => group.open).map(nameOf)

    opened = [...opened.filter(name => !here.has(name)), ...open]
    try { localStorage.setItem(kept, JSON.stringify(opened)) } catch {}
  }

  for (const group of groups) {
    if (opened.includes(nameOf(group))) group.open = true
    group.addEventListener('toggle', keep)
  }

  keep()
}

/*
** Over the page
** Description: A pane that lies over the page is a popover: the menu on a
**              small screen, and the list and the menu beside a text that
**              has the whole window. If one is open when the window
**              crosses the width at which the panes change places, it is
**              closed, so it goes back to where it belongs.
** ---------------------
<nav class="pane pane--menu menu" id="menu" popover>
<section class="pane pane--list" id="list" popover>
** ---------------------
*/
function putBack() {
  for (const pane of document.querySelectorAll('.pane:popover-open')) pane.hidePopover()
}

matchMedia('(width >= 64em)').addEventListener('change', putBack)

/*
** Back
** Description: On a small screen an entry has a link back to its list. If
**              you came from a list higher up that holds it too, the link
**              leads back to that one, by its name. If the list is where
**              you came from, the link goes back the way the browser's own
**              button does, so the list is where you left it and not at
**              its top again.
** ---------------------
<a class="pane_back" href="/writing/">Writing</a>
** ---------------------
*/
function goBack(pane) {
  const back = pane.querySelector('.pane_back')
  if (!back) return

  // Come from a list higher up that holds this entry, as every favorite: it is that list you
  // go back to, by its name in the menu
  let from
  try { from = new URL(document.referrer) } catch {}

  const above = from?.origin === location.origin && from.pathname !== location.pathname
    && location.pathname.startsWith(from.pathname)
  const name  = above && document.querySelector(`.menu a[href="${CSS.escape(from.pathname)}"]`)

  if (name) {
    back.href        = from.pathname
    back.textContent = name.firstChild.textContent.trim()
  }

  back.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return
    if (document.referrer !== back.href || history.length < 2) return

    event.preventDefault()
    history.back()
  })
}

/*
** Hotkeys
** Description: A single key follows the link or presses the button that
**              carries it. J and K walk the list in the second pane: to
**              the row under the current one, and to the row above it.
**              Not while you type, and not while the search box is open.
**              The search box lists the keys.
** ---------------------
<a href="/links/" data-hotkey="2">Links</a>

<ol class="list">
  <li><a class="list_row" aria-current="page">…</a></li>
  <li><a class="list_row">…</a></li>
</ol>
** ---------------------
*/
document.addEventListener('keydown', event => {
  if (event.metaKey || event.ctrlKey || event.altKey) return
  if (event.target.closest('input, textarea, select, [contenteditable], dialog')) return

  const step = { j: 'nextElementSibling', k: 'previousElementSibling' }[event.key]

  if (step) {
    // From the row of what is open, or where nothing is yet, from the top
    const current = document.querySelector('.pane--list > .list [aria-current]')?.parentElement
    const first   = document.querySelector('.pane--list > .list > li')
    const next    = current ? current[step] : event.key === 'j' && first
    next?.querySelector('a')?.click()
  } else {
    document.querySelector(`[data-hotkey="${CSS.escape(event.key)}"]`)?.click()
  }
})

/*
** Title in the bar
** Description: Once the page's heading has scrolled out of view, its text
**              takes the place of the crumbs in the content pane's first
**              row, so you still see what you are reading.
** ---------------------
<main class="pane pane--content">
  <nav class="pane_bar">…</nav>
  <div class="pane_body"><h1>Panes, not pages</h1></div>
</main>
** ---------------------
*/
function titleInBar(pane) {
  const bar     = pane.querySelector(':scope > .pane_bar')
  const heading = pane.querySelector('.pane_body h1')

  if (!bar || !heading) return

  const title = document.createElement('span')

  title.className   = 'pane_now'
  title.textContent = heading.textContent
  title.setAttribute('aria-hidden', 'true') // the heading itself is still in the page
  bar.querySelector('.crumbs').after(title) // in its place, before the search button

  // Out of view above the bar, not waiting below the fold
  new IntersectionObserver(([entry]) => {
    const above = entry.boundingClientRect.top < bar.getBoundingClientRect().bottom
    bar.classList.toggle('pane_bar--titled', !entry.isIntersecting && above)
  }, { rootMargin: `-${bar.offsetHeight}px 0px 0px` }).observe(heading)
}

/*
** Copy
** Description: A block of code in a text gets a button that copies it: a
**              sheet with the corner of another behind it, apart from it
**              as the two windows of a link that leaves are, and a tick for
**              a moment once it is done. The block is put in a box with the
**              button, so the button stays in its corner while a long line
**              scrolls under it.
** ---------------------
<div class="code">
  <pre><code>…</code></pre>
  <button class="code_copy" type="button" aria-label="Copy the code" title="Copy"><svg>…</svg></button>
</div>
** ---------------------
*/
const icon = path => '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">'
  + `<path d="${path}" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>`

const sheets = icon('M6.75 6.75h6.5v6.5h-6.5zM4.25 9.25h-1.5v-6.5h6.5v1.5')
const tick   = icon('M3 8.5l3.25 3.25L13 5')

function copyButtons(pane) {
  if (!navigator.clipboard) return

  for (const pre of pane.querySelectorAll('.prose pre')) {
    const box    = document.createElement('div')
    const button = document.createElement('button')
    const say    = (label, picture) => {
      button.setAttribute('aria-label', label)
      button.innerHTML = picture
    }

    box.className    = 'code'
    button.className = 'code_copy'
    button.type      = 'button'
    button.title     = 'Copy'
    say('Copy the code', sheets)

    pre.replaceWith(box)
    box.append(pre, button)

    button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(pre.textContent.trimEnd())
        say('Copied', tick)
      } catch {
        say('Not copied', sheets)
      }

      setTimeout(() => say('Copy the code', sheets), 1500)
    })
  }
}

/*
** Zoom
** Description: A picture that is larger than the text shows it is a link to
**              its file (markdown.mjs). Here it opens over the page instead,
**              as large as the window lets it be, with what it shows under
**              it. A click anywhere or Escape closes it.
** ---------------------
<a class="zoom" href="/writing/three-panes.png"><img alt="…"></a>

<dialog class="zoom_view">
  <img>
  <p class="zoom_words">…</p>
</dialog>
** ---------------------
*/
const view    = document.createElement('dialog')
const picture = document.createElement('img')
const words   = document.createElement('p')

view.className  = 'zoom_view'
words.className = 'zoom_words'
view.append(picture, words)
view.addEventListener('click', () => view.close())

function zoomPictures(pane) {
  const zooms = pane.querySelectorAll('a.zoom')
  if (zooms.length && !view.isConnected) document.body.append(view)

  for (const zoom of zooms) {
    zoom.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey) return

      const shown = zoom.querySelector('img')
      const told  = zoom.closest('figure')?.querySelector('figcaption')?.textContent || shown.alt

      event.preventDefault()
      picture.src       = zoom.href
      picture.alt       = shown.alt
      words.textContent = told
      words.hidden      = !told
      view.showModal()
    })
  }
}

/*
** Scroll keys
** Description: On a wide screen the content pane's body scrolls, not the
**              page. A scroll key pressed while nothing has focus goes to it.
** ---------------------
<div class="pane_body" tabindex="-1">
** ---------------------
*/
document.addEventListener('keydown', event => {
  if (document.activeElement !== document.body) return
  if (![' ', 'ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End'].includes(event.key)) return

  document.querySelector('.pane_body')?.focus({ preventScroll: true })
})

/*
** List
** Description: On a wide screen the list scrolls by itself. Every page
**              brings a new copy of it, which is put where the last one
**              was left, so the row you picked stays where you picked it.
**              A current row that is still out of view is scrolled to.
**
**              A long list is cut short on the page, and its last row
**              leads to the page that has every row. Here the rows of
**              that page are fetched and put in that row's place: when
**              the row comes into view, when it is pressed, or at once
**              when the row of the page you are on is not among the ones
**              shown. So the list simply goes on as you scroll.
** ---------------------
<section class="pane pane--list">
  <h2 class="pane_title">Writing</h2>
  <ol class="list">
    <li><a class="list_row" aria-current="page">…</a></li>
    <li><a class="list_row" href="/writing/all/" data-list-more>All 240 entries</a></li>
  </ol>
</section>
** ---------------------
*/
const list = document.querySelector('.pane--list > .list')

if (list) {
  const place = `list: ${document.querySelector('.pane_title')?.textContent}`
  const more  = list.querySelector('[data-list-more]')

  let left = 0

  try {
    left = sessionStorage.getItem(place)
    // A list that is not shown has no place to keep
    addEventListener('pagehide', () => {
      if (list.offsetHeight) sessionStorage.setItem(place, list.scrollTop)
    })
  } catch {}

  const settle = () => {
    list.scrollTop = left
    list.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' })
  }

  // Beside a text with the whole window the list waits until it is asked for, and finds its place then
  list.parentElement.addEventListener('toggle', event => { if (event.newState === 'open') settle() })

  if (more) {
    let rest

    // The rows of the page that has every row go where the last row was,
    // without the ones that are here already
    const fill = html => {
      const page  = new DOMParser().parseFromString(html, 'text/html')
      const shown = new Set([...list.querySelectorAll('a')].map(link => link.getAttribute('href')))
      const rows  = [...page.querySelectorAll('.pane--list > .list > li')]
      const fresh = rows.filter(row => !shown.has(row.querySelector('a').getAttribute('href')))

      more.closest('li').replaceWith(...fresh)

      // The row of the page you are on may be one of them
      if (!list.querySelector('[aria-current]')) {
        const here = list.querySelector(`a[href="${CSS.escape(location.pathname)}"]`)
        here?.setAttribute('aria-current', 'page')
      }
    }

    const load = () => rest ??= fetch(more.href)
      .then(response => (response.ok ? response.text() : Promise.reject(response)))
      .then(fill)

    // If the rows cannot be fetched, the row is still a link to the page that has them
    more.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey) return // to a new tab or window: let it

      event.preventDefault()
      load().catch(() => location.assign(more.href))
    })

    new IntersectionObserver(([row]) => { if (row.isIntersecting) load().catch(() => {}) }).observe(more)

    // An entry whose row is further down than the rows shown: they are fetched at once
    if (list.querySelector('[aria-current]') || !document.querySelector('.app--entry')) settle()
    else load().then(settle, settle)
  } else {
    settle()
  }
}

/*
** The reading pane
** Description: What the text beside the list needs once it is there: the
**              way back, its title in the bar, copy buttons on its code,
**              and pictures that open large. Done for the page's own text,
**              and again for each text put in its place (below).
** ---------------------
*/
const readyText = pane => [goBack, titleInBar, copyButtons, zoomPictures].forEach(ready => ready(pane))

readyText(document.querySelector('.pane--content'))

/*
** Beside the list you are in
** Description: An entry has one address, in the folder its file is in.
**              Where the list and the text stand side by side, a row of
**              the list opens its entry in the text's place only: the
**              list, its place and the menu stay as they are, so a list
**              of every favorite stays that list while you read through
**              it. The address becomes the entry's own, so it can be kept
**              and shared, and back and forward go through what you read.
**              An entry with a design of its own has the whole window, so
**              it is opened as a page. Without script, on a small screen,
**              or after a reload, an entry stands beside its own folder's
**              list: the same page, by its own way.
** ---------------------
<section class="pane pane--list"><ol class="list"><li><a class="list_row" href="/favorites/…/"></li></ol></section>
<main class="pane pane--content">…</main>
** ---------------------
*/
const wide = matchMedia('(width >= 64em)')

if (list && document.querySelector('.pane--content')) {
  const rows = () => [...list.querySelectorAll('.list_row:not([data-list-more])')]

  // The folder whose list this is: its row in the menu is the current one. Read across,
  // the bars say the address: the list's folder, then the rest of it from there down.
  const folder = document.querySelector('.menu [aria-current]')?.getAttribute('href')
  const rest   = (text, href) => {
    const crumb = text.querySelector('.crumbs')
    if (!crumb || !folder || !href.startsWith(folder)) return
    crumb.lastChild.textContent = href.slice(folder.length, -1)
  }

  const open = async (href, remember) => {
    const response = await fetch(href)
    if (!response.ok) throw response

    const page = new DOMParser().parseFromString(await response.text(), 'text/html')
    const text = page.querySelector('.pane--content')
    if (!text || page.querySelector('.app--stage')) throw page // a design of its own: its own page

    const shown = page.querySelector('.pane--list [aria-current]')?.getAttribute('href') ?? href
    for (const row of rows()) row.toggleAttribute('aria-current', row.getAttribute('href') === shown)
    list.querySelector('[aria-current]')?.setAttribute('aria-current', 'page')

    document.adoptNode(text)
    if (page.querySelector('.app--entry')) rest(text, href) // a folder's own page keeps its index.html
    document.querySelector('.pane--content').replaceWith(text)
    document.title = page.title
    readyText(text)

    if (remember) history.pushState({ text: true }, '', href)
  }

  document.addEventListener('click', event => {
    const link = event.target.closest('.pane--list .list_row')
    if (!wide.matches || !link || link.matches('[data-list-more]') || link.origin !== location.origin) return
    if (document.querySelector('.app--stage')) return // the list lies over a design of its own: go as a page
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return

    event.preventDefault()
    open(link.pathname, true).catch(() => location.assign(link.href))
  })

  // Back and forward: the text that was there, in the list that is here
  history.replaceState({ text: true }, '')
  addEventListener('popstate', event => {
    if (!event.state?.text) return
    if (!wide.matches) return location.reload()
    open(location.pathname, false).catch(() => location.reload())
  })
}
