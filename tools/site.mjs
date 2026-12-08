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

// The site's name and address, and a line on each section for search engines.
// What your own site.json leaves out is taken from the example's: a line for
// a section that came later, for one.
const [given, own] = [settings(join(ROOT, 'example')), settings(CONTENT)]

export const SITE = { ...given, ...own, descriptions: { ...given.descriptions, ...own.descriptions } }

// The address without https://
export const DOMAIN = new URL(SITE.url).hostname

// A name that starts with a dot, or lies in a folder that does (.git, .DS_Store): never part of the site
export const dotted = name => name.split('/').some(part => part.startsWith('.'))
