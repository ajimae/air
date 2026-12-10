/* implements userscript support */

var path = require('path')
var chokidar = require('chokidar')

var webviews = require('webviews.js')
var settings = require('util/settings/settings.js')
var bangsPlugin = require('searchbar/bangsPlugin.js')
var tabEditor = require('navbar/tabEditor.js')
var searchbarPlugins = require('searchbar/searchbarPlugins.js')
var urlParser = require('util/urlParser.js')


function parseTampermonkeyFeatures (content) {
  var parsedFeatures = {}
  var foundFeatures = false

  var lines = content.split('\n')

  var isInFeatures = false
  for (var i = 0; i < lines.length; i++) {
    if (lines[i].trim() === '// ==UserScript==') {
      isInFeatures = true
      continue
    }
    if (lines[i].trim() === '// ==/UserScript==') {
      isInFeatures = false
      break
    }
    if (isInFeatures && lines[i].startsWith('//')) {
      foundFeatures = true
      var feature = lines[i].replace('//', '').trim()
      var featureName = feature.split(' ')[0]
      var featureValue = feature.replace(featureName + ' ', '').trim()
      featureName = featureName.replace('@', '')

      // special case: find the localized name for the current locale
      if (featureName.startsWith('name:') && featureName.split(':')[1].substring(0, 2) === navigator.language.substring(0, 2)) {
        featureName = 'name:local'
      }
      if (parsedFeatures[featureName]) {
        parsedFeatures[featureName].push(featureValue)
      } else {
        parsedFeatures[featureName] = [featureValue]
      }
    }
  }
  if (foundFeatures) {
    return parsedFeatures
  } else {
    return null
  }
}

// checks if a URL matches a wildcard pattern
function urlMatchesPattern (url, pattern) {
  var idx = -1
  var parts = pattern.split('*')
  for (var i = 0; i < parts.length; i++) {
    idx = url.indexOf(parts[i], idx)
    if (idx === -1) {
      return false
    }
    idx += parts[i].length
  }
  return idx !== -1
}

/*
Headers Mini reads (as Min's wiki has them, and the common ones from Tampermonkey and Violentmonkey):
  @name (and @name:xx for your language), @match / @include, @exclude / @exclude-match: where it runs
  @run-at: document-end / document-body (the default: once the page is there), document-idle (once it has
    finished loading), context-menu (from the page's menu only), document-start (see below)
  @grant: GM_info, GM_addStyle and unsafeWindow are given; scripts with @grant run in their own scope,
    as script managers run them
  @inject-into: always the page's own world, as Mini has always run scripts
  @noframes: scripts only ever run in the page itself, not its frames

@run-at document-start, before the page's own scripts (from the page's preload, js/preload/userscripts.js,
through main/userscriptsEarly.js), only when the header also says @inject-into or @grant, as scripts made for
a script manager do. Min ran every script once the page was there whatever it said, and its wiki's template
says document-start, so scripts written for it touch document.body at once: without either, they still run
once the page is there.
*/
function runsAt (script) {
  var at = script.options['run-at'] || []
  if (at.includes('context-menu')) return 'context-menu'
  if (at.includes('document-start') && (script.options['inject-into'] || script.options.grant)) return 'start'
  if (at.includes('document-idle')) return 'idle'
  return 'ready'
}

// what's run: with @grant, the script's own scope and the few script-manager functions Mini gives
function runnable (options, content, name) {
  if (!options.grant) return content
  var info = {
    script: {
      name: name,
      namespace: (options.namespace || [''])[0],
      version: (options.version || [''])[0],
      description: (options.description || [''])[0]
    },
    scriptHandler: 'Mini',
    version: window.globalArgs['app-version'] || ''
  }
  return '(function () {\n' +
    'var GM_info = ' + JSON.stringify(info) + ';\n' +
    'var unsafeWindow = window;\n' +
    'var GM_addStyle = function (css) { var s = document.createElement("style"); s.textContent = css; (document.head || document.documentElement).appendChild(s); return s };\n' +
    'var GM = { info: GM_info, addStyle: function (css) { return Promise.resolve(GM_addStyle(css)) } };\n' +
    content + '\n})()'
}

