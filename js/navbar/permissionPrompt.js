/*
A site asking to use the camera, microphone, location or notifications (main/permissionManager.js): a
toast over the bottom of its page, "talk.brave.com wants to use your microphone", with Allow and Don't
allow, while that tab is on screen (main/permissionToast.js draws it, in a view of its own). Allow is
remembered for the site (changed in the site's menu: js/navbar/siteMenu.js); Don't allow only for this visit.
*/

const { ipcRenderer } = require('electron')
const webviews = require('webviews.js')
const permissionRequests = require('navbar/permissionRequests.js')

// "camera and microphone", "your location"...
function describe (kinds) {
  const names = kinds.map(kind => l('sitePermission_' + kind).toLowerCase())
  return names.length > 1 ? names.slice(0, -1).join(', ') + ' ' + l('sitePermissionAnd') + ' ' + names[names.length - 1] : names[0]
}

let shown = null

function show (request) {
  shown = request.permissionId
  ipcRenderer.send('showPermissionToast', {
    key: 'permission:' + request.permissionId,
    icons: request.details.kinds,
    text: l('sitePermissionWants').replace('%s', request.origin).replace('%p', describe(request.details.kinds)),
    actions: [
      { id: 'allow', label: l('sitePermissionAllow'), style: 'primary' },
      { id: 'deny', label: l('sitePermissionDontAllow'), cancel: true }
    ],
    dark: document.body.classList.contains('dark-mode'),
    page: webviews.getViewBounds()
  })
}

function hide () {
  if (shown !== null) {
    shown = null
    ipcRenderer.send('hidePermissionToast')
  }
}

// the request to show: the newest one still waiting from the tab on screen
function update () {
  const selected = tabs.getSelected()
  const waiting = permissionRequests.requests.filter(r => r.tabId === selected && !r.granted && r.details && r.details.kinds && r.details.kinds.length)
  const request = waiting[waiting.length - 1]
  if (request) {
    show(request)
  } else {
    hide()
  }
}

function initialize () {
  permissionRequests.onChange(update)
  // the toast was taken for something else a moment (main/screenShare.js): what's waiting shows again
  ipcRenderer.on('permissionPromptRefresh', function () {
    shown = null
    update()
  })
  tasks.on('tab-selected', update)
  tasks.on('task-selected', update)
  // the page moves or changes size (the window resized, the tabs folded away): the toast follows it
  const resize = webviews.resize
  webviews.resize = function () {
    const result = resize.apply(this, arguments)
    if (shown !== null) {
      ipcRenderer.send('placePermissionToast', webviews.getViewBounds())
    }
    return result
  }
}

module.exports = { initialize }
