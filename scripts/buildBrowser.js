const { bundle } = require('./browserifyCache.js')
const { writeIfChanged } = require('./buildUtils.js')
const path = require('path')
const fs = require('fs')

const rootDir = path.resolve(__dirname, '../')
const jsDir = path.resolve(__dirname, '../js')

const intermediateOutput = path.resolve(__dirname, '../dist/build.js')
const outFile = path.resolve(__dirname, '../dist/bundle.js')

const fileList = [
  'dist/localization.build.js',
  'js/default.js'
]

// the same browserify options as always; the bundling itself remembers its work (scripts/browserifyCache.js)
const browserifyOptions = {
  paths: [rootDir, jsDir],
  ignoreMissing: false,
  node: true,
  detectGlobals: false
}

function setup (instance) {
  instance.exclude('chokidar')
  instance.exclude('write-file-atomic')
  instance.transform(require('electron-renderify'))
}

function buildBrowser (options = {}) {
  // build localization support first, since it is included in the browser bundle
  // (scripts/build.js builds it once for every step, and says so)
  if (!options.skipLocalization) {
    require('./buildLocalization.js')()
  }

  /* concatenate legacy modules */
  let output = ''
  fileList.forEach(function (script) {
    output += fs.readFileSync(path.resolve(__dirname, '../', script)) + ';\n'
  })

  // written only when it changes, so its modification time says whether it did
  writeIfChanged(intermediateOutput, output)

  return bundle({
    entry: intermediateOutput,
    outFile: outFile,
    options: browserifyOptions,
    setup: setup,
    key: JSON.stringify(fileList)
  }).catch(function (e) {
    console.warn('\x1b[31m' + 'Error while building: ' + e.message + '\x1b[30m')
    throw e
  })
}

if (module.parent) {
  module.exports = buildBrowser
} else {
  buildBrowser().catch(function () {
    process.exitCode = 1
  })
}