const userscripts = {
  scriptDir: path.join(window.globalArgs['user-data-path'], 'userscripts'),
  scripts: [], // {options: {}, content}
  enabled: false,
  showDirectory: function () {
    electron.shell.openPath(userscripts.scriptDir)
  },
  ensureDirectoryExists: function () {
    fs.access(userscripts.scriptDir, fs.constants.R_OK, function (err) {
      if (err) {
        fs.mkdir(userscripts.scriptDir, function (err) {
          if (err) {
            console.warn('failed to create userscripts directory', err)
          }
        })
      }
    })
  },
  // those that run before the page's own scripts, for main/userscriptsEarly.js to give each page as it starts
  shareEarly: function () {
    ipc.send('userscriptsEarly', userscripts.scripts.filter(s => runsAt(s) === 'start').map(s => ({
      name: s.name,
      match: s.options.match || null,
      include: s.options.include || null,
      exclude: (s.options.exclude || []).concat(s.options['exclude-match'] || []),
      content: s.content
    })))
  },
  loadScripts: function () {
    userscripts.scripts = []
    var loads = 0 // reads still to finish
    var loaded = function () {
      if (--loads === 0) userscripts.shareEarly()
    }

    fs.readdir(userscripts.scriptDir, function (err, files) {
      if (err) {
        userscripts.ensureDirectoryExists()
        userscripts.shareEarly()
        return
      }
      files = files.filter(f => f.endsWith('.js'))
      if (files.length === 0) {
        userscripts.shareEarly()
        return
      }
      loads = files.length

      // store the scripts in memory
      files.forEach(function (filename) {
        fs.readFile(path.join(userscripts.scriptDir, filename), 'utf-8', function (err, file) {
          if (err || !file) {
            loaded()
            return
          }

          var domain = filename.slice(0, -3)
          if (domain.startsWith('www.')) {
            domain = domain.slice(4)
          }
          if (!domain) {
            loaded()
            return
          }

          var tampermonkeyFeatures = parseTampermonkeyFeatures(file)
          if (tampermonkeyFeatures) {
            var scriptName = tampermonkeyFeatures['name:local'] || tampermonkeyFeatures.name
            if (scriptName) {
              scriptName = scriptName[0]
            } else {
              scriptName = filename
            }
            userscripts.scripts.push({ options: tampermonkeyFeatures, content: runnable(tampermonkeyFeatures, file, scriptName), name: scriptName })
          } else {
            // legacy script
            if (domain === 'global') {
              userscripts.scripts.push({
                options: {
                  match: ['*']
                },
                content: file,
                name: filename
              })
            } else {
              userscripts.scripts.push({
                options: {
                  match: ['*://' + domain]
                },
                content: file,
                name: filename
              })
            }
          }
          loaded()
        })
      })
    })
  },
  startDirWatcher: function () {
    userscripts.stopDirWatcher() // destroy any previous instance
    userscripts.watcherInstance = chokidar.watch(userscripts.scriptDir, {
      ignoreInitial: true,
      disableGlobbing: true,
      awaitWriteFinish: {
        stabilityThreshold: 500,
        pollInterval: 100
      }
    })
    userscripts.watcherInstance.on('all', debounce(function () {
      userscripts.loadScripts()
    }, 100))
  },
  stopDirWatcher: function () {
    if (userscripts.watcherInstance) {
      userscripts.watcherInstance.close()
      userscripts.watcherInstance = null
    }
  },
  getMatchingScripts: function (src) {
    return userscripts.scripts.filter(function (script) {
      if (
        (!script.options.match && !script.options.include) ||
        (script.options.match && script.options.match.some(pattern => urlMatchesPattern(src, pattern))) ||
        (script.options.include && script.options.include.some(pattern => urlMatchesPattern(src, pattern)))) {
        var exclude = (script.options.exclude || []).concat(script.options['exclude-match'] || [])
        if (!exclude.some(pattern => urlMatchesPattern(src, pattern))) {
          return true
        }
      }
    })
  },
  runScript: function (tabId, script) {
    if (urlParser.isInternalURL(tabs.get(tabId).url)) {
      return
    }
    webviews.callAsync(tabId, 'executeJavaScript', [script.content, false, null])
  },
  // those that run at this point in the page's load: 'ready' once it's there, 'idle' once it's loaded
  runFor: function (tabId, when) {
    if (userscripts.scripts.length === 0 || !tabs.get(tabId)) {
      return
    }
    userscripts.getMatchingScripts(tabs.get(tabId).url).forEach(function (script) {
      if (runsAt(script) === when) {
        userscripts.runScript(tabId, script)
      }
    })
  },
  onPageLoad: function (tabId) {
    userscripts.runFor(tabId, 'ready')
  },
  initialize: function () {

    settings.listen('userscriptsEnabled', function (value) {
      userscripts.enabled = value === true
      if (value === true) {
        userscripts.loadScripts()
        userscripts.startDirWatcher()
      } else {
        userscripts.scripts = []
        userscripts.shareEarly()
        userscripts.stopDirWatcher()
      }
    })
    webviews.bindEvent('dom-ready', userscripts.onPageLoad)
    webviews.bindEvent('did-finish-load', tabId => userscripts.runFor(tabId, 'idle'))

    webviews.bindIPC('showUserscriptDirectory', function () {
      userscripts.showDirectory()
    })

    // nothing to run: say why, and go where that's put right (Settings while they're off, the folder once on)
    function showNothingToRun () {
      tabEditor.hide()
      if (userscripts.enabled) {
        userscripts.ensureDirectoryExists()
        userscripts.showDirectory()
      } else {
        // required here, not at the top: browserUI requires much of the browser UI in turn
        require('browserUI.js').openSettings('browsing')
      }
    }

    bangsPlugin.registerCustomBang({
      phrase: '!run',
      snippet: l('runUserscript'),
      isAction: false,
      showSuggestions: function (text, input, event) {
        searchbarPlugins.reset('bangs')

        if (userscripts.scripts.length === 0) {
          searchbarPlugins.addResult('bangs', {
            title: l(userscripts.enabled ? 'userscriptsNone' : 'userscriptsOff'),
            secondaryText: l(userscripts.enabled ? 'userscriptsNoneAction' : 'userscriptsOffAction'),
            icon: userscripts.enabled ? 'carbon:folder' : 'carbon:settings',
            fakeFocus: true,
            click: showNothingToRun
          })
          return
        }

        var isFirst = true
        userscripts.scripts.forEach(function (script) {
          if (script.name.toLowerCase().startsWith(text.toLowerCase())) {
            searchbarPlugins.addResult('bangs', {
              title: script.name,
              fakeFocus: isFirst && text,
              click: function () {
                tabEditor.hide()
                userscripts.runScript(tabs.getSelected(), script)
              }
            })
            isFirst = false
          }
        })
      },
      fn: function (text) {
        if (userscripts.scripts.length === 0) {
          showNothingToRun()
          return
        }
        if (!text) {
          return
        }
        var matchingScript = userscripts.scripts.find(script => script.name.toLowerCase().startsWith(text.toLowerCase()))
        if (matchingScript) {
          userscripts.runScript(tabs.getSelected(), matchingScript)
        }
      }
    })
  }
}

module.exports = userscripts
