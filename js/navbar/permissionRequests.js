const { ipcRenderer } = require('electron')
const icons = require('util/icons.js')

const permissionRequests = {
  requests: [],
  listeners: [],
  grantPermission: function (permissionId) {
    permissionRequests.requests.forEach(function (request) {
      if (request.permissionId && request.permissionId === permissionId) {
        ipcRenderer.send('permissionGranted', permissionId)
      }
    })
  },
  // Mini's fine icons (js/util/icons.js) for what a site asked for
  getIcons: function (request) {
    if (request.permission === 'notifications') {
      return ['bell']
    } else if (request.permission === 'pointerLock') {
      return ['cursor']
    } else if (request.permission === 'geolocation') {
      return ['location']
    } else if (request.permission === 'media' && request.details.mediaTypes) {
      var mediaIcons = {
        video: 'camera2',
        audio: 'microphone'
      }
      // the microphone first, then the camera, as a call names them
      return request.details.mediaTypes.slice().sort((a, b) => (a === 'audio' ? -1 : b === 'audio' ? 1 : 0)).map(t => mediaIcons[t]).filter(Boolean)
    }
    return []
  },
  getButtons: function (tabId) {
    var buttons = []
    // one icon for each kind of thing asked for (a site that asks again shows no second one); a
    // granted one over a waiting one
    var shown = new Map()
    var requests = permissionRequests.requests.filter(function (request) {
      if (request.tabId !== tabId) return false
      var key = permissionRequests.getIcons(request).join('+')
      var had = shown.get(key)
      if (had && (had.granted || !request.granted)) return false
      shown.set(key, request)
      return true
    }).filter(request => shown.get(permissionRequests.getIcons(request).join('+')) === request)
    requests.forEach(function (request) {
      const iconNames = permissionRequests.getIcons(request)
      //don't display buttons for unsupported permission types
      if (iconNames.length === 0) {
        return
      }
  
      if (request.tabId === tabId) {
        var button = document.createElement('button')
        button.className = 'tab-icon permission-request-icon'
        if (request.granted) {
          button.classList.add('active')
        }
        iconNames.forEach(function (icon) {
          button.insertAdjacentHTML('beforeend', icons.svg(icon))
        })
        button.addEventListener('click', function (e) {
          e.stopPropagation()
          if (request.granted) {
            // in use: the site's menu, where its permissions can be seen and changed (not a reload)
            const r = button.getBoundingClientRect()
            require('navbar/siteMenu.js').open(tabId, r.left, r.bottom + 6)
          } else {
            permissionRequests.grantPermission(request.permissionId)
            button.classList.add('active')
          }
        })
        buttons.push(button)
      }
    })
    return buttons
  },
  onChange: function (listener) {
    permissionRequests.listeners.push(listener)
  },
  initialize: function () {
    ipcRenderer.on('updatePermissions', function (e, data) {
      var oldData = permissionRequests.requests
      permissionRequests.requests = data
      oldData.forEach(function (req) {
        permissionRequests.listeners.forEach(listener => listener(req.tabId))
      })
      permissionRequests.requests.forEach(function (req) {
        permissionRequests.listeners.forEach(listener => listener(req.tabId))
      })
    })
  }
}

permissionRequests.initialize()

module.exports = permissionRequests
