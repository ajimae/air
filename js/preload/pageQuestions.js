/*
alert(), confirm() and prompt(), from a page or a frame in it, asked over that page alone, as Search does it
(SplitView.swift, PaneQuestionCard): the page dims under a card that names the site asking, and every other
page goes on working; in Split View, the other page too. main/miniPaneQuestions.js shows it and answers.

Put in place in the page's own world before any of its scripts run. Each still holds the page up until it's
answered, as these always have.
*/
;(function () {
  function ask (kind, message, value) {
    try {
      return ipc.sendSync('page-question', {
        kind: kind,
        message: message === undefined ? '' : String(message),
        value: value === undefined || value === null ? '' : String(value)
      })
    } catch (e) {
      return kind === 'confirm' ? false : null
    }
  }
  try {
    electron.contextBridge.executeInMainWorld({
      func: function (ask) {
        var alertFn = function alert (message) { ask('alert', arguments.length ? message : '') }
        var confirmFn = function confirm (message) { return ask('confirm', arguments.length ? message : '') === true }
        var promptFn = function prompt (message, value) {
          var answer = ask('prompt', arguments.length ? message : '', value)
          return typeof answer === 'string' ? answer : null
        }
        // they read as the browser's own (a site checking toString() sees native code)
        ;[alertFn, confirmFn, promptFn].forEach(function (fn) {
          var name = fn.name
          Object.defineProperty(fn, 'toString', { value: function () { return 'function ' + name + '() { [native code] }' } })
        })
        Object.defineProperty(window, 'alert', { value: alertFn, writable: true, configurable: true })
        Object.defineProperty(window, 'confirm', { value: confirmFn, writable: true, configurable: true })
        Object.defineProperty(window, 'prompt', { value: promptFn, writable: true, configurable: true })
      },
      args: [ask]
    })
  } catch (e) {
    // left as they were (Electron's own boxes)
  }
})()
