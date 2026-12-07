const chokidar = require('chokidar')
const path = require('path')

const mainDir = path.resolve(__dirname, '../main')
const jsDir = path.resolve(__dirname, '../js')
const preloadDir = path.resolve(__dirname, '../js/preload')
const browserStylesDir = path.resolve(__dirname, '../css')
const localizationDir = path.resolve(__dirname, '../localization')

/*
Each build script loaded afresh for each build: a watcher left running for hours otherwise keeps the
list of files it read when it started, and a file added to a bundle since (main/miniPaneControls.js) was
left out of every rebuild, so the app called code that wasn't there. The browser bundle's cache is kept.
*/
function fresh (file) {
  const resolved = require.resolve(file)
  if (file !== './buildBrowser.js') {
    delete require.cache[resolved]
  }
  return require(resolved)
}
const buildMain = () => fresh('./buildMain.js')()
const buildBrowser = () => fresh('./buildBrowser.js')()
const buildPreload = () => fresh('./buildPreload.js')()
const buildBrowserStyles = () => fresh('./buildBrowserStyles.js')()
const buildWhatsNew = () => fresh('./buildWhatsNew.js')()

/*
A save often comes as several change events in a row; each build waits for them to settle, and a
build asked for while one is running runs once more after it. The browser bundle keeps what it read
in memory (scripts/browserifyCache.js), so a change to one file reads only that file again.
*/
function rebuilder (name, build) {
  let timer = null
  let running = false
  let again = false
  async function run () {
    if (running) {
      again = true
      return
    }
    running = true
    const start = Date.now()
    try {
      await build()
      console.log('rebuilt ' + name + ' in ' + (Date.now() - start) + 'ms')
    } catch (e) {
      // the error is printed by the build; keep watching
    }
    running = false
    if (again) {
      again = false
      run()
    }
  }
  return function () {
    clearTimeout(timer)
    timer = setTimeout(run, 30)
  }
}

const rebuildMain = rebuilder('main', () => buildMain())
const rebuildBrowser = rebuilder('browser', () => buildBrowser())
const rebuildPreload = rebuilder('preload script', () => buildPreload())
const rebuildStyles = rebuilder('browser styles', () => buildBrowserStyles())
const rebuildWhatsNew = rebuilder("what's new", () => buildWhatsNew())

chokidar.watch(mainDir).on('change', rebuildMain)

chokidar.watch(jsDir, { ignored: preloadDir }).on('change', rebuildBrowser)

chokidar.watch(preloadDir).on('change', rebuildPreload)

chokidar.watch(browserStylesDir).on('change', rebuildStyles)

// What's New is read from the changelog (scripts/buildWhatsNew.js)
chokidar.watch(path.join(__dirname, '..', 'CHANGELOG.md')).on('change', rebuildWhatsNew)

// the languages are in both the main process and the browser bundle
chokidar.watch(localizationDir).on('change', function () {
  rebuildMain()
  rebuildBrowser()
})

// ^C (or the runner stopping everything): a watcher's normal end, not a failure
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => process.exit(0))
}
