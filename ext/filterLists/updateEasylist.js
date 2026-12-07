/*
downloads the latest version of easyList and easyPrivacy, and saves:
- the blocking rules (element hiding left out) to ext/filterLists/easylist+easyprivacy-noelementhiding.txt
- the element hiding rules alone (## and #@#, and the exceptions that turn hiding off for a site) to
  ext/filterLists/easylist+easyprivacy-elementhiding.txt, for main/cosmeticFiltering.js
*/

const https = require('https')
const fs = require('fs')

const filePath = __dirname + '/easylist+easyprivacy-noelementhiding.txt'
const hidingPath = __dirname + '/easylist+easyprivacy-elementhiding.txt'

const easylistOptions = {
  hostname: 'easylist.to',
  port: 443,
  path: '/easylist/easylist.txt',
  method: 'GET'
}

const easyprivacyOptions = {
  hostname: 'easylist.to',
  port: 443,
  path: '/easylist/easyprivacy.txt',
  method: 'GET'
}

function makeRequest (options, callback) {
  var request = https.request(options, function (response) {
    response.setEncoding('utf8')

    var data = ''
    response.on('data', function (chunk) {
      data += chunk
    })

    response.on('end', function () {
      callback(data)
    })
  })
  request.end()
}

/* get the filter lists */

makeRequest(easylistOptions, function (easylist) {
  makeRequest(easyprivacyOptions, function (easyprivacy) {
    var data = easylist + '\n' + easyprivacy

    // the plain hiding rules: not the extended ones (#?#, #$#, #%#), which need a script to run them
    var hiding = data.split('\n').filter(function (line) {
      line = line.trim()
      return !line.startsWith('!') && (
        /^[^#]*(##|#@#)(?![?$%@])/.test(line) ||
        (line.startsWith('@@') && /[$,](generichide|elemhide|ghide|ehide)\b/.test(line))
      )
    }).join('\n')
    fs.writeFileSync(hidingPath, hiding)

    data = data.split('\n').filter(function (line) {
      return (
        !line.includes('##') && // element hiding rules
        !line.includes('#@') && // element hiding exceptions
        !line.trim().startsWith('!') // comments
      )
    }).join('\n')

    fs.writeFileSync(filePath, data)
  })
})
