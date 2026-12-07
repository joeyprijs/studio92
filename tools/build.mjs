/*
** ---------------------
** Title: build.mjs
** Description: Turns content/ and assets/ into the finished site in dist/.
**              dist/ is thrown away and written again on every build.
**              The preview builds into its own folder, with drafts, so it
**              can never get in the way of what is published.
** ---------------------
*/
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { CONTENT, ROOT, readAbout, readBookmarks, readNotebook, readWork } from './content.mjs'
import { feed, pages } from './templates.mjs'

export const DIST    = join(ROOT, 'dist')
export const PREVIEW = join(ROOT, '.s92', 'preview')

export function build({ preview = false } = {}) {
  const out      = preview ? PREVIEW : DIST
  const drafts   = preview
  const warnings = []
  const warn     = message => warnings.push(message)

  const entries  = readNotebook({ drafts, warn })
  const site     = pages({
    about:    readAbout({ warn }),
    entries,
    projects: readWork({ drafts, warn }),
    folders:  readBookmarks({ warn }),
  })

  rmSync(out, { recursive: true, force: true })

  // Stylesheets, scripts, fonts and images, as they are
  cpSync(join(ROOT, 'assets'), join(out, 'assets'), { recursive: true, filter: source => !source.endsWith('.DS_Store') })

  // Files for the top of the site, as they are: .htaccess, robots.txt and the like
  if (existsSync(join(ROOT, 'root'))) {
    cpSync(join(ROOT, 'root'), out, { recursive: true, filter: source => !source.endsWith('.DS_Store') })
  }

  // Pictures and other files kept next to the text keep their place.
  // Anything that starts with a dot stays behind: .git, .gitignore, .DS_Store.
  for (const name of readdirSync(CONTENT, { recursive: true })) {
    if (/\.[a-z0-9]+$/i.test(name) && !name.endsWith('.md') && !name.split('/').some(part => part.startsWith('.'))) {
      cpSync(join(CONTENT, name), join(out, name))
    }
  }

  for (const [path, html] of site) {
    const file = join(out, path.endsWith('/') ? `${path}index.html` : path)

    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, html)
  }

  // Drafts never go in the feed, also not in a preview
  writeFileSync(join(out, 'feed.xml'), feed(entries.filter(entry => !entry.draft)))

  return { pages: site.length, warnings }
}
