/*
Userscripts that run before the page's own scripts (@run-at document-start with @inject-into or @grant:
js/userscripts.js has which, and main/userscriptsEarly.js those matching this page). In the page's own world, as
Mini runs every userscript, and in the page itself, not its frames.
*/
if (process.isMainFrame && /^(https?|file):/.test(window.location.href)) {
  let early = []
  try {
    early = ipc.sendSync('userscriptsEarlyFor', window.location.href) || []
  } catch (e) {}
  early.forEach(function (code) {
    try {
      // run at once, before anything of the page's: past its content security policy, as a script manager's are
      electron.webFrame.executeJavaScript(code).catch(function (e) {
        console.warn('userscript failed', e)
      })
    } catch (e) {}
  })
}
