/*
Tabs already open, found as you type (in every task), at the top of the address field's suggestions:
"youtu" finds the YouTube tab before the address is finished or completed. Each is its site's icon, its
title and address, with Switch to Tab (or Switch to "Task 3", for one in another task) and Open Again.
A click on the row itself switches to it. History leaves out what's shown here (js/searchbar/placesPlugin.js).

Matched on the address first (what's typed is the start of its site, or of its address, or part of it),
then on the title (every word typed is in it). At most three.
*/

const searchbarPlugins = require('searchbar/searchbarPlugins.js')
const searchbar = require('searchbar/searchbar.js')
const urlParser = require('util/urlParser.js')
const browserUI = require('browserUI.js')
const tabEditor = require('navbar/tabEditor.js')

const limit = 3

// an address without what doesn't tell pages apart (https://, www., a lone trailing /, a text fragment)
function plain (url) {
  return urlParser.removeTextFragment(url || '').replace(/^[a-z]+:\/\//i, '').replace(/^www\./i, '').replace(/\/$/, '').toLowerCase()
}

// how well a tab matches what's typed (0: not at all)
function score (tab, text) {
  const address = plain(tab.url)
  const host = address.split('/')[0]
  const typed = text.toLowerCase().replace(/^[a-z]+:\/\//i, '').replace(/^www\./i, '')
  if (!typed) {
    return 0
  }
  if (host.startsWith(typed)) {
    return 5
  }
  if (address.startsWith(typed)) {
    return 4
  }
  // the start of a part of the site's name (music.youtube.com for "youtube")
  if (host.split('.').some(part => part.startsWith(typed))) {
    return 3
  }
  if (typed.length >= 3 && address.includes(typed)) {
    return 2
  }
  const words = typed.split(/\s+/).filter(w => w.length > 1)
  const title = (tab.title || '').toLowerCase()
  if (words.length && words.every(w => title.includes(w))) {
    return 1
  }
  return 0
}

function taskLabel (task) {
  return task.name ? '"' + task.name + '"' : tasks.nameOf(task)
}

function switchTo (task, tab) {
  // leaving an empty tab made for typing: it goes
  const current = tabs.get(tabs.getSelected())
  if (current && !current.url && current.id !== tab.id) {
    browserUI.closeTab(current.id)
  }
  if (task.id !== tasks.getSelected().id) {
    browserUI.switchToTask(task.id)
  }
  browserUI.switchToTab(tab.id)
  tabEditor.hide()
}

// the open tabs shown for the latest text, so history can leave them out
let shown = new Set()

function showResults (text) {
  searchbarPlugins.reset('openTabs')
  shown = new Set()
  text = (text || '').trim()
  if (!text) {
    return
  }

  const selectedId = tabs.getSelected()
  const found = []
  // somewhere private (js/util/inPrivate.js): this task's tabs only, none of the others'
  const from = require('util/inPrivate.js')() ? [tasks.getSelected()] : tasks.inWindow()
  from.forEach(function (task) {
    task.tabs.forEach(function (tab) {
      if (tab.url && tab.id !== selectedId && !urlParser.isInternalURL(tab.url)) {
        const s = score(tab, text)
        if (s > 0) {
          found.push({ task, tab, s, last: tab.lastActivity || 0, here: task.id === tasks.getSelected().id })
        }
      }
    })
  })
  // best match first; among equals, this task's, then the most recently used
  found.sort((a, b) => b.s - a.s || b.here - a.here || b.last - a.last)

  // one row per page (the same page open in two tasks: the best of them, from the sort)
  const pages = new Set()
  found.filter(function ({ tab }) {
    const key = plain(tab.url)
    if (pages.has(key)) {
      return false
    }
    pages.add(key)
    return true
  }).slice(0, limit).forEach(function ({ task, tab, here }) {
    const otherTask = !here
    const data = {
      url: tab.url,
      title: tab.title || urlParser.prettyURL(tab.url),
      secondaryText: urlParser.prettyURL(urlParser.getSourceURL(tab.url)) + (otherTask ? ' · ' + taskLabel(task).replace(/"/g, '') : ''),
      click: function () {
        switchTo(task, tab)
      },
      textActionButtons: [
        {
          icon: 'carbon:arrow-up-right',
          text: otherTask ? l('placesPluginSwitchToTask').replace('%t', taskLabel(task)) : l('placesPluginSwitchToTab'),
          default: true,
          fn: function () {
            switchTo(task, tab)
          }
        },
        {
          text: l('placesPluginOpenAgain'),
          fn: function () {
            searchbar.openURL(tab.url)
          }
        }
      ]
    }
    if (tab.favicon && tab.favicon.url) {
      data.iconImage = tab.favicon.url
    }
    shown.add(plain(tab.url))
    // shown whatever else is on screen: the other suggestions (history, which arrives a moment later)
    // still hold the last keystroke's rows, and leave these pages out themselves
    searchbarPlugins.addResult('openTabs', data, { allowDuplicates: true })
  })
}

function initialize () {
  searchbarPlugins.register('openTabs', {
    suggests: 'typing',
    index: 0,
    trigger: function (text) {
      return !!text && text.indexOf('!') !== 0
    },
    showResults: showResults
  })
}

module.exports = {
  initialize,
  // an address already shown as an open tab, for the latest text
  isShown: url => shown.has(plain(url))
}
