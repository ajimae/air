// the controls over a page of a split: what each button does is the window's to do (main/miniPaneControls.js)
const { ipcRenderer } = require('electron')
const capsule = document.getElementById('capsule')
let pane = null

ipcRenderer.on('paneControlsShow', function (e, data) {
  pane = data.id
  document.documentElement.classList.toggle('dark', !!data.dark)
  capsule.querySelector('[data-action="left"]').disabled = data.index <= 0
  capsule.querySelector('[data-action="right"]').disabled = data.index >= data.count - 1
  for (const action of ['left', 'right', 'remove', 'close']) {
    capsule.querySelector('[data-action="' + action + '"]').setAttribute('aria-label', data.labels[action])
  }
  document.body.classList.add('shown')
})
ipcRenderer.on('paneControlsHide', function () {
  document.body.classList.remove('shown')
})

capsule.addEventListener('click', function (e) {
  const button = e.target.closest('button')
  if (button && !button.disabled && pane) {
    ipcRenderer.send('paneControlsAction', { id: pane, action: button.dataset.action })
  }
})
// the pointer on the capsule keeps it up, though it's left the page under it
capsule.addEventListener('mouseenter', () => ipcRenderer.send('paneControlsHover', true))
capsule.addEventListener('mouseleave', () => ipcRenderer.send('paneControlsHover', false))
