/*
** ---------------------
** Title: application.js
** Description: Small extras. The site works without any of them.
** ---------------------
*/

/*
** Theme switch
** Description: Goes through auto, light and dark, and then the themes that
**              themes.css names in --themes. Auto follows the system.
** ---------------------
<button type="button" data-theme-switch hidden>
  Theme <span data-theme-label>Auto</span>
</button>
** ---------------------
*/
const themeSwitch = document.querySelector('[data-theme-switch]')

if (themeSwitch) {
  const root   = document.documentElement
  const label  = themeSwitch.querySelector('[data-theme-label]')
  const named  = getComputedStyle(root).getPropertyValue('--themes').split(/\s+/).filter(Boolean)
  const themes = ['auto', 'light', 'dark', ...named]

  const currentTheme = () => root.dataset.theme || 'auto'

  themeSwitch.addEventListener('click', () => {
    const theme = themes[(themes.indexOf(currentTheme()) + 1) % themes.length]

    if (theme === 'auto') delete root.dataset.theme
    else root.dataset.theme = theme

    try {
      if (theme === 'auto') localStorage.removeItem('theme')
      else localStorage.setItem('theme', theme)
    } catch {}

    label.textContent = theme.replaceAll('-', ' ')
  })

  label.textContent = currentTheme().replaceAll('-', ' ')
  themeSwitch.hidden = false
}

/*
** Search
** Description: A box over the page that finds a page by its words. It opens
**              from its row in the menu, or with Cmd+K (Ctrl+K off a Mac).
**              What can be found is one file, made by the build and fetched
**              when the box first opens. A find has every word you typed,
**              and the finds with those words in their title come first.
**              The arrow keys choose a find and Enter opens it.
** ---------------------
<button type="button" data-search hidden>Search</button>

<dialog class="search">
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
  const button  = document.querySelector('[data-search]')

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
    const file = await fetch('/search.json')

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

  document.addEventListener('keydown', event => {
    if (event.key !== 'k' || !(event.metaKey || event.ctrlKey)) return

    event.preventDefault()
    if (search.open) search.close()
    else open()
  })

  // The foot of the box names the keys that open it: on a Mac, the Mac's own
  if (/Mac/.test(navigator.platform)) search.querySelector('[data-search-key]').textContent = '⌘K'

  if (button) {
    button.addEventListener('click', open)
    button.hidden = false
  }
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
**              that list is where you came from, the link goes back the
**              way the browser's own button does, so the list is where
**              you left it and not at its top again.
** ---------------------
<a class="pane_back" href="/writing/">Writing</a>
** ---------------------
*/
const back = document.querySelector('.pane_back')

