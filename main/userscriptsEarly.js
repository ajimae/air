/*
Userscripts that run before the page's own scripts (@run-at document-start, with @inject-into or @grant: see
js/userscripts.js). The browser's window reads the scripts and says which they are; each page, as it starts,
asks for those that match it (js/preload/userscripts.js) and runs them in its own world.
*/
const userscriptsEarly = {
  scripts: [], // { name, match, include, exclude, content }

  // as js/userscripts.js has it: a pattern's parts in order, * between them standing for anything
  matches: function (url, pattern) {
    let idx = -1
    for (const part of String(pattern).split('*')) {
      idx = url.indexOf(part, idx)
      if (idx === -1) return false
      idx += part.length
    }
    return true
  },

  forPage: function (url) {
    const some = (patterns) => Array.isArray(patterns) && patterns.some(p => userscriptsEarly.matches(url, p))
    return userscriptsEarly.scripts.filter(function (s) {
      const where = (!s.match && !s.include) || some(s.match) || some(s.include)
      return where && !some(s.exclude)
    }).map(s => s.content)
  }
}

ipc.on('userscriptsEarly', function (e, scripts) {
  // only from a browser window, never a page
  if (!windows.getAll().some(w => !w.isDestroyed() && getWindowWebContents(w) === e.sender)) return
  if (!Array.isArray(scripts)) return
  userscriptsEarly.scripts = scripts.filter(s => s && typeof s.content === 'string')
})

ipc.on('userscriptsEarlyFor', function (e, url) {
  let out = []
  try {
    if (/^(https?|file):/.test(url) && userscriptsEarly.scripts.length) out = userscriptsEarly.forPage(url)
  } catch (err) {}
  e.returnValue = out
})
