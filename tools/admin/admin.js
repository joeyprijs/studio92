/*
** ---------------------
** Title: admin.js
** Description: Extras for the admin's forms. The forms save without them:
**              the long texts are plain text boxes until editor.js turns
**              them into the Markdown editor, and folders and entries are
**              moved by their forms until order.js lets them be dragged.
** ---------------------
*/
import './editor.js'
import './order.js'

// The same steps the admin takes when it makes a file name from a title
const slugify = text => text
  .toLowerCase()
  .normalize('NFKD')
  .replace(/[^\w\s-]/g, '')
  .replace(/[\s_-]+/g, '-')
  .replace(/^-|-$/g, '')

/*
** Unsaved changes
** Description: Once you have typed in a form, the bar says so, Save turns
**              blue, and leaving the page asks first
** ---------------------
*/
let unsaved = false

const state = document.querySelector('[data-state]')

const markUnsaved = () => {
  unsaved = true
  document.documentElement.dataset.unsaved = ''
  if (state) state.textContent = 'Unsaved'
}

const typed = event => {
  if (event.target.closest('.form form') && !unsaved) markUnsaved()
}

// A save that was refused comes back with what was typed: that is not saved
// yet either. The field it is about has the focus, to put it right.
const refused = document.querySelector('.form > .notice--problem')

if (refused && document.getElementById('form')) {
  markUnsaved()
  document.querySelector(`#form [name="${refused.dataset.field}"]`)?.focus()
}

document.addEventListener('input', typed)
document.addEventListener('house-md:change', typed)

document.addEventListener('submit', () => {
  unsaved = false
})

window.addEventListener('beforeunload', event => {
  if (unsaved) event.preventDefault()
})

/*
** Save with the keyboard
** Description: Cmd+S or Ctrl+S saves the form you are typing in. It is
**              caught on the way down, before the Markdown editor sees
**              it: there the same keys would strike text through.
**              It only ever saves the page's own form: never the one
**              in the dialog that asks before a delete, and never the
**              publish, which are left to their own buttons.
** ---------------------
*/
document.addEventListener('keydown', event => {
  const command = (event.metaKey || event.ctrlKey) && !event.shiftKey && !event.altKey
  if (!command || event.key.toLowerCase() !== 's') return

  const form = document.getElementById('form')
  if (!form || event.target.closest('dialog') || form.getAttribute('action') === '/admin/publish/') return

  event.preventDefault()
  event.stopPropagation()
  form.requestSubmit()
}, true)

// The search box's foot names the keys that save: on a Mac, the Mac's own
if (/Mac/.test(navigator.platform)) {
  for (const key of document.querySelectorAll('[data-save-key]')) key.textContent = '⌘S'
}

/*
** Title and lede
** Description: Each is one line. Return goes on to what comes next: from
**              the title to the lede, from the lede to the text.
** ---------------------
*/
document.addEventListener('keydown', event => {
  const line = event.target.closest('.doc_title, .doc_lede')
  if (!line || event.key !== 'Enter' || event.isComposing) return

  event.preventDefault()
  const fields = [...line.form.querySelectorAll('.doc_title, .doc_lede, house-md, .doc_text textarea')]
  const next   = fields[fields.indexOf(line) + 1]

  next?.focus()
})

/*
** Address
** Description: Shows the link an entry or a folder will get, as you
**              type its title or its address, in the folder that is picked
** ---------------------
<span data-address="example.com/" data-fallback="entry"></span>
** ---------------------
*/
const address = document.querySelector('[data-address]')

if (address) {
  const form = address.closest('form')
  const text = name => form.elements[name]?.value || ''

  const show = () => {
    const first = text('body').split(/\s+/).slice(0, 5).join(' ')
    const words = text('slug') || text('title') || text('name') || first
    const slug  = slugify(words) || address.dataset.fallback

    const into  = text('folder') || text('in') // an entry's folder, or the one a folder is in
    const under = into ? `${into}/` : ''

    address.textContent = `${address.dataset.address}${under}${slug}/`
  }

  form.addEventListener('input', show)
  form.addEventListener('house-md:change', show)
  show()
}

/*
** A link that fills in
** Description: In a new entry whose title is still empty, a link that is
**              typed or pasted fills in the title, and the lede if it is
**              empty too, with what the page it leads to says about
**              itself (peek.mjs). What you typed yourself is never replaced.
** ---------------------
*/
const link = document.querySelector('#form [name="url"]')

if (link && !link.form.elements.original?.value) {
  const title = link.form.elements.title
  const lede  = link.form.elements.lede
  const token = link.form.elements.token.value
  let asked   = ''

  link.addEventListener('change', async () => {
    if (title.value.trim() || !link.validity.valid || !link.value || link.value === asked) return

    asked = link.value
    if (state) state.textContent = 'Looking at the link…'

    try {
      const body  = new URLSearchParams({ token, url: link.value })
      const found = await (await fetch('/admin/peek', { method: 'POST', body })).json()

      if (!title.value.trim() && found.title) title.value = found.title
      if (!lede.value.trim() && found.lede) lede.value = found.lede
      title.dispatchEvent(new Event('input', { bubbles: true }))
    } catch {}

    if (state) state.textContent = unsaved ? 'Unsaved' : ''
  })

  // A paste is a change at once, without leaving the field
  link.addEventListener('paste', () => setTimeout(() => link.dispatchEvent(new Event('change'))))
}

/*
** Older browsers
** Description: What the admin's page asks of the browser and a browser may
**              not do yet: a title and a lede that grow with what is
**              typed, and the buttons that open and close the dialog that
**              asks before a delete
** ---------------------
*/
if (!CSS.supports('field-sizing', 'content')) {
  const grow = line => {
    line.style.height = 'auto'
    line.style.height = `${line.scrollHeight}px`
  }

  for (const line of document.querySelectorAll('.doc_title, .doc_lede')) {
    grow(line)
    line.addEventListener('input', () => grow(line))
  }
}

if (!('command' in HTMLButtonElement.prototype)) {
  document.addEventListener('click', event => {
    const button = event.target.closest('button[commandfor]')
    const dialog = button && document.getElementById(button.getAttribute('commandfor'))

    if (button?.getAttribute('command') === 'show-modal') dialog?.showModal()
    if (button?.getAttribute('command') === 'close') dialog?.close()
  })
}

/*
** Where you were
** Description: A save comes back to the same form, scrolled to where you
**              were in it: on a wide screen the pane scrolls, on a small
**              one the page. Kept for the one page that comes next.
** ---------------------
*/
const pane = document.querySelector('.pane_body')
const here = () => location.pathname + location.search.replace(/[?&](saved|nocover)\b/g, '')

document.addEventListener('submit', event => {
  if (event.target.id !== 'form') return

  const place = { at: here(), pane: pane?.scrollTop ?? 0, page: scrollY }
  try { sessionStorage.setItem('admin:place', JSON.stringify(place)) } catch {}
})

try {
  const place = JSON.parse(sessionStorage.getItem('admin:place'))
  sessionStorage.removeItem('admin:place')

  if (place?.at === here()) {
    pane?.scrollTo(0, place.pane)
    scrollTo(0, place.page)
  }
} catch {}
