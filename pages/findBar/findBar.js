// Find in Page's card: says what's typed and pressed; the window finds, and says the count (main/miniFindBar.js)
const { ipcRenderer } = require('electron')
const $ = id => document.getElementById(id)
const card = $('card')
const field = $('field')

function send (type, extra) {
  ipcRenderer.send('findBarEvent', Object.assign({ type, text: field.value }, extra))
}

function shake () {
  card.classList.remove('shake')
  void card.offsetWidth
  card.classList.add('shake')
}
card.addEventListener('animationend', () => card.classList.remove('shake'))

ipcRenderer.on('findBarShow', function (e, data) {
  document.documentElement.classList.toggle('dark', !!data.dark)
  const labels = data.labels || {}
  field.placeholder = labels.placeholder || ''
  for (const [id, label] of [['previous', labels.previous], ['next', labels.next], ['done', labels.done]]) {
    $(id).title = label || ''
    $(id).setAttribute('aria-label', label || '')
  }
  if (typeof data.value === 'string' && data.value !== field.value) field.value = data.value
  document.body.classList.add('shown')
  field.focus()
  if (data.select) field.select()
})
ipcRenderer.on('findBarHide', function () {
  document.body.classList.remove('shown')
})
ipcRenderer.on('findBarTheme', function (e, dark) {
  document.documentElement.classList.toggle('dark', !!dark)
})
ipcRenderer.on('findBarCount', function (e, data) {
  $('count').textContent = data.text || ''
  card.classList.toggle('none', !!data.none)
  $('previous').disabled = $('next').disabled = !!data.disabled
})

field.addEventListener('input', () => send('input'))
field.addEventListener('keydown', function (e) {
  if (e.isComposing) return
  if (e.key === 'Enter') {
    e.preventDefault()
    if (e.metaKey || e.ctrlKey) {
      send('follow')
    } else if (card.classList.contains('none')) {
      shake()
    } else {
      send('step', { forward: !e.shiftKey })
    }
  } else if (e.key === 'Escape') {
    e.preventDefault()
    send('close')
  } else if (e.key.toLowerCase() === 'g' && (e.metaKey || e.ctrlKey)) {
    // ⌘G and ⇧⌘G, as everywhere on a Mac
    e.preventDefault()
    send('step', { forward: !e.shiftKey })
  }
})
$('previous').addEventListener('click', () => { send('step', { forward: false }); field.focus() })
$('next').addEventListener('click', () => { send('step', { forward: true }); field.focus() })
$('done').addEventListener('click', () => send('close'))
