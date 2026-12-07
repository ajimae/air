/*
The sites' own icons, remembered for the address field's suggestions: Mini's history keeps addresses and
titles but not icons, so each icon a tab shows is noted under its site (github.com, without www.) and
kept between launches. A site with one shows it in the suggestions; one without, the globe.
*/

const storageKey = 'faviconCache'
const limit = 600

let entries = null // { host: url }, oldest first

function load () {
  if (entries) {
    return entries
  }
  try {
    entries = JSON.parse(localStorage.getItem(storageKey)) || {}
  } catch (e) {
    entries = {}
  }
  return entries
}

let saveTimer = null
function save () {
  clearTimeout(saveTimer)
  saveTimer = setTimeout(function () {
    try {
      localStorage.setItem(storageKey, JSON.stringify(entries))
    } catch (e) {}
  }, 1000)
}

function hostOf (url) {
  try {
    const u = new URL(url)
    if (u.protocol !== 'http:' && u.protocol !== 'https:') {
      return null
    }
    return u.hostname.replace(/^www\./, '')
  } catch (e) {
    return null
  }
}

const faviconCache = {
  // the icon for a page's site, if one has been seen
  get: function (pageURL) {
    const host = hostOf(pageURL)
    return host ? load()[host] || null : null
  },
  remember: function (pageURL, iconURL) {
    const host = hostOf(pageURL)
    if (!host || !iconURL || !/^(https?:|data:image\/)/.test(iconURL)) {
      return
    }
    const all = load()
    if (all[host] === iconURL) {
      return
    }
    // most recent last, so the oldest go first when there are too many
    delete all[host]
    all[host] = iconURL
    const hosts = Object.keys(all)
    if (hosts.length > limit) {
      hosts.slice(0, hosts.length - limit).forEach(h => delete all[h])
    }
    save()
  },
  // once the tabs exist: note the icons they have, and every one they get
  initialize: function () {
    tasks.forEach(function (task) {
      task.tabs.forEach(function (tab) {
        if (tab.favicon && tab.url) {
          faviconCache.remember(tab.url, tab.favicon.url)
        }
      })
    })
    tasks.on('tab-updated', function (id, key, value) {
      if (key === 'favicon' && value && value.url) {
        const task = tasks.getTaskContainingTab(id)
        const tab = task && task.tabs.get(id)
        if (tab && tab.url && !tab.private) {
          faviconCache.remember(tab.url, value.url)
        }
      }
    })
  }
}

module.exports = faviconCache
