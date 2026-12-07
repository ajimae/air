/*
Shared by the build scripts.

writeIfChanged: an output is only written when its contents differ from what is already there, so an
unchanged build leaves files (and their modification times) alone, and nothing that watches them reacts.

newestModified: the most recent modification time among some files, to tell whether an output is
older than what it's built from.
*/

const fs = require('fs')
const path = require('path')

function writeIfChanged (file, contents) {
  const next = Buffer.isBuffer(contents) ? contents : Buffer.from(String(contents), 'utf-8')
  try {
    const current = fs.readFileSync(file)
    if (current.equals(next)) {
      return false
    }
  } catch (e) {
    // not there yet
  }
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, next)
  return true
}

function newestModified (files) {
  let newest = 0
  for (const file of files) {
    newest = Math.max(newest, fs.statSync(file).mtimeMs)
  }
  return newest
}

module.exports = { writeIfChanged, newestModified }
