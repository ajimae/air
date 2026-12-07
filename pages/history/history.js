/*
The History page: every page visited, newest first, under the day it was last visited (Today, Yesterday,
then the date), each with its site's icon, its title, its site and the time. Typing in the field finds
pages by title or address. A click opens one in this tab (⌘-click, or the middle button, in a new one
behind it); a right-click gives Open in New Tab, Copy Link and Remove From History. Clear History… asks
first. ↑ and ↓ go from row to row, Return opens, ⌘F finds. What it shows is asked of the browser UI
(js/miniPages.js), and drawn again when the history changes.
*/

const list = document.getElementById('list')
const find = document.getElementById('find')
const count = document.getElementById('count')

let all = []
let shown = 400 // drawn at first; Show more draws more
const icons = {} // url -> data URL, or null (asked, none)

function letterFor (url) {
  const tile = document.createElement('span')
  tile.className = 'mark letter'
  tile.textContent = (hostOf(url) || url).charAt(0) || '·'
  return tile
}

function markFor (url) {
  if (!icons[url]) return letterFor(url)
  const img = document.createElement('img')
  img.className = 'mark'
  img.src = icons[url]
  img.alt = ''
  img.onerror = () => img.replaceWith(letterFor(url))
  return img
}

function matches (item, words) {
  const text = (item.title + ' ' + item.url).toLowerCase()
  return words.every(w => text.includes(w))
}

function draw () {
  const words = find.value.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const found = words.length ? all.filter(i => matches(i, words)) : all
  const frag = document.createDocumentFragment()
  let day = null
  found.slice(0, shown).forEach(function (item) {
    const label = dayLabel(item.lastVisit)
    if (label !== day) {
      day = label
      const head = document.createElement('div')
      head.className = 'day'
      head.textContent = label
      frag.appendChild(head)
    }
    const row = document.createElement('div')
    row.className = 'row'
    row.tabIndex = -1
    row.setAttribute('role', 'listitem')
    row.dataset.url = item.url
    row.title = item.url
    const name = document.createElement('span')
    name.className = 'name'
    name.textContent = item.title.trim() || item.url
    const where = document.createElement('span')
    where.className = 'where'
    where.textContent = hostOf(item.url)
    const when = document.createElement('span')
    when.className = 'when'
    when.textContent = timeLabel(item.lastVisit)
    row.append(markFor(item.url), name, where, when)
    frag.appendChild(row)
  })
  if (found.length > shown) {
    const more = document.createElement('button')
    more.className = 'pill more'
    more.textContent = l('historyMore')
    more.addEventListener('click', () => { shown += 400; draw() })
    frag.appendChild(more)
  }
  if (!found.length) {
    const empty = document.createElement('div')
    empty.className = 'empty'
    const strong = document.createElement('strong')
    strong.textContent = words.length ? l('historyNothingFound') : l('historyEmpty')
    empty.appendChild(strong)
    if (!words.length) empty.append(l('historyEmptySub'))
    frag.appendChild(empty)
  }
  list.replaceChildren(frag)
  count.textContent = all.length === 1 ? l('historyCountOne') : l('historyCount').replace('%n', all.length.toLocaleString())
  document.getElementById('clear').disabled = !all.length
  fetchIcons()
}

// the sites' icons for the rows on screen, a few at a time
function fetchIcons () {
  const wanted = Array.from(list.querySelectorAll('.row')).map(r => r.dataset.url).filter(u => !(u in icons)).slice(0, 60)
  if (!wanted.length) return
  wanted.forEach(u => { icons[u] = null })
  ask('icons', { urls: wanted }).then(function (found) {
    wanted.forEach((u, i) => { icons[u] = found[i] || null })
    list.querySelectorAll('.row').forEach(function (row) {
      if (wanted.includes(row.dataset.url) && icons[row.dataset.url]) row.firstChild.replaceWith(markFor(row.dataset.url))
    })
  }).catch(() => {})
}

async function load () {
  all = await ask('list')
  draw()
}

list.addEventListener('click', function (e) {
  const row = e.target.closest('.row')
  if (row) ask('open', { url: row.dataset.url, how: e.metaKey || e.ctrlKey ? 'background' : 'here' })
})
list.addEventListener('auxclick', function (e) {
  const row = e.target.closest('.row')
  if (row && e.button === 1) ask('open', { url: row.dataset.url, how: 'background' })
})
list.addEventListener('contextmenu', function (e) {
  const row = e.target.closest('.row')
  if (!row) return
  e.preventDefault()
  ask('menu', { url: row.dataset.url })
})
list.addEventListener('scroll', fetchIcons, { passive: true })
find.addEventListener('input', function () {
  shown = 400
  draw()
})
document.getElementById('clear').addEventListener('click', () => ask('clear'))

// the keys: ⌘F finds; ↑ and ↓ from row to row; Return opens
document.addEventListener('keydown', function (e) {
  if ((e.metaKey || e.ctrlKey) && e.key === 'f') {
    e.preventDefault()
    find.focus()
    find.select()
  } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    const rows = Array.from(list.querySelectorAll('.row'))
    if (!rows.length) return
    e.preventDefault()
    const at = rows.indexOf(document.activeElement)
    const next = rows[at === -1 ? 0 : Math.max(0, Math.min(rows.length - 1, at + (e.key === 'ArrowDown' ? 1 : -1)))]
    next.focus()
    next.scrollIntoView({ block: 'nearest' })
  } else if (e.key === 'Enter' && document.activeElement && document.activeElement.dataset.url) {
    ask('open', { url: document.activeElement.dataset.url, how: e.metaKey ? 'background' : 'here' })
  }
})

onPageEvent(event => { if (event === 'changed') load() })
// back to this tab: what was visited meanwhile
document.addEventListener('visibilitychange', () => { if (!document.hidden) load() })

document.querySelectorAll('[data-string]').forEach(el => { el.textContent = l(el.getAttribute('data-string')) })
find.placeholder = l('historyFind')
load()
