/*
An empty page of a split, its field empty: the tabs already open that it could take, as Search's
"Or bring in an open tab" (SplitView.swift, OpenTabs). Up to six, most recently used first: this task's
tabs with a page, not already in this split, private only beside private. A click brings that tab in, in
the empty page's place, and the empty page goes (js/splitView.js, fill). Gone once something is typed,
when the field's own suggestions are there.
*/

const searchbarPlugins = require('searchbar/searchbarPlugins.js')
const urlParser = require('util/urlParser.js')
const splitView = require('splitView.js')

const limit = 6

function blankPane () {
  const id = tabs.getSelected()
  const tab = id && tabs.get(id)
  if (!tab || !splitView.isBlank(tab)) return null
  return splitView.splitFor(id) ? tab : null
}

function candidates (blank) {
  const split = splitView.splitFor(blank.id)
  return tabs.get()
    .filter(tab => tab.id !== blank.id && !(split && split.tabs.includes(tab.id)) &&
      !splitView.isBlank(tab) && !!tab.private === !!blank.private)
    .sort((a, b) => (b.lastActivity || 0) - (a.lastActivity || 0))
    .slice(0, limit)
}

function showResults () {
  searchbarPlugins.reset('splitOpenTabs')
  const blank = blankPane()
  if (!blank) return
  const list = candidates(blank)
  if (!list.length) return
  searchbarPlugins.addHeading('splitOpenTabs', { text: l('splitBringInTab') })
  list.forEach(function (tab) {
    const data = {
      title: tab.title || urlParser.prettyURL(tab.url),
      secondaryText: urlParser.prettyURL(urlParser.getSourceURL(tab.url)),
      pageURL: tab.url,
      icon: 'carbon:earth',
      click: function () {
        splitView.fill(blank.id, tab.id)
      }
    }
    if (tab.favicon && tab.favicon.url) {
      data.iconImage = tab.favicon.url
    }
    searchbarPlugins.addResult('splitOpenTabs', data, { allowDuplicates: true })
  })
}

function initialize () {
  searchbarPlugins.register('splitOpenTabs', {
    index: 0,
    trigger: function (text) {
      return !text && !!blankPane()
    },
    showResults: showResults
  })
}

module.exports = { initialize }
