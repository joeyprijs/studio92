/*
** ---------------------
** Title: build.mjs
** Description: Turns content/ and assets/ into the finished site in dist/.
**              dist/ is thrown away and written again on every build.
**              The preview builds into its own folder, with drafts, so it
**              can never get in the way of what is published.
** ---------------------
*/
import { createHash } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, sep } from 'node:path'
import { redirects } from './addresses.mjs'
import { lastChange, readAbout, readColophon, readElsewhere, readSite } from './content.mjs'
import { feed, robots, searchIndex, sitemap } from './feeds.mjs'
import { pages } from './pages.mjs'
import { CONTENT, ROOT, dotted } from './site.mjs'

export const DIST    = join(ROOT, 'dist')
export const PREVIEW = join(ROOT, '.s92', 'preview')

const ASSETS = join(ROOT, 'assets')
const SHEETS = [join(ASSETS, 'stylesheets'), join(ASSETS, 'grillplate')]

// A few letters that are different for different contents
const mark = contents => createHash('sha1').update(contents).digest('hex').slice(0, 8)

// A file under /assets/ gets a stamp of its contents in its address. The host
// lets a browser keep such a file for a year (root/assets/.htaccess), and a
// changed file has a new address, so nobody is left with an old one.
function stamp(path) {
  const file = join(ROOT, path)
  return existsSync(file) ? `${path}?v=${mark(readFileSync(file))}` : path
}

// One stylesheet from many, so a page waits for one file and not for a chain
// of them. An @import becomes the file it names, in the layer the import gave
// it. An address in a file is written from that file's own folder: it is made
// whole, and stamped.
function stylesheet(file) {
  const whole = path => `/${relative(ROOT, join(dirname(file), path))}`

  return readFileSync(file, 'utf8')
    .replace(/url\("(?![a-z]+:|\/)(.+?)"\)/g, (_, path) => `url("${stamp(whole(path))}")`)
    .replace(/^@import "(.+?)"(?: layer\((.+?)\))?;$/gm, (_, path, layer) => {
      const css = stylesheet(join(dirname(file), path)).trim()
      return layer ? `@layer ${layer} {\n${css}\n}` : css
    })
}

export function build({ preview = false } = {}) {
  const out      = preview ? PREVIEW : DIST
  const drafts   = preview
  const warnings = []
  const warn     = message => warnings.push(message)

  const content  = {
    about:     readAbout(),
    elsewhere: readElsewhere({ warn }),
    colophon:  readColophon(),
    site:      readSite({ drafts, warn }),
    changed:   lastChange({ drafts }),
  }
  const site     = pages(content)
  const entries  = content.site.entries.filter(entry => !entry.draft)

  rmSync(out, { recursive: true, force: true })

  // Scripts, fonts and images, as they are. The stylesheets go in as one file.
  cpSync(ASSETS, join(out, 'assets'), {
    recursive: true,
    filter: source => !source.endsWith('.DS_Store') && !SHEETS.includes(source),
  })

  const sheet = join('assets', 'stylesheets', 'application.css')
  const css   = stylesheet(join(ROOT, sheet))

  mkdirSync(dirname(join(out, sheet)), { recursive: true })
  writeFileSync(join(out, sheet), css)

  // In a page every address under /assets/ gets its stamp. The stylesheet's is of the one file.
  const stamps  = { [`/${sheet}`]: `/${sheet}?v=${mark(css)}` }
  const stamped = html => html.replace(/(href|src)="(\/assets\/[^"?]+)"/g, (_, name, path) => (
    `${name}="${stamps[path] ??= stamp(path)}"`
  ))

  // Every page that has a folder of its own, which leaves out the 404 page, and
  // that is not an entry shown again beside another list (a copy: pages.mjs).
  // A robots.txt of your own in root/ takes the place of this one.
  const folders = site.filter(([path, , copy]) => path.endsWith('/') && !copy).map(([path]) => path)

  writeFileSync(join(out, 'sitemap.xml'), sitemap(folders))
  writeFileSync(join(out, 'robots.txt'), robots)

  // Files for the top of the site, as they are: .htaccess, robots.txt and the like
  if (existsSync(join(ROOT, 'root'))) {
    cpSync(join(ROOT, 'root'), out, { recursive: true, filter: source => !source.endsWith('.DS_Store') })
  }

  // An entry that moved: its old addresses lead to where it is now (addresses.mjs)
  const moved = redirects(entries, site.map(([path]) => path))

  if (moved.length) {
    const rules = join(out, '.htaccess')
    const above = existsSync(rules) ? `${readFileSync(rules, 'utf8').trimEnd()}\n\n` : 'RewriteEngine On\n'

    const said  = '# Entries that moved: their old addresses lead to the new'

    writeFileSync(rules, `${above}${said}\n${moved.join('\n')}\n`)
  }

  // A picture or another file kept next to the text goes along, in its own
  // place, when a page points at it. So a draft's pictures stay behind with
  // the draft, and so does a file that no text names. The texts themselves
  // and anything that starts with a dot (.git, .DS_Store) never go.
  const addresses = html => [...html.matchAll(/(?:src|href)="\/([^"#?]+)"/g)].map(match => match[1])
  const named     = new Set(site.flatMap(([, html]) => addresses(html)))

  for (const address of named) {
    let name
    try { name = decodeURI(address) } catch { continue } // not an address a file could have

    const file = join(CONTENT, name)

    if (!file.startsWith(CONTENT + sep) || name.endsWith('.md') || dotted(name)) continue

    if (existsSync(file) && statSync(file).isFile()) {
      mkdirSync(dirname(join(out, name)), { recursive: true })
      cpSync(file, join(out, name))
    }
  }

  for (const [path, html] of site) {
    const file = join(out, path.endsWith('/') ? `${path}index.html` : path)

    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, stamped(html))
  }

  writeFileSync(join(out, 'search.json'), searchIndex(content))

  // Drafts never go in the feed, also not in a preview
  writeFileSync(join(out, 'feed.xml'), feed(entries))

  // entries: what a publish of this build sends, to be remembered where it is (addresses.mjs)
  return { pages: site.length, warnings, entries }
}
