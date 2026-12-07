/*
The address bar, always in sight (Settings > Appearance > Window > Always show the address bar), as
Search keeps its own: a soft field among the tabs with the page's address, or "Search or enter an
address" on a new tab. A click opens the address field to type in, as clicking the tab does.

js/sidebar.js decides when it shows and where it goes (under the window's buttons down the side,
after them across the top); this keeps what it says up to date.
*/

const tabEditor = require('navbar/tabEditor.js')
const urlParser = require('util/urlParser.js')

let bar = null
let text = null
let field = null

// what the bar says for a tab: where it is, without the parts that add nothing (https://, www., a lone /)
function addressOf (tab) {
  if (!tab || !tab.url) {
    return null
  }
  // as Search does, the address itself, Mini's own pages too (mini://settings)
  const url = urlParser.getSourceURL(tab.url)
  if (/^https?:/i.test(url)) {
    return urlParser.basicURL(url)
  }
  return url
}

// the tab on screen; none yet while Mini is starting, before the first task is restored
function selectedTab () {
  const task = tasks.getSelected()
  return task ? task.tabs.get(task.tabs.getSelected()) : null
}

function update () {
  if (!bar) {
    return
  }
  const tab = selectedTab()
  const address = addressOf(tab)
  text.textContent = address || l('searchbarPlaceholder')
  field.classList.toggle('empty', !address)
  field.title = (tab && tab.url) || ''
}

const addressBar = {
  initialize: function () {
    bar = document.createElement('div')
    bar.id = 'address-bar'

    field = document.createElement('button')
    field.type = 'button'
    field.className = 'address-bar-field'
    field.tabIndex = -1
    field.setAttribute('aria-label', l('searchbarPlaceholder'))
    text = document.createElement('span')
    text.className = 'address-bar-text'
    field.appendChild(text)
    field.addEventListener('click', function () {
      const tab = selectedTab()
      if (tab) {
        tabEditor.show(tab.id)
      }
    })

    bar.appendChild(field)
    // among the tabs; js/sidebar.js puts it in its place for the layout
    const navbar = document.getElementById('navbar')
    navbar.insertBefore(bar, document.getElementById('tabs'))
    require('sidebar.js').apply()

    tasks.on('tab-selected', update)
    tasks.on('task-selected', update)
    tasks.on('tab-updated', function (id, key) {
      const tab = selectedTab()
      if (tab && id === tab.id && (key === 'url' || key === 'title')) {
        update()
      }
    })
    update()
  }
}

module.exports = addressBar
