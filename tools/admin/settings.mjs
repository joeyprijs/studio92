/*
** ---------------------
** Title: settings.mjs
** Description: What is set for the whole site, in the admin: its name, its
**              address and your places elsewhere, kept in
**              content/site.json. The order of the folders is set by
**              dragging them in the menu (folders.mjs). A change to
**              site.json starts the preview again (dev.mjs), so a save
**              waits for it before it shows the page again.
** ---------------------
*/
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseElsewhere } from '../content.mjs'
import { CONTENT, SITE } from '../site.mjs'
import {
  FORM, docHeading, hidden, notice, prop, propInput, props, toast, tools, trimmed,
} from './form.mjs'
import { layout, page } from './layout.mjs'

const FILE = join(CONTENT, 'site.json')

const HINTS = {
  name:      'In the menu, in the title of every page, and in the feed',
  url:       'Where the site is published, as https://example.com. The feed and the sitemap '
    + 'give every page by it: another one makes a feed reader see every entry as new.',
  elsewhere: 'Your places on other sites, shown in the menu. A name and an address each, with commas between',
  order:     'The folders are in the order of the menu. Drag one there, or press Alt and an arrow on it, '
    + 'to move it.',
}

const ADDRESS = 'placeholder="https://"'
const PLACES  = 'placeholder="GitHub https://github.com/you, Mastodon https://example.social/@you"'

// Your site.json as it is: what the example gives is not yours to save
const own = () => (existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {})

export function settingsPage(url, { values = SITE, said = '', status = 200 } = {}) {
  const saved = url.searchParams.has('saved') ? toast('Saved.') : ''

  return page(status, layout({
    title: 'Settings',
    here: 'settings',
    crumbs: ['settings'],
    tools: tools(),
    main: `${said || saved}
<form method="post" action="/admin/settings/save" id="${FORM}">
  ${hidden({})}
  ${docHeading('Settings')}

  ${props([
    prop('Name', 'name', propInput('name', values.name, 'required'), HINTS.name),
    prop('Address', 'url', propInput('url', values.url, `type="url" required ${ADDRESS}`), HINTS.url),
    prop('Elsewhere', 'elsewhere', propInput('elsewhere', values.elsewhere, PLACES), HINTS.elsewhere),
  ])}
  <p class="field_hint">${HINTS.order}</p>
</form>`,
  }))
}

// After a change to site.json the preview starts again, with the change. This
// page waits for it, then goes on to where it leads.
function restarting(to) {
  return page(200, layout({
    title: 'Saving',
    here: 'settings',
    crumbs: ['settings'],
    main: `${toast('Saved. The admin starts again with it…')}
<script type="module">
  const next = async () => {
    try {
      if ((await fetch('${to}', { cache: 'no-store' })).ok) return location.replace('${to}')
    } catch {}
    setTimeout(next, 400)
  }

  setTimeout(next, 1000)
</script>`,
  }))
}

export function settingsSave(url, form) {
  const values   = Object.fromEntries(form)
  const back     = (problem, field) => settingsPage(url, {
    values, said: notice(problem, 'problem', field), status: 400,
  })
  const problems = []

  let address
  try { address = new URL(trimmed(form, 'url')) } catch {}

  parseElsewhere(trimmed(form, 'elsewhere'), problem => problems.push(problem))

  if (!trimmed(form, 'name')) return back('Not saved: the site needs a name.', 'name')
  if (!/^https?:$/.test(address?.protocol)) {
    return back('Not saved: the address should start with https://', 'url')
  }
  if (problems.length) return back('Not saved: each place is a name and then an address.', 'elsewhere')

  const settings = {
    ...own(),
    name: trimmed(form, 'name'),
    url:  `${address.origin}${address.pathname.replace(/\/$/, '')}`,
  }

  if (trimmed(form, 'elsewhere')) settings.elsewhere = trimmed(form, 'elsewhere')
  else delete settings.elsewhere

  writeFileSync(FILE, `${JSON.stringify(settings, null, 2)}\n`)

  return restarting('/admin/settings/?saved')
}
