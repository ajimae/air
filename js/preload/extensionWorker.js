/*
In every extension's background service worker (main/extensions.js registers it; not part of the page
preload bundle). Electron never fires chrome.runtime.onInstalled, and extensions do much of their setting
up there: the items they put in pages' menus (Google Translate's "Translate"), their defaults. Chrome fires
it when an extension is installed ('install') and when it's updated ('update'), so Mini does the same: the
worker's listeners are heard as it adds them, and once the main process says what has happened since it last
ran (nothing, mostly), they're called with that.
*/
const { ipcRenderer, contextBridge } = require('electron')

if (process.type === 'service-worker' && contextBridge.executeInMainWorld) {
  // before the extension's own script: its onInstalled listeners, heard as they're added
  contextBridge.executeInMainWorld({
    func: function () {
      const event = self.chrome && self.chrome.runtime && self.chrome.runtime.onInstalled
      if (!event || self.__airInstalled) return
      const heard = []
      const add = event.addListener.bind(event)
      const remove = event.removeListener.bind(event)
      try {
        event.addListener = function (fn) {
          if (typeof fn === 'function' && !heard.includes(fn)) heard.push(fn)
          return add(fn)
        }
        event.removeListener = function (fn) {
          const i = heard.indexOf(fn)
          if (i !== -1) heard.splice(i, 1)
          return remove(fn)
        }
      } catch (e) {
        return
      }
      self.__airInstalled = function (details) {
        heard.slice().forEach(function (fn) {
          try {
            const result = fn(details)
            if (result && typeof result.catch === 'function') result.catch(e => console.error(e))
          } catch (e) {
            console.error(e)
          }
        })
      }
    }
  })

  // once the extension's script has run (and added its listeners): anything to tell it? (main/extensions.js)
  ipcRenderer.on('miniExtensionTell', function (e, details) {
    contextBridge.executeInMainWorld({
      func: function (details) {
        if (self.__airInstalled) self.__airInstalled(details)
      },
      args: [details]
    })
    // acted on: what the listeners asked of Chrome's APIs has gone to the main process ahead of this, so
    // if this worker is still running when it arrives, all of it was done (main/extensions.js)
    ipcRenderer.send('miniExtensionDone')
  })
  ipcRenderer.send('miniExtensionAsk')
}
