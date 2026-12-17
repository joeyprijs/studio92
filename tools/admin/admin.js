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

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/*
** Unsaved changes
** Description: The bar says how long the text is and when the page was
**              last saved. Once you have typed in a form, it says that
**              it is unsaved instead, Save turns blue, the tab's title
**              starts with a dot, and leaving the page asks first.
** ---------------------
<span data-state data-saved="2026-12-17T18:03:00.000Z"></span>
** ---------------------
*/
let unsaved = false

const state = document.querySelector('[data-state]')
const title = document.title

// When it was saved: just now, minutes ago, today at a time, or the day
function when(iso) {
  const then    = new Date(iso)
  const minutes = Math.round((Date.now() - then) / 60000)

  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  if (then.toDateString() === new Date().toDateString()) {
    return `today at ${then.toTimeString().slice(0, 5)}`
  }

  return `on ${then.getDate()} ${MONTHS[then.getMonth()]}`
}

// How many words the text has, the signs of Markdown not counted
const words = () => {
  const text = document.querySelector('#form house-md, #form [name="body"]')?.value ?? ''
  return text.split(/\s+/).filter(word => /[\p{L}\p{N}]/u.test(word)).length
}

function tell() {
  if (!state || unsaved) return

  const counted = words()
  const saved   = state.dataset.saved

  const length  = counted && `${counted} ${counted === 1 ? 'word' : 'words'}`
  const said    = [length, saved && `Saved ${when(saved)}`]

  state.textContent = said.filter(Boolean).join(' · ')
}

const markUnsaved = () => {
  unsaved = true
  document.documentElement.dataset.unsaved = ''
  document.title = `• ${title}`
  if (state) state.textContent = 'Unsaved'
}

tell()
setInterval(tell, 30000)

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
  if (event.target.matches('.prop_input--text') && event.key === 'Enter') event.preventDefault()

  const line = event.target.closest('.doc_title, .doc_lede')
  if (!line || event.key !== 'Enter' || event.isComposing) return

  event.preventDefault()
  const fields = [...line.form.querySelectorAll('.doc_title, .doc_lede, house-md, .doc_text textarea')]
  const next   = fields[fields.indexOf(line) + 1]

  next?.focus()
})

/*
** Day
** Description: The day is written as the site writes it, over the field,
**              and follows what is picked in it
** ---------------------
*/
for (const day of document.querySelectorAll('.prop_day')) {
  const field = day.querySelector('input')
  const shown = day.querySelector('.prop_shown')

  field.addEventListener('input', () => {
    const [year, month, date] = field.value.split('-').map(Number)
    shown.textContent = field.value ? `${date} ${MONTHS[month - 1]} ${year}` : ''
  })
}

/*
** Address
** Description: The address reads as it will be: the site, the folder that
**              is picked, and the last part. Left empty, that last part
**              shows what it will be made of (from the title, the name or
**              the first words) as they are typed. The field is as wide as
**              what is in it, so the address reads as one line.
** ---------------------
<span data-address="example.com/" data-fallback="entry">
  <span class="prop_start">example.com/writing/</span><input name="slug"><span>/</span>
</span>
** ---------------------
*/
const address = document.querySelector('[data-address]')

