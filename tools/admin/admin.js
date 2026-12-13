/*
** ---------------------
** Title: admin.js
** Description: Extras for the admin. The forms save without them: the
**              long texts are plain text boxes until this script turns
**              them into the Markdown editor.
** ---------------------
*/
// The same steps the admin takes when it makes a file name from a title
const slugify = text => text
  .toLowerCase()
  .normalize('NFKD')
  .replace(/[^\w\s-]/g, '')
  .replace(/[\s_-]+/g, '-')
  .replace(/^-|-$/g, '')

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
**              It only ever saves: the forms that delete and publish
**              are left to their own buttons.
** ---------------------
*/
document.addEventListener('keydown', event => {
  const command = (event.metaKey || event.ctrlKey) && !event.shiftKey && !event.altKey
  if (!command || event.key.toLowerCase() !== 's') return

  const saves = 'form:not(.form_delete, [action="/admin/publish/"])'
  const form  = event.target.closest(saves) || document.querySelector(`.form ${saves}`)
  if (!form) return

  event.preventDefault()
  event.stopPropagation()
  form.requestSubmit()
}, true)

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
** Markdown editor
** Description: Turns each long text box into House, 37signals' Markdown
**              editor: a toolbar, Cmd+B and Cmd+I, and pictures by
**              button or by dropping them on the text. The value stays
**              plain Markdown. If House cannot load, the text boxes stay.
**              data-house-tools keeps only the named toolbar buttons,
**              for short texts.
** ---------------------
<label for="body">Text</label>
<textarea id="body" name="body" rows="18" data-house="writing"></textarea>
<textarea id="note" name="note" rows="3" data-house="writing" data-house-tools="bold italic link"></textarea>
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
