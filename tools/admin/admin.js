/*
** ---------------------
** Title: admin.js
** Description: Extras for the admin. The forms save without them: the
**              long texts are plain text boxes until this script turns
**              them into the Markdown editor.
** ---------------------
*/
const token = document.querySelector('meta[name="token"]').content

// The same steps the admin takes when it makes a file name from a title
const slugify = text => text.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-')

/*
** Unsaved changes
** Description: Once you have typed in a form, leaving the page asks first
** ---------------------
*/
let unsaved = false

const typed = event => {
  if (event.target.closest('.form form')) unsaved = true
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
** ---------------------
*/
document.addEventListener('keydown', event => {
  if (!(event.metaKey || event.ctrlKey) || event.shiftKey || event.altKey || event.key.toLowerCase() !== 's') return

  const form = event.target.closest('form') || document.querySelector('.form form')
  if (!form) return

  event.preventDefault()
  event.stopPropagation()
  form.requestSubmit()
}, true)

/*
** Scroll keys
** Description: On a wide screen the content pane scrolls, not the page.
**              A scroll key pressed while nothing has focus goes to it.
** ---------------------
<main class="pane pane--content" tabindex="-1">
** ---------------------
*/
document.addEventListener('keydown', event => {
  if (document.activeElement !== document.body) return
  if (![' ', 'ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End'].includes(event.key)) return

  document.querySelector('.pane--content')?.focus({ preventScroll: true })
})

/*
** Address
** Description: Shows the link an entry will get, as you type its title
**              or its address
** ---------------------
<span data-address="example.com/notebook/" data-fallback="text"></span>
** ---------------------
*/
const address = document.querySelector('[data-address]')

if (address) {
  const form = address.closest('form')
  const text = name => form.elements[name]?.value || ''

  const show = () => {
    const slug = slugify(text('slug') || text('title') || text('body').split(/\s+/).slice(0, 5).join(' ')) || address.dataset.fallback
    address.textContent = `${address.dataset.address}${slug}/`
  }

  form.addEventListener('input', show)
  form.addEventListener('house-md:change', show)
  show()
}

/*
** Picture field
** Description: Sends the chosen file to be saved next to the text, puts
**              its name in the field and shows the picture
** ---------------------
<input type="file" data-upload="notebook" data-fill="image">
<img data-preview hidden>
** ---------------------
*/
document.addEventListener('change', async event => {
  const input = event.target.closest('[data-upload]')
  const file  = input?.files[0]
  if (!file) return

  const response = await fetch(`/admin/upload?folder=${input.dataset.upload}&name=${encodeURIComponent(file.name)}`, {
    method: 'PUT',
    headers: { 'X-Token': token },
    body: file,
  })

  if (!response.ok) {
    input.closest('label').after(Object.assign(document.createElement('span'), { className: 'field_hint', textContent: await response.text() }))
    return
  }

  const { name } = await response.json()
  const form     = input.closest('form')
  const preview  = form.querySelector('[data-preview]')

  form.elements[input.dataset.fill].value = name

  if (preview) {
    preview.src    = URL.createObjectURL(file)
    preview.hidden = false
  }

  input.value = ''
  unsaved     = true
})

/*
** Markdown editor
** Description: Turns each long text box into House, 37signals' Markdown
**              editor: a toolbar, Cmd+B and Cmd+I, and pictures by
**              button or by dropping them on the text. The value stays
**              plain Markdown. If House cannot load, the text boxes stay.
**              data-house-tools keeps only the named toolbar buttons,
**              for short texts.
** ---------------------
<label for="body">Text</label>
<textarea id="body" name="body" rows="18" data-house="notebook"></textarea>
<textarea id="note" name="note" rows="3" data-house="notebook" data-house-tools="bold italic link"></textarea>
** ---------------------
*/
const areas = document.querySelectorAll('textarea[data-house]')

if (areas.length) {
  try {
    await import('/admin/house.min.js')

    for (const area of areas) {
      const editor = document.createElement('house-md')
      const label  = area.labels[0]

      editor.id = area.id
      editor.setAttribute('name', area.name)
      editor.dataset.uploadsUrl = `/admin/upload?folder=${area.dataset.house}`
      editor.style.setProperty('--rows', area.rows)
      editor.textContent = area.value

      if (area.required) editor.setAttribute('required', '')
      if (area.autofocus) editor.setAttribute('autofocus', '')

      if (label) {
        label.id = `${area.id}-label`
        editor.setAttribute('aria-labelledby', label.id)
      }

      area.replaceWith(editor)

      // The toolbar exists once the editor is in the page
      if (area.dataset.houseTools) {
        const tools = area.dataset.houseTools.split(' ')

        for (const tool of [...editor.toolbar.children]) {
          if (!tools.includes(tool.dataset.houseMdAction)) tool.remove()
        }
      }
    }
  } catch (error) {
    console.error('The Markdown editor did not load, so the plain text boxes stay.', error)
  }
}
