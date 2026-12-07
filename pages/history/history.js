/*
The History page, as Search's: every page visited, newest first, by the day it was last visited (Today,
Yesterday, then the date), each day a card of rows: the site's icon, the page's title over its address, and the
time; pointed at, Remove takes the time's place. Typing in the field searches everywhere you've been, by title
or address. A click opens a page in this tab (⌘-click, or the middle button, in a new one behind it); a
right-click gives Open in New Tab, Copy Link and Remove From History. Clear… asks first. ↑ and ↓ go from row
to row, Return opens, ⌘F searches. More rows come as you scroll. What it shows is asked of the browser UI
(js/miniPages.js), and drawn again when the history changes.
*/

const days = document.getElementById('days')
const find = document.getElementById('find')
const count = document.getElementById('count')
const empty = document.getElementById('empty')
const clear = document.getElementById('clear')

let all = []
let found = []
let shown = 200 // drawn so far; more as the page scrolls toward the end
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

// the address as Search shows it: the site and its path, without the scheme, www., the query or a lone slash
function addressOf (url) {
  try {
    const u = new URL(url)
    if (u.protocol === 'file:') return decodeURIComponent(u.pathname)
    const path = u.pathname === '/' ? '' : u.pathname.replace(/\/$/, '')
    return u.hostname.replace(/^www\./, '') + path
  } catch (e) {
    return url
  }
}

// the time, in two figures each: 07:16
function timeOf (time) {
  return new Date(time).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
}

function makeRow (item) {
  const row = document.createElement('div')
  row.className = 'row'
  row.tabIndex = -1
  row.setAttribute('role', 'listitem')
  row.dataset.url = item.url
  row.title = item.url
  const words = document.createElement('span')
  words.className = 'words'
  const name = document.createElement('span')
  name.className = 'name'
  name.textContent = item.title.trim() || addressOf(item.url)
  const address = document.createElement('span')
  address.className = 'address'
  address.textContent = addressOf(item.url)
  words.append(name, address)
  const when = document.createElement('span')
  when.className = 'when'
  when.textContent = timeOf(item.lastVisit)
  const remove = document.createElement('button')
  remove.className = 'remove'
  remove.tabIndex = -1
  remove.textContent = l('historyRemoveShort')
  row.append(markFor(item.url), words, when, remove)
  return row
}

function draw () {
  const words = find.value.trim().toLowerCase().split(/\s+/).filter(Boolean)
  found = words.length ? all.filter(i => words.every(w => (i.title + ' ' + i.url).toLowerCase().includes(w))) : all
  const frag = document.createDocumentFragment()
  let day = null
  let card = null
  found.slice(0, shown).forEach(function (item) {
    const label = dayLabel(item.lastVisit)
    if (label !== day) {
      day = label
      const head = document.createElement('div')
      head.className = 'day'
      head.textContent = label
      card = document.createElement('div')
      card.className = 'card'
      frag.append(head, card)
    }
    card.appendChild(makeRow(item))
  })
  days.replaceChildren(frag)
  empty.hidden = found.length > 0
  empty.querySelector('strong').textContent = words.length ? l('historyNothingFound') : l('historyEmpty')
  empty.querySelector('span').textContent = words.length ? '' : l('historyEmptySub')
  count.textContent = all.length === 1 ? l('historyCountOne') : l('historyCount').replace('%n', all.length.toLocaleString())
  clear.disabled = !all.length
  fetchIcons()
}

// more rows as the end comes near
window.addEventListener('scroll', function () {
  fetchIcons()
  if (shown < found.length && window.innerHeight + window.scrollY > document.body.scrollHeight - 800) {
    shown += 200
    draw()
  }
}, { passive: true })

// the sites' icons for the rows drawn, a few at a time
function fetchIcons () {
  const wanted = Array.from(days.querySelectorAll('.row')).map(r => r.dataset.url).filter(u => !(u in icons)).slice(0, 60)
  if (!wanted.length) return
  wanted.forEach(u => { icons[u] = null })
  ask('icons', { urls: wanted }).then(function (got) {
    wanted.forEach((u, i) => { icons[u] = got[i] || null })
    days.querySelectorAll('.row').forEach(function (row) {
      if (wanted.includes(row.dataset.url) && icons[row.dataset.url]) row.firstChild.replaceWith(markFor(row.dataset.url))
    })
    fetchIcons()
  }).catch(() => {})
}

async function load () {
  all = await ask('list')
  draw()
}

days.addEventListener('click', function (e) {
  const row = e.target.closest('.row')
  if (!row) return
  if (e.target.closest('.remove')) {
    ask('remove', { url: row.dataset.url })
    return
  }
  ask('open', { url: row.dataset.url, how: e.metaKey || e.ctrlKey ? 'background' : 'here' })
})
days.addEventListener('auxclick', function (e) {
  const row = e.target.closest('.row')
  if (row && e.button === 1) ask('open', { url: row.dataset.url, how: 'background' })
})
days.addEventListener('contextmenu', function (e) {
  const row = e.target.closest('.row')
  if (!row) return
  e.preventDefault()
  ask('menu', { url: row.dataset.url })
})
find.addEventListener('input', function () {
  shown = 200
  draw()
})
clear.addEventListener('click', () => ask('clear'))

// the keys: ⌘F searches; ↑ and ↓ from row to row; Return opens
document.addEventListener('keydown', function (e) {
  if ((e.metaKey || e.ctrlKey) && e.key === 'f') {
    e.preventDefault()
    find.focus()
    find.select()
  } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    const rows = Array.from(days.querySelectorAll('.row'))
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
