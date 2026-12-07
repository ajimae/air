/* compile the language files into dist/localization.build.js */

const path = require('path')
const fs = require('fs')
const decomment = require('decomment')
const { writeIfChanged, newestModified } = require('./buildUtils.js')

const outputDir = path.join(__dirname, '../dist')
const outputFile = path.join(outputDir, 'localization.build.js')

const languageFileDir = path.join(__dirname, '../localization/languages')

const helpersFile = path.join(__dirname, '../localization/localizationHelpers.js')

function buildLocalization () {
  // read all the files from the "languages" directory

  const languageFiles = fs.readdirSync(languageFileDir)

  // already built from these files: nothing to do
  try {
    const inputs = languageFiles.map(file => path.join(languageFileDir, file)).concat([helpersFile, __filename])
    if (fs.statSync(outputFile).mtimeMs >= newestModified(inputs)) {
      return false
    }
  } catch (e) {
    // no output yet
  }

  // build languages object

  const languages = {}

  languageFiles.forEach(function (file) {
    const data = fs.readFileSync(path.join(languageFileDir, file), 'utf-8')

    let obj
    let decommented = null

    try {
      decommented = decomment(data)
      obj = JSON.parse(decommented)
    } catch (e) {
      console.error('parsing language file "' + file + '" failed.')
      console.error(e.toString())

      if (decommented !== null) {
        const msg = e.message
        const match = msg.match(/at position (\d+)/)

        if (match !== null) {
          const loc = parseInt(match[1])
          console.info('"' + decommented.substring(loc - 40, loc + 40) + '"')
        }
      }

      process.exit()
    }

    languages[obj.identifier] = obj
  })

  let fileContents = 'var languages = ' + JSON.stringify(languages) + ';\n'

  // add contents of localization.js (helper functions, ...)

  fileContents += fs.readFileSync(helpersFile)

  if (!writeIfChanged(outputFile, fileContents)) {
    // the same as before: bring its time up to date so the check above skips it next time
    const now = new Date()
    fs.utimesSync(outputFile, now, now)
    return false
  }
  return true
}

if (module.parent) {
  module.exports = buildLocalization
} else {
  buildLocalization()
}