if (address) {
  const form  = address.closest('form')
  const start = address.querySelector('.prop_start')
  const slug  = form.elements.slug
  const text  = name => form.elements[name]?.value || ''

  const show = () => {
    const first = text('body').split(/\s+/).slice(0, 5).join(' ')
    const words = text('title') || text('name') || first
    const into  = text('folder') || text('in') // an entry's folder, or the one a folder is in

    start.textContent = `${address.dataset.address}${into ? `${into}/` : ''}`
    slug.placeholder  = slugify(words) || address.dataset.fallback
    slug.size         = Math.max((slug.value || slug.placeholder).length, 4) + 1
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
** A file from the menu
** Description: A row of the menu that picks a file, such as a link's own
**              picture, sends it once it is picked, and the page comes
**              back with it. What went wrong is said in the bar.
** ---------------------
<label class="more_item">
  Choose a picture…<input type="file" data-send="/admin/cover?file=…" hidden>
</label>
** ---------------------
*/
for (const picker of document.querySelectorAll('input[type="file"][data-send]')) {
  picker.addEventListener('change', async () => {
    const body = new FormData()
    body.append('token', document.querySelector('meta[name="csrf-token"]').content)
    body.append('file', picker.files[0])

    if (state) state.textContent = 'Sending…'

    try {
      const response = await fetch(picker.dataset.send, { method: 'POST', body })
      if (response.ok) return location.assign((await response.json()).next)
      if (state) state.textContent = await response.text()
    } catch {
      if (state) state.textContent = 'It could not be sent.'
    }
  })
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

  for (const line of document.querySelectorAll('.doc_title, .doc_lede, .prop_input--text')) {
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
**              were in it (on a wide screen the pane scrolls, on a small
**              one the page), with the caret where it was: in the text or
**              in the field you were typing in. Kept for the one page that
**              comes next.
** ---------------------
*/
const pane = document.querySelector('.pane_body')
const DONE = /[?&](saved|nocover|said=\w+|deleted=\d*)\b/g // what a page is told after a change
const here = () => location.pathname + location.search.replace(DONE, '')

// Where the caret is: the field, by its name, and how far into it
function caret() {
  const field  = document.activeElement
  const editor = field?.closest('house-md')

  if (editor) return { field: editor.getAttribute('name'), at: editor.document.currentSelection.end }
  if (field?.form?.id === 'form' && field.name && 'selectionEnd' in field) {
    try { return { field: field.name, at: field.selectionEnd ?? 0 } } catch {}
  }

  return null
}

function putCaret({ field, at: was }) {
  const found = document.querySelector(`#form house-md[name="${field}"], #form [name="${field}"]`)
  if (!found) return

  // No further than its end: a save trims the room at the end of a text, and
  // a place past the end would select all of it
  const at = Math.min(was, found.value.length)

  if (found.matches('house-md')) {
    found.contentWrapper.focus({ preventScroll: true })
    found.document.select(at, at)
  } else {
    found.focus({ preventScroll: true })
    try { found.setSelectionRange(at, at) } catch {}
  }
}

document.addEventListener('submit', event => {
  if (event.target.id !== 'form') return

  const place = { at: here(), pane: pane?.scrollTop ?? 0, page: scrollY, caret: caret() }
  try { sessionStorage.setItem('admin:place', JSON.stringify(place)) } catch {}
})

try {
  const place = JSON.parse(sessionStorage.getItem('admin:place'))
  sessionStorage.removeItem('admin:place')

  if (place?.at === here()) {
    if (place.caret) putCaret(place.caret)
    pane?.scrollTo(0, place.pane)
    scrollTo(0, place.page)
  }
} catch {}

/*
** Title in the bar
** Description: Once the title has scrolled out of view, it takes the place
**              of the crumbs in the bar, as on the site, so you still see
**              what you are writing. It follows what is typed in it.
** ---------------------
*/
const heading = document.querySelector('#form .doc_title')
const bar     = document.querySelector('.pane--content > .pane_bar')

if (heading && bar) {
  const now = document.createElement('span')
  const say = () => { now.textContent = heading.value.trim() || heading.placeholder }

  now.className = 'pane_now'
  now.setAttribute('aria-hidden', 'true') // the title itself is still in the page
  bar.querySelector('.crumbs').after(now)
  heading.addEventListener('input', say)
  say()

  new IntersectionObserver(([entry]) => {
    const above = entry.boundingClientRect.top < bar.getBoundingClientRect().bottom
    bar.classList.toggle('pane_bar--titled', !entry.isIntersecting && above)
  }, { rootMargin: `-${bar.offsetHeight}px 0px 0px` }).observe(heading)
}
