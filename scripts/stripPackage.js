/*
The packaged app's copies of Mini's three built scripts, without their comments and whitespace (scripts/createPackage.js
calls this as each package is made, before it's signed). Only the copies in the package: the files here stay as
they are, readable, and nothing is renamed or rewritten, so names in an error's stack are still Mini's own.

Bun does it (its transpiler, whitespace only). It declares __dirname and __filename itself in a CommonJS file
(var __dirname = ""), which would leave Mini's main process unable to find its own files: they're hidden under
other names while it works and put back after. Each result is then checked against the original, both put through
Bun with their whitespace taken out: anything but whitespace and comments different, or either placeholder already
in a file, and the package fails to build rather than ship it.
*/
const fs = require('fs')
const path = require('path')

const FILES = ['main.build.js', 'dist/bundle.js', 'dist/preload.js']
const HIDDEN = { __dirname: '__MINI_DIRNAME__', __filename: '__MINI_FILENAME__' }

function hide (code) {
  return code.replace(/\b__dirname\b/g, HIDDEN.__dirname).replace(/\b__filename\b/g, HIDDEN.__filename)
}
function show (code) {
  return code.replace(new RegExp('\\b' + HIDDEN.__dirname + '\\b', 'g'), '__dirname').replace(new RegExp('\\b' + HIDDEN.__filename + '\\b', 'g'), '__filename')
}

module.exports = function stripPackage (appDir) {
  if (typeof Bun === 'undefined') {
    throw new Error('stripPackage: run the build with Bun (bun run ...)')
  }
  const strip = new Bun.Transpiler({ loader: 'js', target: 'node', minifyWhitespace: true })
  const plain = new Bun.Transpiler({ loader: 'js', target: 'node' })
  const codeOf = code => plain.transformSync(hide(code)).replace(/\s+/g, '')

  let before = 0
  let after = 0
  FILES.forEach(function (file) {
    const filePath = path.join(appDir, file)
    const original = fs.readFileSync(filePath, 'utf8')
    if (original.includes(HIDDEN.__dirname) || original.includes(HIDDEN.__filename)) {
      throw new Error('stripPackage: ' + file + ' already has a placeholder name in it')
    }
    const stripped = show(strip.transformSync(hide(original)))
    if (codeOf(original) !== codeOf(stripped)) {
      throw new Error('stripPackage: ' + file + ' came out as different code, not only without comments and whitespace')
    }
    fs.writeFileSync(filePath, stripped)
    before += original.length
    after += stripped.length
  })
  console.log('comments and whitespace stripped: ' + Math.round(before / 1024) + ' KB -> ' + Math.round(after / 1024) + ' KB')
}
