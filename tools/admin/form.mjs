/*
** ---------------------
** Title: form.mjs
** Description: What a form in the admin is made of. A form is laid out as
**              the page it makes: its title and lede in their own sizes,
**              a short list of properties under them, and the text. Its
**              buttons are in the bar at the top (tools), with the token
**              nobody sees in every form, and the line that says how a
**              save went.
** ---------------------
*/
import { DOMAIN } from '../site.mjs'
import { escape } from '../text.mjs'
import { TOKEN } from './layout.mjs'

// Every form of a page has this id, so the Save button in the bar can send it
export const FORM = 'form'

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

// The title of what the form makes, in the size of a title. It is a text box
// that grows with what is typed, so a long title wraps as it will on the page.
// The line break after the opening tag keeps a first empty line, as in area().
export const docTitle = (name, value, placeholder, extra = '') => `<textarea class="doc_title" `
  + `name="${name}" rows="1" placeholder="${placeholder}" aria-label="${placeholder}" ${extra}>
${escape(value ?? '')}</textarea>`

// The line under the title, in the size and grey of a lede
export const docLede = (name, value, placeholder) => `<textarea class="doc_lede" name="${name}" `
  + `rows="1" placeholder="${placeholder}" aria-label="${placeholder}">
${escape(value ?? '')}</textarea>`

// A page of its own that is not a text, such as Settings: its name as a title
export const docHeading = text => `<h1 class="doc_heading">${text}</h1>`

/*
** Properties
** Description: Everything about a page that is not its words, as rows:
**              a name, and a value that reads as text until it is
**              pointed at or picked. A hint goes under the row, and is
**              what a screen reader says after the name.
** ---------------------
*/
export const props = rows => `<div class="props">
  ${rows.filter(Boolean).join('\n  ')}
</div>`

// Each value has an id from its name, and is described by the hint of its row
const named = name => `id="prop-${name}" aria-describedby="prop-${name}-hint"`

export const prop = (label, name, control, help = '') => `<div class="prop">
  <label class="prop_name" for="prop-${name}">${label}</label>
  ${control}${help ? `\n  <span class="prop_hint" id="prop-${name}-hint">${help}</span>` : ''}
</div>`

export const propInput = (name, value = '', extra = '') => (
  `<input class="prop_input" name="${name}" ${named(name)} value="${escape(value ?? '')}" ${extra}>`
)

// On or off, as a switch
export const propSwitch = (name, on) => `<input class="prop_switch" type="checkbox" role="switch" `
  + `name="${name}" ${named(name)}${on ? ' checked' : ''}>`

// A choice of folder: every folder, named with the folders it is in, as
// Writing / The site, so it reads the same in the list and once picked.
// folders: those at the top (readSite). chosen: the path of the one picked.
// top: what the choice of no folder is called, when there is one.
// leave: a folder that cannot be picked, and the ones in it: a folder cannot go into itself.
export function folderSelect(name, folders, { chosen = '', top = '', leave = '' } = {}) {
  const options = (list, above) => list
    .filter(folder => folder.path !== leave)
    .flatMap(folder => [
      `<option value="${folder.path}"${folder.path === chosen ? ' selected' : ''}>`
        + `${escape([...above, folder.title].join(' / '))}</option>`,
      ...options(folder.folders, [...above, folder.title]),
    ])

  const none = top ? [`<option value="">${top}</option>`] : []

  return `<select class="prop_input" name="${name}" ${named(name)} required>`
    + `${[...none, ...options(folders, [])].join('')}</select>`
}

// The address: the last part of the link, which can be left to be made.
// Under it is the link it will get, in the folder that is picked, filled in
// as you type (admin.js). fallback: the word when nothing makes one.
// made: what the address is made of when it is left empty.
export function addressProp(values, fallback, made = 'the title') {
  const input = propInput('slug', values.slug, `placeholder="Made from ${made}"`)
  const link  = `<span class="prop_hint form_address" id="prop-slug-hint" data-address="${DOMAIN}/" `
    + `data-fallback="${fallback}"></span>`

  return `<div class="prop">
  <label class="prop_name" for="prop-slug">Address</label>
  ${input}
  ${link}
</div>`
}

// What a field that does not fit on one line has typed, without the room around it
export const trimmed = (form, name) => (form.get(name) || '').trim()

// A title or a lede is one line, whatever was pasted into it
export const oneLine = (form, name) => trimmed(form, name).replace(/\s*\n\s*/g, ' ')

/*
** Long texts
** ---------------------
*/
// A text box with a label above it, for what is not the page's own text
export const area = (label, name, value = '', extra = '', help = '', modifier = '') => `<label class="field">
  <span class="field_label">${label}</span>
  <textarea class="field_input field_input--text ${modifier}" name="${name}" ${extra}>
${escape(value ?? '')}</textarea>${hint(help)}
</label>`

