var searchbar = require('searchbar/searchbar.js')
var webviews = require('webviews.js')
var modalMode = require('modalMode.js')
var urlParser = require('util/urlParser.js')
var keyboardNavigationHelper = require('util/keyboardNavigationHelper.js')
var bookmarkStar = require('navbar/bookmarkStar.js')
var contentBlockingToggle = require('navbar/contentBlockingToggle.js')
var settings = require('util/settings/settings.js')

/*
Settings > Tabs > Search field on an empty tab (on unless turned off), as Search draws its field on every
blank page: an empty tab keeps its address field open, so it's never a blank page, coming back to it too
(another tab, another task: ⌃1, ⌃2). Put away (a click outside, Esc, another empty tab), it comes back, once
whatever covered it (the task list, a dialog) has gone; a page's tab lets it go as usual. Off, an empty tab
is a blank page until it's clicked, or ⌘L.
*/
function emptyTabSearch () {
  return settings.get('emptyTabSearch') !== false
}
// a tab with nothing in it: no address yet, or the new tab page (a private tab opens on it, js/webviews.js)
function isEmptyTab (tab) {
  return !!tab && (!tab.url || tab.url === urlParser.parse('mini://newtab') || urlParser.getSourceURL(tab.url) === 'mini://newtab')
}
// the field is over an empty tab of its own (not opened for a new tab over a page): it stays, at rest
function onEmptyTab () {
  if (!emptyTabSearch() || tabEditor.pendingNewTab) return false
  var task = tasks.getSelected()
  return isEmptyTab(task && task.tabs.get(task.tabs.getSelected()))
}
function keepOpenOnEmptyTab () {
  if (!emptyTabSearch() || tabEditor.isShown) {
    return
  }
  var task = tasks.getSelected()
  var tab = task && task.tabs.get(task.tabs.getSelected())
  if (!isEmptyTab(tab)) {
    return
  }
  // just sent somewhere (a suggestion picked, an address entered): not empty, only not loading yet
  var sent = webviews.lastLoadRequest
  if (sent.id === tab.id && Date.now() - sent.time < 5000) {
    return
  }
  // nor while a new task is being named where the tabs are
  if (modalMode.enabled() || document.body.classList.contains('creating-task')) {
    return
  }
  tabEditor.show(tab.id)
}

