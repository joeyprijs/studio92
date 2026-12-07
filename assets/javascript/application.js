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
** Description: The filter you picked is kept while you move between
**              entries, unless it would hide the entry you are reading.
**              A current row further down a long list is scrolled into view.
** ---------------------
<input type="radio" name="kind" value="quote">
<li data-kind="quote"><a aria-current="page">…</a></li>
** ---------------------
*/
const kinds   = document.querySelectorAll('[name="kind"]')
const current = document.querySelector('.list [aria-current]')

if (kinds.length) {
  try {
    const kept    = sessionStorage.getItem('kind')
    const reading = current?.closest('[data-kind]')?.dataset.kind

    kinds.forEach(kind => {
      if (kind.value === kept && (!reading || kept === reading)) kind.checked = true
      kind.addEventListener('change', () => sessionStorage.setItem('kind', kind.value))
    })
  } catch {}
}

current?.scrollIntoView({ block: 'nearest' })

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
