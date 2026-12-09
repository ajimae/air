var scriptsToRun = []

/* a collection of various hacks to unbreak sites, mainly due to missing window.open() support */

/* all sites - re-implements window.close, since the built-in function doesn't work correctly */

window.addEventListener('message', function (e) {
  if (e.data === 'close-window') {
    ipc.send('close-window')
  }
})

if (process.isMainFrame) {
  // window.close() isn't implemented in electron by default
  // only enable for main frame, so that calling window.close() from an iframe doesn't close the entire tab
  scriptsToRun.push(`
  window.close = function () {
    postMessage('close-window', '*')
  }
`)
}

if ((window.location.hostname === 'google.com' || window.location.hostname.endsWith('.google.com')) && window.location.hostname !== 'hangouts.google.com' && window.location.hostname !== 'drive.google.com' && window.location.hostname !== 'accounts.google.com') {
  /* define window.chrome
     this is necessary because some websites (such as the Google Drive file viewer, see issue #378) check for a
     Chrome user agent, and then do things like if(chrome.<module>) {}
     so we need to create a chrome object to prevent errors
     (https://github.com/electron/electron/issues/16587)

     However, if window.chrome exists, hangouts will attempt to connect to an extension and break,
     so don't enable it there

     As of 2/7/22, this also breaks drive, so disable it there also

     Nor on the sign-in page, which is told Mini is Firefox (main/UASwitcher.js), and Firefox has no window.chrome
     */

  /*
  As Chrome answers a page when no extension is listening: sendMessage calls back with nothing and
  runtime.lastError set, and a port from connect disconnects. With connect alone, the Cloud console's
  pages (an instance's details, among others) called sendMessage as they started, threw, and showed
  nothing but the menu. Added to the window.chrome there is, rather than in place of it.
  */
  scriptsToRun.push(`
    (function () {
      var chrome = window.chrome || (window.chrome = {})
      if (chrome.runtime && chrome.runtime.sendMessage) return
      var lastError = null
      var noReceiver = function () { return { message: 'Could not establish connection. Receiving end does not exist.' } }
      var event = function () { return { addListener: function () {}, removeListener: function () {}, hasListener: function () { return false } } }
      var runtime = chrome.runtime || {}
      Object.defineProperty(runtime, 'lastError', { configurable: true, get: function () { return lastError } })
      runtime.sendMessage = function () {
        var callback = Array.prototype.slice.call(arguments).reverse().find(function (a) { return typeof a === 'function' })
        if (callback) {
          setTimeout(function () {
            lastError = noReceiver()
            try { callback(undefined) } finally { lastError = null }
          }, 0)
          return
        }
        return Promise.reject(new Error(noReceiver().message))
      }
      if (!runtime.connect) {
        runtime.connect = function () {
          var disconnected = []
          var port = {
            name: '',
            onMessage: event(),
            onDisconnect: { addListener: function (f) { disconnected.push(f) }, removeListener: function () {}, hasListener: function () { return false } },
            postMessage: function () {},
            disconnect: function () {}
          }
          setTimeout(function () {
            lastError = noReceiver()
            try { disconnected.forEach(function (f) { f(port) }) } finally { lastError = null }
          }, 0)
          return port
        }
      }
      chrome.runtime = runtime
    })()
  `)
}

/* drive.google.com - fixes clicking on files to open them */

if (window.location.hostname === 'drive.google.com') {
  scriptsToRun.push(`
    var realWindowOpen = window.open

    window.open = function (url) {
      if (url) {
        return realWindowOpen(url)
      }
      return {
        document: new Proxy({}, {
          get: function () {
            return function () {
              return document.createElement('div')
            }
          },
          set: function () {
            console.warn('unpatched set', arguments)}
        }
        ),
        location: {
          replace: function (location) {
            realWindowOpen(location)
          }
        }
      }
    }
  `)
}

/* news.google.com - fixes clicking on news articles */

if (window.location.hostname === 'news.google.com') {
  scriptsToRun.push(`
    window.open = null
  `)
}

/* calendar.google.com - fixes clicking on URLs in event descriptions */
if (window.location.hostname === 'calendar.google.com') {
  scriptsToRun.push(`
    window.open = null
  `)
}

/* meet.google.com - fix permission prompt for microphone and camera not appearing */
if (window.location.hostname === 'meet.google.com') {
  scriptsToRun.push(`
    navigator.mediaDevices.getUserMedia({ video: true, audio: true })
  `)
}

if (scriptsToRun.length > 0) {
  setTimeout(function () {
    electron.webFrame.executeJavaScript(scriptsToRun.join(';'))
  }, 0)
}