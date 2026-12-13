/*
** ---------------------
** Title: site.mjs
** Description: Where the site is on this machine, and what it is called.
**              Its name and address are yours: they are in
**              content/site.json, and never in the code.
** ---------------------
*/
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export const ROOT = join(import.meta.dirname, '..')

// Your own writing goes in content/. Until that folder exists, the example is built.
export const CONTENT = existsSync(join(ROOT, 'content')) ? join(ROOT, 'content') : join(ROOT, 'example')

const settings = folder => {
  const file = join(folder, 'site.json')
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}
}

// The site's name and address, and your places elsewhere. What your own
// site.json leaves out is taken from the example's, but for your places: those are yours alone.
const own = settings(CONTENT)

export const SITE = { ...settings(join(ROOT, 'example')), ...own, elsewhere: own.elsewhere ?? '' }

// The address without https://
export const DOMAIN = new URL(SITE.url).hostname

// A name that starts with a dot, or lies in a folder that does (.git, .DS_Store): never part of the site
export const dotted = name => name.split('/').some(part => part.startsWith('.'))
