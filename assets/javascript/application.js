/*
** ---------------------
** Title: application.js
** Description: Small extras. The site works without any of them.
** ---------------------
*/

/*
** Theme switch
** Description: Cycles auto, light, dark. Auto follows the system.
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
  const themes = ['auto', 'light', 'dark']

  const currentTheme = () => root.dataset.theme || 'auto'

  themeSwitch.addEventListener('click', () => {
    const theme = themes[(themes.indexOf(currentTheme()) + 1) % themes.length]

    if (theme === 'auto') delete root.dataset.theme
    else root.dataset.theme = theme

    try {
      if (theme === 'auto') localStorage.removeItem('theme')
      else localStorage.setItem('theme', theme)
    } catch {}

    label.textContent = theme
  })

  label.textContent = currentTheme()
  themeSwitch.hidden = false
}

/*
** Menu
** Description: On small screens the menu is a popover. If it is open when
**              the window becomes wide enough for the menu to have its own
**              pane, it is closed, so it goes back into its place.
** ---------------------
<nav class="menu" id="menu" popover>
** ---------------------
*/
const menu = document.querySelector('.menu[popover]')

matchMedia('(width >= 64em)').addEventListener('change', event => {
  if (event.matches && menu?.matches(':popover-open')) menu.hidePopover()
})

/*
** Back
** Description: On a small screen an entry has a link back to its list. If
**              that list is where you came from, the link goes back the
**              way the browser's own button does, so the list is where
**              you left it and not at its top again.
** ---------------------
<a class="pane_back" href="/notebook/">Notebook</a>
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
** Description: A single key follows the link that carries it
** ---------------------
<a href="/notebook/" data-hotkey="2">Notebook</a>
** ---------------------
*/
document.addEventListener('keydown', event => {
  if (event.metaKey || event.ctrlKey || event.altKey) return
  if (event.target.closest('input, textarea, select, [contenteditable]')) return

  document.querySelector(`[data-hotkey="${CSS.escape(event.key)}"]`)?.click()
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
  const title = Object.assign(document.createElement('span'), { className: 'pane_now', textContent: heading.textContent })

  title.setAttribute('aria-hidden', 'true') // the heading itself is still in the page
  bar.append(title)

  // Out of view above the bar, not waiting below the fold
  new IntersectionObserver(([entry]) => {
    bar.classList.toggle('pane_bar--titled', !entry.isIntersecting && entry.boundingClientRect.top < bar.getBoundingClientRect().bottom)
  }, { rootMargin: `-${bar.offsetHeight}px 0px 0px` }).observe(heading)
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
** ---------------------
<section class="pane pane--list">
  <h2 class="pane_title">Notebook</h2>
  <ol class="list">
    <li><a class="list_row" aria-current="page">…</a></li>
  </ol>
</section>
** ---------------------
*/
const list = document.querySelector('.pane--list > .list')

if (list) {
  const place = `list: ${document.querySelector('.pane_title')?.textContent}`

  try {
    list.scrollTop = sessionStorage.getItem(place)
    addEventListener('pagehide', () => sessionStorage.setItem(place, list.scrollTop))
  } catch {}

  list.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' })
}

/*
** Current anchor
** Description: Marks the link to the anchor in the address as current
** ---------------------
<a href="#typography" data-anchor>Typography</a>
** ---------------------
*/
const anchors = document.querySelectorAll('[data-anchor]')

if (anchors.length) {
  const markCurrentAnchor = () => {
    const hrefs   = [...anchors].map(anchor => anchor.getAttribute('href'))
    const current = hrefs.includes(location.hash) ? location.hash : hrefs[0]

    anchors.forEach(anchor => {
      if (anchor.getAttribute('href') === current) anchor.setAttribute('aria-current', 'true')
      else anchor.removeAttribute('aria-current')
    })
  }

  window.addEventListener('hashchange', markCurrentAnchor)
  markCurrentAnchor()
}
