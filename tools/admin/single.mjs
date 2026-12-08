/*
** ---------------------
** Title: single.mjs
** Description: The two pages that are one file each: the home page, and
**              how the site is made. The home page also holds the places
**              elsewhere that the menu shows.
** ---------------------
*/
import { read, write } from '../content.mjs'
import { editor, field, hidden, saved, trimmed } from './form.mjs'
import { layout, page, redirect } from './layout.mjs'

const SINGLE = {
  about: {
    file:  'about.md',
    title: 'About',
    kind:  'The home page',
    view:  '/',
  },
  colophon: {
    file:  'colophon.md',
    title: 'Colophon',
    kind:  'How the site is made. Leave it empty and the site has no colophon',
    view:  '/colophon/',
  },
}

// Your places on other sites: what the empty field shows, and the line under it
const ELSEWHERE = {
  example: 'placeholder="GitHub https://github.com/you, Mastodon https://example.social/@you"',
  hint:    'Your places on other sites, shown in the menu. A name and an address each, with commas between',
}

export function singlePage(name, url) {
  const { file, title, kind, view } = SINGLE[name]
  const { head, body } = read(file)

  const elsewhere = name === 'about'
    ? field('Elsewhere', 'elsewhere', head.elsewhere, ELSEWHERE.example, ELSEWHERE.hint)
    : ''

  return page(200, layout({
    title,
    section: name,
    crumbs: [name],
    main: `${url.searchParams.has('saved') ? saved(false, view) : ''}
<form method="post" action="/admin/${name}/save">
  ${hidden({})}
  <p class="form_kind">${kind}</p>

  ${field('Title', 'title', head.title)}
  ${field('Lede', 'lede', head.lede, '', 'The line under the title. Links work here: [words](address)')}
  ${editor('Text', 'body', body, { folder: 'home', rows: 14 })}

  <fieldset class="form_details">
    <legend class="form_kind">Details</legend>
    ${field('Description', 'description', head.description, '', 'Shown by search engines, not on the page')}
    ${elsewhere}
  </fieldset>

  <p class="form_actions">
    <button class="button button--primary" type="submit">Save</button>
    <a class="button" href="${view}">View</a>
  </p>
</form>`,
  }))
}

// A line that was emptied leaves the file's header
export function singleSave(name, form) {
  const { file } = SINGLE[name]
  const { head } = read(file)

  for (const line of ['title', 'description', 'lede', ...(name === 'about' ? ['elsewhere'] : [])]) {
    if (trimmed(form, line)) head[line] = trimmed(form, line)
    else delete head[line]
  }

  write([file], head, form.get('body') || '')
  return redirect(`/admin/${name}/?saved`)
}
