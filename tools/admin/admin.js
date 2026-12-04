/*
** ---------------------
** Title: admin.js
** Description: Small extras for the admin. The forms save without them;
**              only adding a picture needs this script.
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

document.addEventListener('input', event => {
  if (event.target.closest('.form form')) unsaved = true
})

document.addEventListener('submit', () => {
  unsaved = false
})

window.addEventListener('beforeunload', event => {
  if (unsaved) event.preventDefault()
})

/*
** Address
** Description: Shows the link an entry will get, as you type its title
**              or its address
** ---------------------
<p data-address="example.com/notebook/" data-fallback="text"></p>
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
  show()
}

/*
** Pictures
** Description: Sends the chosen file to be saved next to the text, then
**              puts its name in a field or a Markdown picture in the text
** ---------------------
<input type="file" data-upload="notebook" data-fill="image">
<input type="file" data-upload="notebook" data-insert="body">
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

  if (input.dataset.fill) {
    form.elements[input.dataset.fill].value = name

    const preview = form.querySelector('[data-preview]')
    if (preview) {
      preview.src    = URL.createObjectURL(file)
      preview.hidden = false
    }
  }

  if (input.dataset.insert) {
    const text = form.elements[input.dataset.insert]
    text.setRangeText(`![](${name})\n`, text.selectionStart, text.selectionEnd, 'end')
    text.focus()
  }

  input.value = ''
  unsaved     = true
})

/*
** Save with the keyboard
** Description: Cmd+S or Ctrl+S saves the form you are typing in
** ---------------------
*/
document.addEventListener('keydown', event => {
  if (!(event.metaKey || event.ctrlKey) || event.key !== 's') return

  const form = event.target.closest('form') || document.querySelector('.form form')
  if (!form) return

  event.preventDefault()
  form.requestSubmit()
})
