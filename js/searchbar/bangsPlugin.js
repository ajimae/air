var tabEditor = require('navbar/tabEditor.js')

var searchbar = require('searchbar/searchbar.js')
var searchbarPlugins = require('searchbar/searchbarPlugins.js')
var searchbarAutocomplete = require('util/autocomplete.js')

// format is {phrase, snippet, score, icon, fn, isCustom, isAction} to match https://ac.duckduckgo.com/ac?q=!

// isAction describes whether the !bang is an action (like "open preferences"), or a place to search (like "search reading list items")

var customBangs = []

function registerCustomBang (data) {
  customBangs.push({
    phrase: data.phrase,
    snippet: data.snippet,
    icon: data.icon || 'carbon:terminal',
    showSuggestions: data.showSuggestions,
    fn: data.fn,
    isCustom: true,
    isAction: data.isAction || false
  })
}

// the ones made in Settings (js/searchbar/userBangs.js): all replaced whenever they change, after Mini's own
function setUserBangs (list) {
  customBangs = customBangs.filter(item => !item.isUser)
  list.forEach(function (data) {
    if (customBangs.some(item => item.phrase === data.phrase)) {
      return
    }
    registerCustomBang(data)
    customBangs[customBangs.length - 1].isUser = true
  })
}

function searchCustomBangs (text) {
  return customBangs.filter(function (item) {
    return item.phrase.indexOf(text) === 0
  })
}

function getCustomBang (text) {
  var bang = text.split(' ')[0]
  return customBangs.filter(function (item) {
    return item.phrase === bang
  })[0]
}

// format is {bang: count}
var bangUseCounts = JSON.parse(localStorage.getItem('bangUseCounts') || '{}')

var saveBangUseCounts = debounce(function () {
  localStorage.setItem('bangUseCounts', JSON.stringify(bangUseCounts))
}, 10000)

function incrementBangCount (bang) {
  // increment bangUseCounts

  if (bangUseCounts[bang]) {
    bangUseCounts[bang]++
  } else {
    bangUseCounts[bang] = 1
  }

  // prevent the data from getting too big

  if (bangUseCounts[bang] > 100) {
    for (var key in bangUseCounts) {
      bangUseCounts[key] = Math.floor(bangUseCounts[key] * 0.8)

      if (bangUseCounts[key] < 2) {
        delete bangUseCounts[key]
      }
    }
  }

  saveBangUseCounts()
}

// an icon that says what each of the browser's own commands does (they were mostly a generic terminal)
var commandIcons = {
  '!settings': 'carbon:settings',
  '!back': 'carbon:arrow-left',
  '!forward': 'carbon:arrow-right',
  '!screenshot': 'carbon:camera',
  '!clearhistory': 'carbon:trash-can',
  '!enableblocking': 'carbon:security',
  '!disableblocking': 'carbon:unlocked',
  '!movetotask': 'carbon:folder-move-to',
  '!task': 'carbon:folder',
  '!newtask': 'carbon:folder-add',
  '!closetask': 'carbon:folder-off',
  '!nametask': 'carbon:edit',
  '!importbookmarks': 'carbon:document-import',
  '!exportbookmarks': 'carbon:document-export',
  '!addbookmark': 'carbon:bookmark-add',
  '!bookmarks': 'carbon:bookmark',
  '!history': 'carbon:time',
  '!run': 'carbon:code'
}

// "Take a Screenshot" -> "Take a screenshot": the rest of the browser writes in sentence case.
// Words in capitals (HTML) and names stay as they are.
var keepCapitalized = ['Mini']
function sentenceCase (text) {
  return String(text || '').split(' ').map(function (word, i) {
    if (i > 0 && /^[A-Z][a-z]+$/.test(word) && !keepCapitalized.includes(word)) {
      return word.toLowerCase()
    }
    return word
  }).join(' ')
}

