/*
** ---------------------
** Title: text.mjs
** Description: Small helpers for words and dates: text made safe for a
**              page, a title made fit for an address, a date made
**              readable. Nothing here reads a file.
** ---------------------
*/

/*
** Words
** ---------------------
*/
// Text that is safe to put in a page: the signs HTML reads as its own, written out
export const escape = text => String(text)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')

// The words of a title as they go in an address: "A Title!" becomes a-title
export const slugify = text => text
  .toLowerCase()
  .normalize('NFKD')
  .replace(/[^\w\s-]/g, '')
  .replace(/[\s_-]+/g, '-')
  .replace(/^-|-$/g, '')

// The words of a piece of HTML: no tags, and the signs as they are typed
export const plain = html => html
  .replace(/<[^>]+>/g, '')
  .replace(/&#39;/g, "'")
  .replace(/&quot;/g, '"')
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ')
  .trim()

// The address shown for a link: its host, plus the first folder if it has one
export const hostOf = url => {
  const { hostname, pathname } = new URL(url)
  const folder = pathname.split('/').filter(Boolean)[0]

  return hostname.replace(/^www\./, '') + (folder ? `/${folder}` : '')
}

// How many there are, in words: "1 entry", "2 entries"
export const count = (number, one, many) => `${number} ${number === 1 ? one : many}`

/*
** Dates
** Description: A date is written as 2026-12-04: in the name of an entry's
**              file, and everywhere in the code. A page shows it in words.
** ---------------------
*/
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

// Today as 2026-12-04, by the clock of this machine
export const today = () => {
  const now = new Date()
  const two = number => String(number).padStart(2, '0')

  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`
}

export const month   = iso => MONTHS[Number(iso.slice(5, 7)) - 1]     // Dec
export const day     = iso => `${Number(iso.slice(8))} ${month(iso)}` // 4 Dec
export const fullDay = iso => `${day(iso)} ${iso.slice(0, 4)}`        // 4 Dec 2026
