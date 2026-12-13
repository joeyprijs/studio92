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

/*
** Quotes
** Description: The quotes a keyboard types, ' and ", as they are set: ‘ ’
**              and “ ”. A quote opens at the start of a word, and closes
**              anywhere else, which makes the apostrophe in "it's" a ’.
**              Only in the text of a piece of HTML: never in a tag, and
**              never in code, a script or a style, which mean what they say.
** ---------------------
*/
const AS_TYPED = new Set(['code', 'kbd', 'pre', 'samp', 'script', 'style', 'textarea'])
const OPENS    = /[\s([{–—/‘“-]/ // what stands before a quote that opens

export function curly(html) {
  let before = '' // the last sign of text so far: whether a quote opens may hang on it
  let typed  = '' // the tag whose text is left as it is, while in it

  const set = (text, at, open, close) => {
    const sign = text.slice(0, at).replace(/&[a-z]+;$/, ' ').at(-1) ?? before

    return !sign || OPENS.test(sign) ? open : close
  }

  return html.replace(/(<[^>]*>)|([^<]+)/g, (all, tag, text) => {
    if (tag) {
      const [, closing, name = ''] = tag.match(/^<(\/?)([a-z0-9]+)/i) ?? []

      if (!typed && !closing && AS_TYPED.has(name.toLowerCase())) typed = name.toLowerCase()
      else if (closing && name.toLowerCase() === typed) typed = ''

      return tag
    }

    const done = typed ? text : text.replace(/&#39;|'|&quot;|"/g, (mark, at) => (
      mark === "'" || mark === '&#39;' ? set(text, at, '‘', '’') : set(text, at, '“', '”')
    ))

    before = done.at(-1)

    return done
  })
}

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

// A moment as 2026-12-04, by the clock of this machine
export const isoDay = moment => {
  const two = number => String(number).padStart(2, '0')

  return `${moment.getFullYear()}-${two(moment.getMonth() + 1)}-${two(moment.getDate())}`
}

export const today = () => isoDay(new Date())

// Is it a day of the calendar? 2026-02-31 is written like one, and is not.
export const isDay = iso => {
  const moment = new Date(`${iso}T00:00:00Z`)
  const real   = !Number.isNaN(moment.getTime()) && moment.toISOString().startsWith(iso)

  return /^\d{4}-\d{2}-\d{2}$/.test(iso) && real
}

export const monthIndex = iso => Number(iso.slice(5, 7)) - 1             // 11: counted from 0

// The week of its year a day is in, counted from 0: 2026-12-08 is in week 48. A year
// has 52, the last a day or two longer.
export const weekIndex = iso => {
  const days = (Date.parse(`${iso}T00:00:00Z`) - Date.parse(`${iso.slice(0, 4)}-01-01T00:00:00Z`)) / 864e5
  return Math.min(51, Math.floor(days / 7))
}

// The month a week of a year belongs to: that of its middle day, counted from 0
export const weekMonth = (year, week) => new Date(Date.UTC(year, 0, week * 7 + 4)).getUTCMonth()
export const month      = iso => MONTHS[monthIndex(iso)]                 // Dec
export const day        = iso => `${Number(iso.slice(8))} ${month(iso)}` // 4 Dec
export const fullDay    = iso => `${day(iso)} ${iso.slice(0, 4)}`        // 4 Dec 2026

// The days from one to another, said once: what they share is not repeated.
// On 4 Dec 2026, Between 4 and 8 Dec 2026, Between 28 Nov and 8 Dec 2026,
// Between 30 Dec 2026 and 2 Jan 2027.
export const span = (from, to) => {
  if (from === to) return `On ${fullDay(to)}`
  if (from.slice(0, 4) !== to.slice(0, 4)) return `Between ${fullDay(from)} and ${fullDay(to)}`

  const start = from.slice(0, 7) === to.slice(0, 7) ? Number(from.slice(8)) : day(from)

  return `Between ${start} and ${fullDay(to)}`
}
