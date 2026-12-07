var webviews = require('webviews.js')

var webviewGestures = {
  zoomWebviewBy: function (tabId, amt) {
    webviews.callAsync(tabId, 'zoomFactor', function (err, oldFactor) {
      webviews.callAsync(tabId, 'zoomFactor', Math.min(webviewMaxZoom, Math.max(webviewMinZoom, oldFactor + amt)))
    })
  },
  zoomWebviewIn: function (tabId) {
    return this.zoomWebviewBy(tabId, 0.2)
  },
  zoomWebviewOut: function (tabId) {
    return this.zoomWebviewBy(tabId, -0.2)
  },
  resetWebviewZoom: function (tabId) {
    webviews.callAsync(tabId, 'zoomFactor', 1.0)
  }
}

var verticalMouseMove = 0
var zoomResetTimeout = -1
var initialZoomKeyState = null

var webviewMinZoom = 0.5
var webviewMaxZoom = 3.0

/*
Swiping back and forward is js/preload/swipe.js and main/miniSwipe.js, with Search's disc; the page is
turned here, so going back skips a redirect as the Back button does.
*/
ipc.on('swipeNavigate', function (e, { tabId, back }) {
  // the main process knows a tab's view by its id as text
  tabId = tabs.get(tabId) ? tabId : Number(tabId)
  if (!tabs.get(tabId)) {
    return
  }
  if (back) {
    webviews.goBackIgnoringRedirects(tabId)
  } else {
    webviews.callAsync(tabId, 'goForward')
  }
})

// pinch, or mod+wheel: zoom (js/preload/default.js sends only those)
webviews.bindIPC('wheel-event', function (tabId, e) {
  e = JSON.parse(e)

  if (e.defaultPrevented) {
    return
  }

  var platformZoomKey = ((navigator.platform === 'MacIntel') ? e.metaKey : e.ctrlKey)
  if (initialZoomKeyState === null) {
    initialZoomKeyState = platformZoomKey
  }
  verticalMouseMove += e.deltaY

  clearTimeout(zoomResetTimeout)
  zoomResetTimeout = setTimeout(function () {
    verticalMouseMove = 0
    initialZoomKeyState = null
  }, 100)

  if (platformZoomKey && initialZoomKeyState) {
    if (verticalMouseMove > 50) {
      verticalMouseMove = -10
      webviewGestures.zoomWebviewOut(tabs.getSelected())
    }

    if (verticalMouseMove < -50) {
      verticalMouseMove = -10
      webviewGestures.zoomWebviewIn(tabs.getSelected())
    }
  }
})

module.exports = webviewGestures