// The stylesheet of a text with a design of its own (see render() in templates.mjs).
// Few have one, so it is folded away until there is some.
export const stylesheet = value => `<details class="doc_more"${value ? ' open' : ''}>
  <summary class="doc_add">Page CSS</summary>
  ${area('Stylesheet', 'style', value, 'rows="4" wrap="off" spellcheck="false"',
    'For this page alone. With any, the page takes the whole window, and :scope is what is under its bar.',
    'field_input--code field_input--sheet')}
</details>`

// The text, written in Markdown. It is a plain text box, which admin.js turns
// into House, the Markdown editor. If that script cannot load, the text box
// still works. A short text gets the compact editor: bold, italic and link.
export function editor(label, name, value = '', options = {}) {
  const { folder = 'writing', rows = 18, compact = false, extra = '' } = options

  const tools = compact ? ' data-house-tools="bold italic link"' : ''
  const attrs = `id="${name}" name="${name}" rows="${rows}" data-house="${folder}"${tools} ${extra}`

  return `<div class="doc_text">
  <label class="doc_label" for="${name}">${label}</label>
  <textarea class="field_input field_input--text" ${attrs} placeholder="Write, or type / for more">
${escape(value ?? '')}</textarea>
</div>`
}

/*
** Notices
** Description: What went wrong stays at the top of the form until it is
**              put right. That a save went well is said for a moment, at
**              the foot of the window.
** ---------------------
*/
// field: the name of the field it is about, which gets the focus (admin.js)
export const notice = (text, kind = 'done', field = '') => `<p class="notice notice--${kind}" role="status"`
  + `${field ? ` data-field="${field}"` : ''}>${text}</p>`

export const toast = text => `<p class="toast" role="status">${text}</p>`

// What "Saved" means for the site: a draft stays here, anything else waits for a publish
export function saved(isDraft) {
  return toast(isDraft ? 'Saved as a draft.' : 'Saved. It is on the site once you publish.')
}

/*
** The bar
** Description: The buttons of a page, at the right of its bar: whether
**              it has changes that are not saved yet (admin.js says so),
**              a way to see it, Save, and a menu with the rest. Save is
**              blue while there is something to save, and on a page that
**              is new.
** ---------------------
*/
const MORE = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="currentColor">'
  + '<path d="M2.5 7h2v2h-2zM7 7h2v2H7zM11.5 7h2v2h-2z"/></svg>'

// view: where the page is in the preview. more: the rows of the menu (moreLink, moreDelete).
// label: what the button says, when it is not Save.
export function tools({ view = '', more = [], fresh = false, label = 'Save' } = {}) {
  const items = more.filter(Boolean)
  const save  = `button button--small button--save${fresh ? ' button--primary' : ''}`
  const keys  = label === 'Save' ? ' title="Save (⌘S)"' : ''

  return [
    '<span class="pane_state" data-state aria-live="polite"></span>',
    view && `<a class="button button--small" href="${escape(view)}">View</a>`,
    `<button class="${save}" type="submit" form="${FORM}"${keys}>${label}</button>`,
    items.length && `<button class="button button--small button--icon" type="button" popovertarget="more" `
      + `aria-label="More">${MORE}</button>
<div class="more" id="more" popover>
  ${items.join('\n  ')}
</div>`,
  ].filter(Boolean).join('\n')
}

export const moreLink = (label, href) => `<a class="more_item" href="${escape(href)}">${label}</a>`

// The way to delete: a row of the menu that asks first, in a dialog (deleteDialog)
export const moreDelete = (what, why = '') => (why
  ? `<span class="more_item more_item--off">Delete ${what}<small>${why}</small></span>`
  : `<button class="more_item more_item--danger" type="button" commandfor="delete" command="show-modal">`
    + `Delete ${what}…</button>`)

// What the menu's Delete asks. Saying yes sends the form, ticked as sure.
export function deleteDialog(action, fields, what, said = '') {
  return `<dialog class="confirm" id="delete" closedby="any" aria-labelledby="delete-title">
  <form method="post" action="${action}">
    ${hidden({ ...fields, sure: 'on' })}
    <h2 class="confirm_title" id="delete-title">Delete this ${what}?</h2>
    <p class="confirm_text">${said || 'It is gone from here, and from the site once you publish.'}</p>
    <p class="confirm_actions">
      <button class="button" type="button" commandfor="delete" command="close">Cancel</button>
      <button class="button button--danger" type="submit">Delete</button>
    </p>
  </form>
</dialog>`
}
