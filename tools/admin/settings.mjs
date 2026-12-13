/*
** ---------------------
** Title: settings.mjs
** Description: What is set for the whole site, in the admin: its name, its
**              address and your places elsewhere, kept in
**              content/site.json, and the order of the folders at the top
**              of the menu, kept in their folder.md (folders.mjs). A
**              change to site.json starts the preview again (dev.mjs), so
**              a save waits for it before it shows the page again.
** ---------------------
*/
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseElsewhere, readSite } from '../content.mjs'
import { CONTENT, SITE } from '../site.mjs'
import { escape } from '../text.mjs'
import { moveButtons } from './folders.mjs'
import { actions, field, hidden, notice, trimmed } from './form.mjs'
import { layout, page } from './layout.mjs'

const FILE = join(CONTENT, 'site.json')

const HINTS = {
  name:      'In the menu, in the title of every page, and in the feed',
  url:       'Where the site is published, as https://example.com. The feed and the sitemap '
    + 'give every page by it: another one makes a feed reader see every entry as new.',
  elsewhere: 'Your places on other sites, shown in the menu. A name and an address each, with commas between',
  folders:   'The folders at the top, in the order of the menu. The number keys follow it.',
}

const PLACES = 'placeholder="GitHub https://github.com/you, Mastodon https://example.social/@you"'

// Your site.json as it is: what the example gives is not yours to save
const own = () => (existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {})

export function settingsPage(url, { values = SITE, said = '', status = 200 } = {}) {
  const { folders } = readSite({ drafts: true })
  const back        = '/admin/settings/'
  const rows        = folders.map(folder => `<li class="order_row">
  <span>${escape(folder.title)}</span>
  ${moveButtons(folder, folders, back)}
</li>`)

  const saved = url.searchParams.has('saved') ? notice('Saved.') : ''

  return page(status, layout({
    title: 'Settings',
    here: 'settings',
    crumbs: ['settings'],
    main: `${said || saved}
<form method="post" action="/admin/settings/save">
  ${hidden({})}
  <p class="form_kind">Settings</p>

  ${field('Name', 'name', values.name, 'required', HINTS.name)}
  ${field('Address', 'url', values.url, 'type="url" required placeholder="https://"', HINTS.url)}
  ${field('Elsewhere', 'elsewhere', values.elsewhere, PLACES, HINTS.elsewhere)}

  ${actions(['<button class="button button--primary" type="submit">Save</button>'])}
</form>
<div class="form_place">
  <p class="form_group">Menu</p>
  <ol class="order" role="list">
${rows.join('\n')}
  </ol>
  <p class="field_hint">${HINTS.folders}</p>
</div>`,
  }))
}

// After a change to site.json the preview starts again, with the change. This
// page waits for it, then goes on to where it leads.
function restarting(to) {
  return page(200, layout({
    title: 'Saving',
    here: 'settings',
    crumbs: ['settings'],
    main: `${notice('Saved. The admin starts again with it…')}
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
  const back     = problem => settingsPage(url, { values, said: notice(problem, 'problem'), status: 400 })
  const problems = []

  let address
  try { address = new URL(trimmed(form, 'url')) } catch {}

  parseElsewhere(trimmed(form, 'elsewhere'), problem => problems.push(problem))

  if (!trimmed(form, 'name')) return back('Not saved: the site needs a name.')
  if (!/^https?:$/.test(address?.protocol)) return back('Not saved: the address should start with https://')
  if (problems.length) return back('Not saved: under Elsewhere, each place is a name and then an address.')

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
