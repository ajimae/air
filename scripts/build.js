/*
The whole build in one process (bun run build).

It used to be four `npm run` commands (as it was then) one after another, each starting npm and Node again and two of
them compiling the languages again. Now the languages are compiled once (and only when they changed),
the browser bundle starts first since it's the only step that takes a while, and the other three are
put together while it runs. Every output is the same as the individual scripts make on their own
(bun run buildMain, buildBrowser, buildBrowserStyles and buildPreload still work as before).
*/

const start = process.hrtime.bigint()
const ms = () => Number((process.hrtime.bigint() - start) / 1000000n)

const buildLocalization = require('./buildLocalization.js')
const buildMain = require('./buildMain.js')
const buildBrowser = require('./buildBrowser.js')
const buildPreload = require('./buildPreload.js')
const buildBrowserStyles = require('./buildBrowserStyles.js')
const buildWhatsNew = require('./buildWhatsNew.js')

const localizationChanged = buildLocalization()

// the browser bundle first: it's the long one, and the rest is put together while it works
const browser = buildBrowser({ skipLocalization: true })

const changed = []
if (localizationChanged) changed.push('localization')
if (buildMain({ skipLocalization: true })) changed.push('main')
if (buildPreload()) changed.push('preload')
if (buildBrowserStyles()) changed.push('styles')
if (buildWhatsNew()) changed.push('whatsnew')

browser.then(function (result) {
  if (result.written) changed.push('browser')
  const bundleNote = result.built
    ? `browser bundle: ${result.read} of ${result.read + result.reused} modules read, the rest remembered`
    : 'browser bundle: nothing changed'
  console.log(`built in ${ms()}ms (${changed.length ? 'updated: ' + changed.join(', ') : 'nothing changed'}; ${bundleNote})`)
}).catch(function () {
  process.exitCode = 1
})