back?.addEventListener('click', event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey) return
  if (document.referrer !== back.href || history.length < 2) return

  event.preventDefault()
  history.back()
})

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
  if (event.target.closest('input, textarea, select, [contenteditable], dialog, .pane_picks')) return

  const step = { j: 'nextElementSibling', k: 'previousElementSibling' }[event.key]

  if (step) {
    const current = document.querySelector('.pane--list > .list [aria-current]')?.parentElement
    current?.[step]?.querySelector('a')?.click()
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
const bar     = document.querySelector('.pane--content > .pane_bar')
const heading = document.querySelector('.pane_body h1')

if (bar && heading) {
  const title = document.createElement('span')

  title.className   = 'pane_now'
  title.textContent = heading.textContent
  title.setAttribute('aria-hidden', 'true') // the heading itself is still in the page
  bar.append(title)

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

if (navigator.clipboard) {
  for (const pre of document.querySelectorAll('.prose pre')) {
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
const zooms = document.querySelectorAll('a.zoom')

if (zooms.length) {
  const view    = document.createElement('dialog')
  const picture = document.createElement('img')
  const words   = document.createElement('p')

  view.className  = 'zoom_view'
  words.className = 'zoom_words'
  view.append(picture, words)
  document.body.append(view)

  view.addEventListener('click', () => view.close())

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
**
**              A list of links has a choice of folder in its bar, in the
**              place of its count. Picking one leaves the rows of that
**              folder in the list, and J and K walk those. The choice is
**              kept while you go from link to link in that list. It is
**              let go when you come from anywhere else (another section,
**              the menu's way back to this one), and when you open a link
**              from another folder, which a find or the text of a page can
**              lead to. The address says the folder,
**              as /favorites/music/#soundtracks, so a folder can be
**              passed on: that address opens the list with it picked.
**
**              The choice is a select, and opens the browser's own menu.
**              Where the browser can place a box by the choice, and the
**              screen is not one you touch, the folders are in a menu of
**              our own instead: the rows of the main menu in a small box.
** ---------------------
<section class="pane pane--list">
  <h2 class="pane_title">Writing</h2>
  <span class="pane_count">240 entries</span>
  <label class="pane_pick" hidden>
    <span class="pane_picked"><span>All</span> <span class="pane_count">240</span></span>
    <select data-list-pick>
      <option value="" data-count="240">All 240</option>
      <option value="tools" data-count="12">Tools 12</option>
    </select>
  </label>
  <ol class="list">
    <li><a class="list_row" data-folder="tools" aria-current="page">…</a></li>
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

  // Brings every row into the list. A list that is not cut short has them.
  let whole = () => Promise.resolve()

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

    whole = () => load().catch(() => {}) // without them, a folder is picked from the rows there are

    if (list.querySelector('[aria-current]')) settle()
    else load().then(settle, settle)
  } else {
    settle()
  }

  const pick = document.querySelector('[data-list-pick]')

  if (pick) {
    const kept          = `folder of ${place}`
    const choice        = pick.closest('label')
    const [name, count] = pick.previousElementSibling.children
    const going         = pick.dataset.listPick === 'go' // its options are pages, not folders

    // An option says the name of a folder and how many it holds: here the two apart
    const said = option => [option.text.slice(0, -option.dataset.count.length).trim(), option.dataset.count]

    let rows   // every row of the list, from the first time one folder is shown
    let opener // the button and the rows of a menu of our own, when there is one
    let ours = []

    // What is picked, said in the bar and marked in our own menu
    const mark = () => {
      ;[name.textContent, count.textContent] = said(pick.selectedOptions[0])
      opener?.setAttribute('aria-label', `${pick.getAttribute('aria-label')}: ${name.textContent}`)

      for (const row of ours) {
        if (row.value === pick.value) row.setAttribute('aria-current', 'true')
        else row.removeAttribute('aria-current')
      }
    }

    choice.hidden = false
    choice.previousElementSibling.hidden = true // the count: the choice says it too

    // A choice of pages: the kinds of the favorites, the categories of the writing. Picking one goes there.
    if (going) {
      pick.addEventListener('change', () => location.assign(pick.value))
    } else {
      const show = () => {
        const inIt = row => !pick.value || row.querySelector('a').dataset.folder === pick.value

        rows ??= [...list.children]
        list.replaceChildren(...rows.filter(inIt))
        mark()
      }

      const folder = value => [...pick.options].some(option => option.value === value)
      const asked  = decodeURIComponent(location.hash.slice(1))

      // The folder is kept for the next page, and said in the address. An
      // address that leads to a place in the text is left as it is.
      const keep = () => {
        try { sessionStorage.setItem(kept, pick.value) } catch {}

        const said = decodeURIComponent(location.hash.slice(1))
        if (said && !folder(said)) return

        history.replaceState(history.state, '', pick.value ? `#${pick.value}` : location.pathname)
      }

      // The folder that was kept counts only when you come from this same list:
      // from its page or one of its links (/favorites/music/ and what is under it).
      // A folder in the address comes before either.
      const home   = new URL(list.querySelector('a[href]').href).pathname.replace(/[^/]+\/?$/, '')
      const within = document.referrer.startsWith(`${location.origin}${home}`)

      let before = ''
      try {
        if (within) before = sessionStorage.getItem(kept) ?? ''
        else sessionStorage.removeItem(kept) // gone, so the next link in this list starts from All too
      } catch {}
      if (asked && folder(asked)) before = asked

      if (before && folder(before)) {
        whole().then(() => {
          const open = list.querySelector('[aria-current="page"]')

          // A link from another folder is open: the choice is let go
          if (open && open.dataset.folder !== before) return keep()

          pick.value = before
          keep()
          show()
          settle()
        })
      }

      pick.addEventListener('change', () => {
        keep()
        whole().then(() => { show(); list.scrollTop = 0 })
      })

      // A folder typed or pasted in the address of this same page
      addEventListener('hashchange', () => {
        const said = decodeURIComponent(location.hash.slice(1))
        if (!said || !folder(said)) return

        pick.value = said
        pick.dispatchEvent(new Event('change'))
      })
    }

    const placed = 'popover' in HTMLElement.prototype && CSS.supports('position-anchor', '--pick')

    if (placed && matchMedia('(hover: hover)').matches) {
      const menu = document.createElement('div')

      ours = [...pick.options].map(option => {
        const row    = document.createElement('button')
        const amount = document.createElement('span')

        row.type      = 'button'
        row.className = 'menu_item'
        row.value     = option.value
        amount.className = 'menu_value'
        ;[row.textContent, amount.textContent] = said(option)
        row.append(amount)

        return row
      })

      menu.popover   = 'auto'
      menu.className = 'pane_picks'
      menu.append(...ours)

      // The button lies over the words as the select did, and the select only holds the choice
      opener = document.createElement('button')
      opener.type = 'button'
      opener.popoverTargetElement = menu
      pick.hidden = true
      pick.after(opener)
      choice.after(menu)

      menu.addEventListener('toggle', event => {
        if (event.newState === 'open') (menu.querySelector('[aria-current]') ?? ours[0]).focus()
      })

      menu.addEventListener('keydown', event => {
        const step = { ArrowDown: 'nextElementSibling', ArrowUp: 'previousElementSibling' }[event.key]

        if (step) {
          event.preventDefault()
          document.activeElement[step]?.focus()
        }
      })

      menu.addEventListener('click', event => {
        const row = event.target.closest('button')
        if (!row) return

        pick.value = row.value
        pick.dispatchEvent(new Event('change'))
        menu.hidePopover()
      })

      mark()
    }
  }
}
