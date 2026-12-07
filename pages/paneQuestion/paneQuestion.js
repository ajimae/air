// a page's question, over that page: answered here, the page told (main/miniPaneQuestions.js)
const { ipcRenderer } = require('electron')
const $ = id => document.getElementById(id)
let question = null
let ready = false

function answer (ok) {
  if (!question || !ready) return
  const q = question
  question = null
  ipcRenderer.send('paneQuestionAnswer', { key: q.key, ok, text: $('field').value })
}

ipcRenderer.on('paneQuestionShow', function (e, q) {
  question = q
  ready = false
  document.documentElement.classList.toggle('dark', !!q.dark)
  $('host').textContent = q.host || q.labels.says
  $('message').textContent = q.message
  $('ok').textContent = q.labels.ok
  $('cancel').textContent = q.labels.cancel
  // an alert has only OK
  $('cancel').hidden = q.kind === 'alert'
  const prompting = q.kind === 'prompt'
  $('field').hidden = !prompting
  $('field').value = q.value || ''
  $('ok').disabled = $('cancel').disabled = true
  requestAnimationFrame(() => document.body.classList.add('shown'))
  setTimeout(function () {
    ready = true
    $('ok').disabled = $('cancel').disabled = false
  }, q.wait || 0)
  // with the keys: the field to type in, or OK
  ;(prompting ? $('field') : $('ok')).focus()
  if (prompting) $('field').select()
})

$('ok').addEventListener('click', () => answer(true))
$('cancel').addEventListener('click', () => answer(false))
$('veil').addEventListener('mousedown', () => ipcRenderer.send('paneQuestionFocusPage'))
$('card').addEventListener('mousedown', () => ipcRenderer.send('paneQuestionFocusPage'))
document.addEventListener('keydown', function (e) {
  if (e.key === 'Tab') document.body.classList.add('keyboard')
  if (e.key === 'Enter' && !e.isComposing) {
    e.preventDefault()
    // a button with the keys says which; elsewhere, OK
    if (document.activeElement === $('cancel')) answer(false)
    else answer(true)
  } else if (e.key === 'Escape') {
    e.preventDefault()
    answer(question && question.kind === 'alert')
  }
})
document.addEventListener('mousedown', () => document.body.classList.remove('keyboard'))
