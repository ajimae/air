/*
The dialog's own page: shows what main/miniDialog.js gives it and sends back the button pressed (and what
was typed in its fields). Return presses the default button, Escape the cancel one.
*/
const { ipcRenderer } = require('electron')

const card = document.getElementById('card')
let current = null
let answered = false

function answer (response) {
  if (!current || answered) {
    return
  }
  answered = true
  const values = {}
  document.querySelectorAll('#fields input').forEach(input => { values[input.name] = input.value })
  const id = current.id
  const checked = !!current.checkbox && document.getElementById('check-box').checked
  const done = () => ipcRenderer.send('miniDialogAnswer', { id, response, values, checked })
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    done()
  } else {
    document.body.classList.add('leaving')
    setTimeout(done, 140)
  }
}

ipcRenderer.on('miniDialogShow', function (e, data) {
  current = data
  answered = false
  document.body.classList.remove('leaving', 'keyboard')
  document.documentElement.classList.toggle('dark', !!data.dark)
  /*
  A notice, as Search's after an update: a close button at the corner, a line under the words, a quiet link
  at the left and a small default button at the right, and its "Don't show this" under them
  */
  const notice = data.layout === 'notice'
  document.body.classList.toggle('notice', notice)
  document.getElementById('close').hidden = !notice

  const icon = document.getElementById('icon')
  icon.replaceChildren()
  if (data.image) {
    const img = document.createElement('img')
    img.src = data.image
    img.alt = ''
    icon.appendChild(img)
  }
  // no icon otherwise: as Search's sheets, the words say it
  document.getElementById('title').textContent = data.title || ''
  // the detail's **words** in bold (a count, a name), the rest as plain text
  const detail = document.getElementById('detail')
  detail.replaceChildren()
  String(data.detail || '').split(/\*\*(.+?)\*\*/).forEach(function (part, i) {
    if (!part) return
    if (i % 2) {
      const b = document.createElement('b')
      b.textContent = part
      detail.appendChild(b)
    } else {
      detail.appendChild(document.createTextNode(part))
    }
  })

  // a choice to go with the answer ("Don't ask me again"), sent back as checked
  const check = document.getElementById('check')
  check.hidden = !data.checkbox
  if (notice) card.appendChild(check)
  else card.insertBefore(check, document.getElementById('buttons'))
  document.getElementById('check-label').textContent = data.checkbox ? data.checkbox.label : ''
  document.getElementById('check-box').checked = !!(data.checkbox && data.checkbox.checked)

  const fields = document.getElementById('fields')
  fields.replaceChildren()
  ;(data.fields || []).forEach(function (field) {
    const input = document.createElement('input')
    input.type = field.type === 'password' ? 'password' : 'text'
    input.name = field.id
    input.placeholder = field.placeholder || ''
    input.value = field.value || ''
    input.autocomplete = 'off'
    input.spellcheck = false
    fields.appendChild(input)
  })

  const buttons = document.getElementById('buttons')
  buttons.replaceChildren()
  // shown in the order given; the default (the one Return presses) last, at the right, as macOS puts it
  const order = data.buttons.map((b, i) => i)
  if (typeof data.defaultId === 'number') {
    order.splice(order.indexOf(data.defaultId), 1)
    order.push(data.defaultId)
  }
  order.forEach(function (i) {
    const b = data.buttons[i]
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'button' + (i === data.defaultId ? (data.danger ? ' danger primary-action' : ' primary') : '') + (data.quietId === i ? ' quiet' : '')
    button.textContent = b
    button.addEventListener('click', () => answer(i))
    buttons.appendChild(button)
  })

  card.hidden = false
  /*
  The buttons stay equal and each wide enough for its words. Where equal ones don't fit the card's 340px (three
  answers, one long: Stop, Skip, Add Extension) but each at its own width does, each takes its own width, and the
  card stays as the others are. Only past that does it widen, as far as the window allows.
  */
  card.style.width = ''
  buttons.classList.remove('fit')
  const labels = Array.from(buttons.querySelectorAll('.button'))
  if (labels.length && !notice) {
    // each label's own width, measured as text: a label cut short with "…" reports only the room it was given
    // (scrollWidth), so a long one was never seen as too long
    const measure = document.createElement('canvas').getContext('2d')
    const natural = function (b) {
      const style = getComputedStyle(b)
      measure.font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily
      return Math.ceil(measure.measureText(b.textContent).width + parseFloat(style.paddingLeft) + parseFloat(style.paddingRight) + 16)
    }
    const widest = Math.max.apply(null, labels.map(natural))
    const pad = card.offsetWidth - buttons.clientWidth
    const gap = parseFloat(getComputedStyle(buttons).columnGap) || 0
    const wanted = Math.ceil(widest * labels.length + gap * (labels.length - 1) + pad)
    if (wanted > card.offsetWidth) {
      const own = Math.ceil(labels.reduce((sum, b) => sum + natural(b), 0) + gap * (labels.length - 1) + pad)
      if (own <= card.offsetWidth) {
        buttons.classList.add('fit')
      } else {
        buttons.classList.add('fit')
        card.style.width = Math.min(own, window.innerWidth - 32) + 'px'
      }
    }
  }
  // one that still doesn't fit, in a narrow window: the whole of its words in a tooltip
  buttons.querySelectorAll('.button').forEach(function (button) {
    if (button.scrollWidth > button.clientWidth) button.title = button.textContent
  })
  requestAnimationFrame(() => document.body.classList.add('shown'))
  const first = fields.querySelector('input')
  if (first) {
    first.focus()
  } else {
    const def = buttons.lastElementChild
    if (def) def.focus()
  }
})

document.addEventListener('keydown', function (e) {
  if (e.key === 'Tab') document.body.classList.add('keyboard')
  if (!current) return
  if (e.key === 'Escape') {
    e.preventDefault()
    answer(typeof current.cancelId === 'number' ? current.cancelId : -1)
  } else if (e.key === 'Enter' && !e.isComposing && typeof current.defaultId === 'number') {
    e.preventDefault()
    answer(current.defaultId)
  }
})
document.getElementById('card').addEventListener('submit', e => e.preventDefault())
document.getElementById('close').addEventListener('click', function () {
  if (current) answer(typeof current.cancelId === 'number' ? current.cancelId : -1)
})
// a click on the scrim: as Escape, when there's a way out
document.getElementById('scrim').addEventListener('mousedown', function () {
  if (current && typeof current.cancelId === 'number') answer(current.cancelId)
})
