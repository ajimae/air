/*
The window's close, minimise and full-screen buttons stacked down the Icons only column, as Search has them:
macOS's own can only sit in a row, wider than the column, so there they're hidden (main/remoteActions.js)
and these stand in, drawn and behaving as macOS's: their marks on hovering the group, grey when the window
isn't the one in front.
*/
const marks = {
  close: '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3.75 3.75l4.5 4.5M8.25 3.75l-4.5 4.5"/></svg>',
  minimize: '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 6h6"/></svg>',
  fullscreen: '<svg viewBox="0 0 12 12" aria-hidden="true"><path class="fill" d="M3.5 3.5h3.6L3.5 7.1zM8.5 8.5H4.9L8.5 4.9z"/></svg>'
}

function initialize () {
  if (window.platformType !== 'mac') {
    return
  }
  const group = document.createElement('div')
  group.id = 'traffic-lights'
  const actions = {
    close: () => ipc.invoke('close'),
    minimize: () => ipc.invoke('minimize'),
    fullscreen: () => ipc.invoke('toggleFullScreen')
  }
  Object.keys(actions).forEach(function (name) {
    const b = document.createElement('button')
    b.className = 'traffic-light ' + name
    b.tabIndex = -1
    b.setAttribute('aria-label', name)
    b.innerHTML = marks[name]
    b.addEventListener('click', function (e) {
      e.stopPropagation()
      actions[name]()
    })
    group.appendChild(b)
  })
  const top = document.getElementById('sidebar-top')
  top.insertBefore(group, top.firstChild)
}

module.exports = { initialize }