// results is an array of {phrase, snippet, image}
function showBangSearchResults (text, results, input, inputFlags, limit = 5) {
  searchbarPlugins.reset('bangs')

  if (results.length) {
    searchbarPlugins.addHeading('bangs', { text: l('ssCommands') })
  }

  const allScores = results.map(result => result.score).filter(score => !!score)
  const maxScore = allScores.length === 0 ? 0 : Math.max.apply(this, allScores)

  results.sort(function (a, b) {
    var aScore = a.score || maxScore || 1
    var bScore = b.score || maxScore || 1
    aScore *= (bangUseCounts[a.phrase] || 0) + 1
    bScore *= (bangUseCounts[b.phrase] || 0) + 1

    return bScore - aScore
  })

  results.slice(0, limit).forEach(function (result, idx) {
    // autocomplete the bang, but allow the user to keep typing

    var data = {
      icon: commandIcons[result.phrase] || result.icon,
      iconImage: result.image,
      // your own words as you wrote them
      title: result.isUser ? result.snippet : sentenceCase(result.snippet),
      secondaryText: result.phrase,
      classList: ['command-item'],
      fakeFocus: text !== '!' && idx === 0
    }

    data.click = function (e) {
      // if the item is an action, clicking on it should immediately trigger it instead of prompting for additional text
      if (result.isAction && result.fn) {
        searchbar.openURL(result.phrase, e)
        return
      }

      setTimeout(function () {
        incrementBangCount(result.phrase)

        input.value = result.phrase + ' '
        input.focus()

        // show search suggestions for custom bangs
        if (result.showSuggestions) {
          result.showSuggestions('', input, inputFlags)
        }
      }, 66)
    }

    searchbarPlugins.addResult('bangs', data)
  })
}

function getBangSearchResults (text, input, inputFlags) {
  // if there is a space in the text, show bang search suggestions (only supported for custom bangs)

  if (text.indexOf(' ') !== -1) {
    var bang = getCustomBang(text)

    if (bang && bang.showSuggestions) {
      bang.showSuggestions(text.replace(bang.phrase, '').trimLeft(), input, inputFlags)
      return
    } else if (text.trim().indexOf(' ') !== -1) {
      searchbarPlugins.reset('bangs')
      return
    }
  }

  // otherwise search for bangs; only Mini's own commands are offered, and nothing typed here is sent anywhere
  // autocomplete doesn't work if we attempt to autocomplete at the same time as the key is being pressed, so add a small delay
  setTimeout(function () {
    var results = searchCustomBangs(text)
    if (text === '!') {
      showBangSearchResults(text, results, input, inputFlags)
      searchbarPlugins.addResult('bangs', {
        title: l('showMoreBangs'),
        icon: 'carbon:chevron-down',
        classList: ['show-more-item'],
        click: function () {
          showBangSearchResults(text, results, input, inputFlags, Infinity)
        }
      })
    } else {
      showBangSearchResults(text, results, input, inputFlags)

      if (results[0] && !inputFlags.isDeletion) {
        searchbarAutocomplete.autocomplete(input, [[results[0].phrase]])
      }
    }
  })
}

function initialize () {
  searchbarPlugins.register('bangs', {
    index: 1,
    trigger: function (text) {
      return !!text && text.indexOf('!') === 0
    },
    showResults: getBangSearchResults
  })

  searchbarPlugins.registerURLHandler(function (url) {
    if (url.indexOf('!') === 0) {
      incrementBangCount(url.split(' ')[0])

      var bang = getCustomBang(url)

      if ((!bang || !bang.isAction) && url.split(' ').length === 1 && !url.endsWith(' ')) {
        // the bang is non-custom or a custom bang that requires search text, so add a space after it
        tabEditor.show(tabs.getSelected(), url + ' ')
        return true
      } else if (bang) {
        // there is a custom bang that is an action or has search text, so it can be run
        tabEditor.hide()
        bang.fn(url.replace(bang.phrase, '').trimLeft())
        return true // override the default action
      }
    }
  })
}

module.exports = { initialize, registerCustomBang, setUserBangs }
