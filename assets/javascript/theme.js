/*
** ---------------------
** Title: theme.js
** Description: What has to be settled before a page is first drawn.
**              Loaded in the head, on its own, so nothing flashes.
** ---------------------
*/

/*
** Theme
** Description: Applies a saved theme
** ---------------------
*/
try {
  const theme = localStorage.getItem('theme')
  if (theme) document.documentElement.dataset.theme = theme
} catch {}

/*
** Page changes
** Description: Says which way a change of page goes: deeper, from a list
**              into one of its entries, or back out to the list. On a
**              small screen application.css slides the pages that way.
**              A browser that cannot tell cross-fades, as everywhere else.
** ---------------------
*/
addEventListener('pagereveal', event => {
  const from = window.navigation?.activation?.from?.url
  if (!event.viewTransition || !from) return

  const before = new URL(from).pathname
  const now    = location.pathname

  if (before !== '/' && now !== before && now.startsWith(before)) event.viewTransition.types.add('deeper')
  if (now !== '/' && now !== before && before.startsWith(now)) event.viewTransition.types.add('back')
})
