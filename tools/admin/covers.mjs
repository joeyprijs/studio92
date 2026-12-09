/*
** ---------------------
** Title: covers.mjs
** Description: The picture of a link: the cover of a record or the still
**              of a video. It is fetched once, from where the link leads,
**              and kept as a file next to the content. So the site shows
**              a file of its own: the build asks nobody, and a reader's
**              browser is not sent to YouTube or Spotify for a picture.
**              The admin does this for the music and for the bookmarks,
**              where the picture is the one a page offers for sharing.
**              Where there is a choice a small picture is asked for: a
**              page shows it small, and as light.
** ---------------------
*/
import { existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { COVER_KINDS } from '../content.mjs'
import { CONTENT } from '../site.mjs'

// The sections whose links get a picture
export const COVERED = ['music', 'bookmarks']

const PATIENCE = 8000            // how long an address may take to answer, in ms
const LARGEST  = 8 * 1024 * 1024 // a picture larger than this is left where it is

const KINDS = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }

const fileOf = (section, slug, kind) => join(CONTENT, section, `${slug}.${kind}`)

/*
** Where a picture is
** ---------------------
*/
// The stills YouTube keeps for a video: a small wide one, which every video
// has, and one that is taller. An address that is not a video's gives none.
export function youtubeStills(address) {
  const url  = new URL(address)
  const host = url.hostname.replace(/^(www|m|music)\./, '')
  const path = url.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]{6,})/)

  const id = host === 'youtu.be' ? url.pathname.slice(1).split('/')[0]
    : host === 'youtube.com' ? url.searchParams.get('v') || path?.[1]
    : ''

  const sizes = id ? ['mqdefault', 'hqdefault'] : []

  return sizes.map(size => `https://i.ytimg.com/vi/${id}/${size}.jpg`)
}

const answer = address => fetch(address, { signal: AbortSignal.timeout(PATIENCE) })

// A picture at an address, as its bytes and its kind. Nothing when there is
// none there, or it is of a kind or a size that is not kept.
async function picture(address) {
  const response = await answer(address)
  const kind     = KINDS[response.headers.get('content-type')?.split(';')[0]]

  if (!response.ok || !kind) return

  const bytes = Buffer.from(await response.arrayBuffer())

  return bytes.length <= LARGEST ? { bytes, kind } : undefined
}

// Spotify says where the cover of an album, a song or a playlist is
async function spotifyCovers(address) {
  const response = await answer(`https://open.spotify.com/oembed?url=${encodeURIComponent(address)}`)
  const cover    = response.ok ? (await response.json()).thumbnail_url : ''

  return cover ? [cover] : []
}

// Any other page: the picture it offers to whoever passes its link on
async function sharedPicture(address) {
  const response = await answer(address)
  const html     = response.ok ? await response.text() : ''
  const named    = /<meta[^>]+(?:property=["']og:image["']|name=["']twitter:image["'])[^>]*>/i
  const found    = (html.match(named)?.[0] || '').match(/content=["']([^"']+)["']/i)?.[1]

  return found ? [new URL(found.replace(/&amp;/g, '&'), address).href] : []
}

/*
** Keeping it
** ---------------------
*/
// Fetches the picture of a link and keeps it. Says what went wrong as text,
// and never throws: a link is saved whether or not it gets a picture.
export async function fetchCover(section, slug, address) {
  try {
    const host   = new URL(address).hostname
    const places = youtubeStills(address).length ? youtubeStills(address)
      : host === 'open.spotify.com' ? await spotifyCovers(address)
      : await sharedPicture(address)

    for (const place of places) {
      const found = await picture(place).catch(() => undefined)
      if (!found) continue

      removeCover(section, slug)
      mkdirSync(join(CONTENT, section), { recursive: true })
      writeFileSync(fileOf(section, slug, found.kind), found.bytes)

      return {}
    }

    return { problem: 'No picture was found for this link.' }
  } catch {
    return { problem: 'The picture of this link could not be fetched.' }
  }
}

export function removeCover(section, slug) {
  for (const kind of COVER_KINDS) rmSync(fileOf(section, slug, kind), { force: true })
}

// A link that gets another title gets another address: its picture goes along
export function moveCover(section, from, to) {
  for (const kind of COVER_KINDS) {
    if (from !== to && existsSync(fileOf(section, from, kind))) {
      removeCover(section, to)
      renameSync(fileOf(section, from, kind), fileOf(section, to, kind))
    }
  }
}
