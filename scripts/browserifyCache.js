/*
Browserify, remembering its work between builds (as watchify does within one process).

Each module browserify reads is kept with its transformed source, what it requires, and its file's size
and modification time, in memory and in dist/.browserify-cache.json. The next build reuses every module
whose file hasn't changed and reads only the ones that have. When nothing changed at all and the output
is still the one this cache produced, the bundle is not rebuilt.

The output is byte-for-byte what plain browserify produces with the same options.
*/

const crypto = require('crypto')
const fs = require('fs')
const path = require('path')

const cacheFile = path.resolve(__dirname, '../dist/.browserify-cache.json')

// anything that changes how modules are turned into the bundle makes the cache start again
const version = crypto.createHash('sha1')
  .update(require('browserify/package.json').version)
  .update(require('module-deps/package.json').version)
  .update(fs.readFileSync(__filename))
  .digest('hex')

let memory = null

function load () {
  if (memory) {
    return memory
  }
  try {
    const saved = JSON.parse(fs.readFileSync(cacheFile, 'utf-8'))
    if (saved.version === version) {
      memory = saved
    }
  } catch (e) {}
  memory = memory || { version, files: {}, output: null }
  return memory
}

function stat (file) {
  try {
    const s = fs.statSync(file)
    return { mtimeMs: s.mtimeMs, size: s.size }
  } catch (e) {
    return null
  }
}

function same (a, b) {
  return !!a && !!b && a.mtimeMs === b.mtimeMs && a.size === b.size
}

/*
bundle({ entry, outFile, options, setup }): options are browserify's; setup(instance) adds excludes and
transforms. Resolves with { built, written, reused, read }.
*/
function bundle ({ entry, outFile, options, setup, key }) {
  const cache = load()
  const settingsKey = key || ''

  // which remembered modules can still be used
  const reusable = {}
  let everythingSame = Object.keys(cache.files).length > 0 && cache.settingsKey === settingsKey
  for (const file in cache.files) {
    const entryInfo = cache.files[file]
    if (same(entryInfo.stat, stat(file))) {
      reusable[file] = { source: entryInfo.source, deps: entryInfo.deps }
    } else {
      everythingSame = false
    }
  }

  // nothing changed, and the output is the one built from these modules
  if (everythingSame && cache.output && same(cache.output, stat(outFile))) {
    return Promise.resolve({ built: false, written: false, reused: Object.keys(reusable).length, read: 0 })
  }

  // loaded only when there's bundling to do: it takes longer to load than an unchanged build takes
  const browserify = require('browserify')
  const through = require('through2')

  return new Promise(function (resolve, reject) {
    const instance = browserify(entry, Object.assign({}, options, { cache: reusable, packageCache: {} }))
    if (setup) {
      setup(instance)
    }

    // modules are noted as they come out of the dependency stage, while their requires still name
    // files (later stages number them for the bundle), as watchify does
    const files = {}
    let read = 0
    instance.pipeline.get('deps').push(through.obj(function (row, enc, next) {
      if (row.file) {
        const known = cache.files[row.file]
        const fresh = !reusable[row.file]
        if (fresh) {
          read++
        }
        files[row.file] = {
          source: row.source,
          deps: Object.assign({}, row.deps),
          stat: fresh || !known ? stat(row.file) : known.stat
        }
      }
      this.push(row)
      next()
    }))

    instance.bundle(function (err, buf) {
      if (err) {
        reject(err)
        return
      }
      const { writeIfChanged } = require('./buildUtils.js')
      const written = writeIfChanged(outFile, buf)

      cache.files = files
      cache.settingsKey = settingsKey
      cache.output = stat(outFile)
      try {
        fs.writeFileSync(cacheFile, JSON.stringify(cache))
      } catch (e) {
        // a cache that can't be saved only costs time next build
      }
      resolve({ built: true, written, reused: Object.keys(files).length - read, read })
    })
  })
}

module.exports = { bundle }
