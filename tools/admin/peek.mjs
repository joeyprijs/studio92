/*
** ---------------------
** Title: peek.mjs
** Description: What a link says about itself: its title, and a line about
**              it. A new entry whose title is still empty is filled in
**              with them as its link is typed or pasted (admin.js), so a
**              favourite is one paste. YouTube and Spotify say it through
**              oEmbed; any other page in the tags it has for sharing, or
**              its title.
** ---------------------
*/
import { page } from './layout.mjs'

const PATIENCE = 6000 // how long an address may take to answer, in ms

const answer = address => fetch(address, { signal: AbortSignal.timeout(PATIENCE) })

// The few named and numbered characters a title or a description has
const ENTITIES = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' }

const plain = text => text
  .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
  .replace(/&#(\d+);/g, (_, number) => String.fromCodePoint(Number(number)))
  .replace(/&(\w+);/g, (whole, name) => ENTITIES[name] ?? whole)
  .replace(/\s+/g, ' ')
  .trim()

// The content of the first of these tags a page has
function tag(html, names) {
  for (const name of names) {
    const found = new RegExp(`<meta[^>]+(?:property|name)=["']${name}["'][^>]*>`, 'i').exec(html)
    const value = found?.[0].match(/content=["']([^"']*)["']/i)?.[1]
    if (value) return plain(value)
  }

  return ''
}

// YouTube and Spotify give a title, and YouTube who made it
async function embedded(address) {
  const host = new URL(address).hostname.replace(/^(www|m|music)\./, '')
  const ask  = ['youtube.com', 'youtu.be'].includes(host) ? 'https://www.youtube.com/oembed?format=json&url='
    : host === 'open.spotify.com' ? 'https://open.spotify.com/oembed?url='
    : ''

  if (!ask) return null

  const response = await answer(`${ask}${encodeURIComponent(address)}`)
  if (!response.ok) return null

  const { title = '', author_name: author = '' } = await response.json()
  return { title: author ? `${author} – ${title}` : title, lede: '' }
}

async function described(address) {
  const response = await answer(address)
  const html     = response.ok ? (await response.text()).slice(0, 300_000) : ''
  const named    = plain(/<title[^>]*>([^<]*)/i.exec(html)?.[1] || '')
  const title    = tag(html, ['og:title', 'twitter:title']) || named

  return { title, lede: tag(html, ['og:description', 'description', 'twitter:description']) }
}

// What the admin asks for: { title, lede }, both empty when the link says nothing
export async function peek(form) {
  const address = (form.get('url') || '').trim()
  let found     = { title: '', lede: '' }

  try {
    if (/^https?:\/\//.test(address)) found = (await embedded(address)) ?? (await described(address))
  } catch {}

  return page(200, JSON.stringify(found), 'application/json; charset=utf-8')
}
