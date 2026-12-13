/*
** ---------------------
** Title: form.mjs
** Description: What a form in the admin is made of: its fields, the token
**              nobody sees, and the line that says how a save went.
** ---------------------
*/
import { DOMAIN } from '../site.mjs'
import { escape } from '../text.mjs'
import { TOKEN } from './layout.mjs'

const MARKDOWN = 'Markdown: **bold**, *italic*, [a link](address), ## a heading, - a list. HTML works too.'
const COMPACT = 'Markdown: **bold**, *italic*, [a link](address)'

/*
** Fields
** ---------------------
*/
// The fields nobody sees. The token is in every form.
export const hidden = fields => Object.entries({ token: TOKEN, ...fields })
  .map(([name, value]) => `<input type="hidden" name="${name}" value="${escape(value)}">`)
  .join('\n  ')

const hint = text => (text ? `\n  <span class="field_hint">${text}</span>` : '')

export const field = (label, name, value = '', extra = '', help = '') => `<label class="field">
  <span class="field_label">${label}</span>
  <input class="field_input" name="${name}" value="${escape(value ?? '')}" ${extra}>${hint(help)}
</label>`

// The line break after the opening tag keeps a first empty line of the text
export const area = (label, name, value = '', extra = '', help = '', modifier = '') => `<label class="field">
  <span class="field_label">${label}</span>
  <textarea class="field_input field_input--text ${modifier}" name="${name}" ${extra}>
${escape(value ?? '')}</textarea>${hint(help)}
</label>`

// The stylesheet of a text with a design of its own (see render() in templates.mjs)
export const stylesheet = value => area(
  'Stylesheet', 'style', value, 'rows="4" wrap="off" spellcheck="false"',
  'CSS for this page alone. With any, the page takes the whole window, and :scope is what is under its bar.',
  'field_input--code field_input--sheet',
)

// A text written in Markdown. It is a plain text box, which admin.js turns
// into House, the Markdown editor. If that script cannot load, the text box
// still works. A short text gets the compact editor: bold, italic and link.
// help: the line under it, where the usual one about Markdown is not enough.
export function editor(label, name, value = '', options = {}) {
  const { folder = 'writing', rows = 18, compact = false, extra = '', help } = options

  const tools = compact ? ' data-house-tools="bold italic link"' : ''
  const attrs = `id="${name}" name="${name}" rows="${rows}" data-house="${folder}"${tools} ${extra}`

  return `<div class="field">
  <label class="field_label" for="${name}">${label}</label>
  <textarea class="field_input field_input--text" ${attrs}>
${escape(value ?? '')}</textarea>${hint(help ?? (compact ? COMPACT : MARKDOWN))}
</div>`
}

export const check = (label, name, checked, extra = '') => `<label class="field field--check">
  <input type="checkbox" name="${name}"${checked ? ' checked' : ''} ${extra}>
  <span>${label}</span>
</label>`

// A choice of folder: every folder, a step in under the one it is in.
// folders: those at the top (readSite). chosen: the path of the one picked.
// top: what the choice of no folder is called, when there is one.
// leave: a folder that cannot be picked, and the ones in it: a folder cannot go into itself.
export function folderField(label, name, folders, { chosen = '', top = '', leave = '' } = {}) {
  const options = (list, depth) => list
    .filter(folder => folder.path !== leave)
    .flatMap(folder => [
      `<option value="${folder.path}"${folder.path === chosen ? ' selected' : ''}>`
        + `${'\u2003'.repeat(depth)}${escape(folder.title)}</option>`,
      ...options(folder.folders, depth + 1),
    ])

  const none = top ? [`<option value="">${top}</option>`] : []

  return `<label class="field">
    <span class="field_label">${label}</span>
    <span class="field_select"><select class="field_input" name="${name}" required>`
    + `${[...none, ...options(folders, top ? 1 : 0)].join('')}</select></span>
  </label>`
}

// What was typed in a field, without the room around it
export const trimmed = (form, name) => (form.get(name) || '').trim()

/*
** Parts of a form
** ---------------------
*/
export const notice = (text, kind = 'done') => `<p class="notice notice--${kind}" role="status">${text}</p>`

// What "Saved" means for the site: a draft stays here, anything else waits for a publish
export function saved(isDraft, view) {
  const what = isDraft
    ? 'Saved as a draft.'
    : 'Saved here. It is not on the site until you <a href="/admin/publish/">publish</a>.'

  return notice(`${what} <a href="${view}">View it in the preview</a>`)
}

// Under a form: the way to delete what the form is about, behind a box to tick
export function deleteForm(action, fields, what) {
  return `<form class="form_delete" method="post" action="${action}">
  ${hidden(fields)}
  ${check(`Yes, delete this ${what}`, 'sure', false, 'required')}
  <button class="button button--danger" type="submit">Delete</button>
</form>`
}

// The lines that decide where the file is and what it is called: the fields
// before the address (first), and the address. Under the address is the
// link it will get, in the folder that is picked, filled in as you type.
// made: what the address is made of when it is left empty.
export function details(first, values, fallback, made = 'the title') {
  const slug = escape(values.slug ?? '')

  return `<fieldset class="form_details">
  <legend class="form_group">Details</legend>
  ${first}
  <label class="field">
    <span class="field_label">Address</span>
    <input class="field_input" name="slug" value="${slug}" placeholder="made from ${made}">
    <span class="field_hint form_address" data-address="${DOMAIN}/" data-fallback="${fallback}"></span>
  </label>
</fieldset>`
}

// The end of a form, which is about the whole page: the draft box when it has
// one (draft: whether it is ticked), and its buttons. A rule sets it apart from
// the fields, as the way to delete is set apart under it.
export function actions(buttons, draft) {
  const box = draft === undefined ? '' : check('Draft: keep it out of the published site', 'draft', draft)

  return `<div class="form_end">
  ${box}
  <p class="form_actions">
    ${buttons.filter(Boolean).join('\n    ')}
  </p>
</div>`
}
