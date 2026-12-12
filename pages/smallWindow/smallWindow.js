// a small window's bar: what main/miniSmallWindow.js says to show, and Open in Mini
const { ipcRenderer } = require('electron')
const site = document.getElementById('site')
const keep = document.getElementById('keep')

ipcRenderer.on('smallWindowShow', function (e, data) {
  document.documentElement.classList.toggle('dark', !!data.dark)
  document.body.classList.toggle('mac', !!data.mac)
  const name = document.createElement('bdi')
  name.textContent = data.site || ''
  site.replaceChildren(name)
  site.title = data.title || data.site || ''
  keep.textContent = data.keep
  keep.title = data.keepTip
})

keep.addEventListener('click', function () {
  ipcRenderer.send('smallWindowKeep')
})