const tabEditor = {
  container: document.getElementById('tab-editor'),
  input: document.getElementById('tab-editor-input'),
  star: null,
  isShown: false,
  /*
  At rest: on an empty tab, put away (a click outside, Esc) it doesn't go, as Search's field on a blank page
  doesn't. It stays where it is, muted, without its suggestions or the keyboard, and comes back to life when it's
  clicked or typed in. Gone and opened again it made the whole window blink (the browser lowered under the empty
  page and raised over it again); and a private tab's empty page, Mini's new tab page, wasn't seen as empty, so
  its field went for good.
  */
  resting: false,
  rest: function () {
    if (!tabEditor.isShown) return
    if (!onEmptyTab()) {
      tabEditor.hide()
      return
    }
    if (tabEditor.resting) return
    tabEditor.resting = true
    document.body.classList.add('edit-resting')
    tabEditor.input.blur()
    searchbar.hide()
  },
  wake: function () {
    if (!tabEditor.resting) return
    tabEditor.resting = false
    document.body.classList.remove('edit-resting')
    searchbar.show(tabEditor.input)
    searchbar.showResults(tabEditor.input.value, null)
  },
  // open for a tab that doesn't exist yet (js/browserUI.js, addBlankTab): made once somewhere is chosen
  pendingNewTab: false,
  showForNewTab: function () {
    if (modalMode.enabled()) {
      return
    }
    tabEditor.pendingNewTab = true
    document.body.classList.add('pending-new-tab')
    tabEditor.show(tabs.getSelected(), '')
    tabEditor.input.value = ''
  },
  show: function (tabId, editingValue, showSearchbar) {
    /* Edit mode is not available in modal mode. */
    if (modalMode.enabled()) {
      return
    }

    tabEditor.container.hidden = false
    tabEditor.isShown = true
    tabEditor.resting = false
    document.body.classList.remove('edit-resting')

    bookmarkStar.update(tabId, tabEditor.star)
    contentBlockingToggle.update(tabId, tabEditor.contentBlockingToggle)

    webviews.requestBackdrop('editMode')

    document.body.classList.add('is-edit-mode')

    var currentURL = urlParser.getSourceURL(tabs.get(tabId).url)
    if (currentURL === 'mini://newtab' || tabEditor.pendingNewTab) {
      currentURL = ''
    }

    tabEditor.input.value = editingValue || currentURL
    tabEditor.input.focus()
    if (!editingValue) {
      tabEditor.input.select()
    }
    // show the start of a long URL rather than its end
    tabEditor.input.scrollLeft = 0

    searchbar.show(tabEditor.input)

    if (showSearchbar !== false) {
      if (editingValue) {
        searchbar.showResults(editingValue, null)
      } else {
        searchbar.showResults('', null)
      }
    }
  },
  hide: function () {
    tabEditor.container.hidden = true
    tabEditor.isShown = false
    tabEditor.resting = false
    document.body.classList.remove('edit-resting')
    // a new tab not gone anywhere is no tab at all
    tabEditor.pendingNewTab = false
    document.body.classList.remove('pending-new-tab')

    tabEditor.input.blur()
    searchbar.hide()

    document.body.classList.remove('is-edit-mode')

    webviews.releaseBackdrop('editMode')

    // once whatever put it away has finished (a switch of tab, the task list opening), back on an empty tab
    setTimeout(keepOpenOnEmptyTab, 0)
  },
  keepOpenOnEmptyTab: keepOpenOnEmptyTab,
  initialize: function () {
    tabEditor.input.setAttribute('placeholder', l('searchbarPlaceholder'))

    tabEditor.star = bookmarkStar.create()
    tabEditor.container.appendChild(tabEditor.star)

    tabEditor.contentBlockingToggle = contentBlockingToggle.create()
    tabEditor.container.appendChild(tabEditor.contentBlockingToggle)

    keyboardNavigationHelper.addToGroup('searchbar', tabEditor.container)

    tabEditor.input.addEventListener('input', function (e) {
      if (e.isComposing) {
        // This input will instead be handled during the compositionend event
        return
      }

      // handles all inputs except for the case where the selection is moved (since we call preventDefault() there)
      searchbar.showResults(this.value, {
        isDeletion: e.inputType.includes('delete')
      })
    })

    tabEditor.input.addEventListener('compositionend', function (e) {
      searchbar.showResults(this.value)
    })

    tabEditor.input.addEventListener('keypress', function (e) {
      if (e.keyCode === 13) { // return key pressed; update the url
        if (this.getAttribute('data-autocomplete-text') && this.getAttribute('data-autocomplete-text').toLowerCase() === this.value.toLowerCase()) {
          // The original autocompletion can contain additional information, such as a protocol or different capitalization than what was typed
          searchbar.openURL(this.getAttribute('data-autocomplete-ref') || this.getAttribute('data-autocomplete-text'), e)
        } else {
          searchbar.openURL(this.value, e)
        }
        e.preventDefault()
      }

      // on keydown, if the autocomplete result doesn't change, we move the selection instead of regenerating it to avoid race conditions with typing. Adapted from https://github.com/patrickburke/jquery.inlineComplete

      if (e.key && this.selectionEnd === this.value.length && this.value[this.selectionStart] === e.key) {
        this.selectionStart += 1
        e.preventDefault()
        searchbar.showResults(this.value.substring(0, this.selectionStart), {})
      }
    })

    // a click outside: at rest on an empty tab, put away anywhere else
    document.getElementById('webviews').addEventListener('click', function () {
      tabEditor.rest()
    })
    // back to life: clicked into, or anywhere on its card, while at rest
    tabEditor.input.addEventListener('focus', function () {
      tabEditor.wake()
    })
    // or typed into: a letter typed while it rests (the browser has the keys) goes into it
    document.addEventListener('keydown', function (e) {
      if (tabEditor.resting && e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey &&
          (document.activeElement === document.body || !document.activeElement)) {
        tabEditor.input.focus()
      }
    }, true)
    document.getElementById('command-panel').addEventListener('mousedown', function (e) {
      if (tabEditor.resting && e.target !== tabEditor.input) {
        e.preventDefault()
        tabEditor.input.focus()
      }
    })
  }
}

tabEditor.initialize()

module.exports = tabEditor

// a dialog opening (Rename Task, say) over an empty tab: its field steps aside, so it isn't over the dialog,
// and comes back when the dialog closes
document.addEventListener('mini-modal-opened', function () {
  if (tabEditor.isShown) tabEditor.hide()
})
// a dialog closing, or the setting switched on, can leave an empty tab with nothing: the field again
document.addEventListener('mini-modal-closed', keepOpenOnEmptyTab)
settings.listen('emptyTabSearch', function () {
  setTimeout(keepOpenOnEmptyTab, 0)
})
