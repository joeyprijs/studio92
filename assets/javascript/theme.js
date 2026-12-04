/*
** ---------------------
** Title: theme.js
** Description: Applies a saved theme before the first paint.
**              Loaded in the head, on its own, so nothing flashes.
** ---------------------
*/
try {
  const theme = localStorage.getItem('theme')
  if (theme) document.documentElement.dataset.theme = theme
} catch {}
