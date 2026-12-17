/*
** ---------------------
** Title: single.mjs
** Description: The two pages that are one file each: the home page, and
**              how the site is made.
** ---------------------
*/
import { read, write } from '../content.mjs'
import {
  FORM, docLede, docTitle, editor, hidden, oneLine, prop, propInput, props, savedAt, toast, tools, trimmed,
} from './form.mjs'
import { layout, page, redirect } from './layout.mjs'

const SINGLE = {
  about: {
    file:  'about.md',
    title: 'About',
    note:  '',
    view:  '/',
  },
  colophon: {
    file:  'colophon.md',
    title: 'Colophon',
    note:  'Leave it empty and the site has no colophon.',
    view:  '/colophon/',
  },
}

export function singlePage(name, url) {
  const { file, title, note, view } = SINGLE[name]
  const { head, body } = read(file)

  return page(200, layout({
    title,
    here: name,
    crumbs: [name],
    tools: tools({ view, saved: savedAt(file) }),
    main: `${url.searchParams.has('saved') ? toast('Saved. It is on the site once you publish.') : ''}
<form method="post" action="/admin/${name}/save" id="${FORM}">
  ${hidden({})}
  ${docTitle('title', head.title, 'Title')}
  ${docLede('lede', head.lede, 'Add a lede. Links work here: [words](address)')}

  ${props([
    prop('Description', 'description', propInput('description', head.description, 'placeholder="Empty"'),
      'Shown by search engines, not on the page'),
  ])}
  ${editor('Text', 'body', body, { folder: 'home', rows: 14 })}
  ${note && `<p class="field_hint">${note}</p>`}
</form>`,
  }))
}

// A line that was emptied leaves the file's header
export function singleSave(name, form) {
  const { file } = SINGLE[name]
  const { head } = read(file)

  for (const line of ['title', 'description', 'lede']) {
    if (trimmed(form, line)) head[line] = oneLine(form, line)
    else delete head[line]
  }

  write([file], head, form.get('body') || '')
  return redirect(`/admin/${name}/?saved`)
}
