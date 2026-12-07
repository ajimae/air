/*
The Downloads page: every download kept (js/downloadManager.js), newest first, under the day it started,
each with its file's icon, its name and a line under it (how much of how much has come and about how long
is left while it comes in; its size and its site once done; Failed; Moved or deleted when the file is no
longer where it was saved). At its end, a stop in its own ring while it comes in, or a magnifier that shows
it in the Finder. A click opens a finished file, it can be dragged out, and a right-click has Open, Show in
Finder, Copy Address and Remove From List. Typing in the field finds downloads by name or site. Clear
List takes away all but those still coming in. What it shows is asked of the browser UI (js/miniPages.js),
and drawn again as the downloads change.
*/

const list = document.getElementById('list')
const find = document.getElementById('find')
const count = document.getElementById('count')

const RING = 2 * Math.PI * 9.25
const FILE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 2.5H8C6.3 2.5 5 3.8 5 5.5V18.5C5 20.2 6.3 21.5 8 21.5H16C17.7 21.5 19 20.2 19 18.5V7.5L14 2.5Z"/><path d="M14 2.5V7.5H19"/></svg>'
const MAGNIFIER = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16L20 20"/></svg>'
const STOP_RING = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle class="ring-track" cx="12" cy="12" r="9.25"/><circle class="ring-fill" cx="12" cy="12" r="9.25" stroke-dasharray="' + RING.toFixed(2) + '"/><rect class="stop-mark" x="9.5" y="9.5" width="5" height="5" rx="1"/></svg>'

let all = []
const icons = {} // path -> data URL, or null (asked, none)
const rows = {} // path -> row, kept so a download coming in only has its line and ring changed

function sizeString (bytes) {
  const prefixes = ['B', 'KB', 'MB', 'GB', 'TB', 'PB']
  let size = bytes || 0
  let i = 0
  while (size > 900) { size /= 1024; i++ }
  return (Math.round(size * 10) / 10) + ' ' + prefixes[i]
}
function timeLeftString (seconds) {
  if (!isFinite(seconds) || seconds <= 0) return ''
  if (seconds < 60) return l('downloadSecondsLeft').replace('%n', Math.max(1, Math.round(seconds)))
  if (seconds < 3600) return l('downloadMinutesLeft').replace('%n', Math.round(seconds / 60))
  return l('downloadHoursLeft').replace('%n', Math.round(seconds / 3600))
}

function lineFor (d) {
  if (d.status === 'progressing') {
    const total = d.size && d.size.total
    const got = sizeString(d.size && d.size.received)
    const left = total && d.rate > 0 ? timeLeftString((total - d.size.received) / d.rate) : ''
    return total ? l('downloadProgress').replace('%r', got).replace('%t', sizeString(total)) + (left ? ' · ' + left : '') : got
  }
  if (d.status === 'completed') {
    if (!d.exists) return l('downloadMissing')
    const site = hostOf(d.url)
    return sizeString(d.size && (d.size.total || d.size.received)) + (site ? ' · ' + site : '')
  }
  return l('downloadStateFailed')
}

function makeRow (d) {
  const row = document.createElement('div')
  row.className = 'row download'
  row.tabIndex = -1
  row.draggable = true
  row.setAttribute('role', 'listitem')
  row.dataset.path = d.path
  row.innerHTML = '<span class="file"></span><span class="words"><span class="name"></span><span class="line"></span></span><button class="action" tabindex="-1"></button>'
  rows[d.path] = row
  return row
}

function fillRow (row, d) {
  row.classList.toggle('done', d.status === 'completed' && d.exists)
  row.classList.toggle('failed', d.status === 'interrupted')
  row.classList.toggle('missing', d.status === 'completed' && !d.exists)
  row.title = d.name || ''
  row.querySelector('.name').textContent = d.name || ''
  row.querySelector('.line').textContent = lineFor(d)
  const file = row.querySelector('.file')
  if (icons[d.path] && !file.querySelector('img')) {
    const img = document.createElement('img')
    img.src = icons[d.path]
    img.alt = ''
    file.replaceChildren(img)
  } else if (!icons[d.path] && !file.firstChild) {
    file.innerHTML = FILE
  }
  const action = row.querySelector('.action')
  const kind = d.status === 'progressing' ? 'stop' : (d.status === 'completed' && d.exists ? 'reveal' : 'none')
  if (action.dataset.kind !== kind) {
    action.dataset.kind = kind
    action.innerHTML = kind === 'stop' ? STOP_RING : kind === 'reveal' ? MAGNIFIER : ''
    action.setAttribute('aria-label', kind === 'stop' ? l('downloadStop') : kind === 'reveal' ? l('downloadShowInFinder') : '')
  }
  if (kind === 'stop') {
    const total = d.size && d.size.total
    action.classList.toggle('indeterminate', !total)
    const fraction = total ? Math.min(1, d.size.received / total) : 0
    action.querySelector('.ring-fill').style.strokeDashoffset = (RING * (1 - fraction)).toFixed(2)
  }
}

function draw () {
  const words = find.value.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const found = words.length ? all.filter(d => words.every(w => ((d.name || '') + ' ' + (d.url || '')).toLowerCase().includes(w))) : all
  const frag = document.createDocumentFragment()
  let day = null
  found.forEach(function (d) {
    const label = dayLabel(d.startedAt || d.finishedAt || Date.now())
    if (label !== day) {
      day = label
      const head = document.createElement('div')
      head.className = 'day'
      head.textContent = label
      frag.appendChild(head)
    }
    const row = rows[d.path] || makeRow(d)
    fillRow(row, d)
    frag.appendChild(row)
  })
  if (!found.length) {
    const empty = document.createElement('div')
    empty.className = 'empty'
    const strong = document.createElement('strong')
    strong.textContent = words.length ? l('historyNothingFound') : l('downloadsEmpty')
    empty.appendChild(strong)
    if (!words.length) empty.append(l('downloadsEmptySub'))
    frag.appendChild(empty)
  }
  list.replaceChildren(frag)
  count.textContent = all.length === 1 ? l('downloadsCountOne') : l('downloadsCount').replace('%n', all.length.toLocaleString())
  document.getElementById('clear').disabled = !all.some(d => d.status !== 'progressing')
  // the files' own icons, once they're done
  all.filter(d => d.status === 'completed' && d.exists && !(d.path in icons)).slice(0, 40).forEach(function (d) {
    icons[d.path] = null
    ask('icon', { path: d.path }).then(function (url) {
      if (!url) return
      icons[d.path] = url
      if (rows[d.path]) { rows[d.path].querySelector('.file').replaceChildren(); fillRow(rows[d.path], d) }
    }).catch(() => {})
  })
}

async function load () {
  all = await ask('list')
  Object.keys(rows).forEach(p => { if (!all.some(d => d.path === p)) delete rows[p] })
  draw()
}

const byPath = path => all.find(d => d.path === path)
list.addEventListener('click', function (e) {
  const row = e.target.closest('.download')
  if (!row) return
  const d = byPath(row.dataset.path)
  if (!d) return
  if (e.target.closest('.action')) {
    if (d.status === 'progressing') ask('stop', { path: d.path })
    else if (d.status === 'completed' && d.exists) ask('reveal', { path: d.path })
    return
  }
  if (d.status === 'completed' && d.exists) ask('open', { path: d.path })
})
list.addEventListener('dragstart', function (e) {
  const row = e.target.closest('.download')
  e.preventDefault()
  const d = row && byPath(row.dataset.path)
  if (d && d.status === 'completed' && d.exists) ask('drag', { path: d.path })
})
list.addEventListener('contextmenu', function (e) {
  const row = e.target.closest('.download')
  if (!row) return
  e.preventDefault()
  const d = byPath(row.dataset.path)
  if (d) ask('menu', { path: d.path, url: d.url, status: d.status, exists: d.exists })
})
find.addEventListener('input', draw)
document.getElementById('clear').addEventListener('click', () => ask('clear'))

document.addEventListener('keydown', function (e) {
  if ((e.metaKey || e.ctrlKey) && e.key === 'f') {
    e.preventDefault()
    find.focus()
    find.select()
  } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    const all = Array.from(list.querySelectorAll('.download'))
    if (!all.length) return
    e.preventDefault()
    const at = all.indexOf(document.activeElement)
    const next = all[at === -1 ? 0 : Math.max(0, Math.min(all.length - 1, at + (e.key === 'ArrowDown' ? 1 : -1)))]
    next.focus()
    next.scrollIntoView({ block: 'nearest' })
  } else if (e.key === 'Enter' && document.activeElement && document.activeElement.dataset.path) {
    const d = byPath(document.activeElement.dataset.path)
    if (d && d.status === 'completed' && d.exists) ask('open', { path: d.path })
  }
})

onPageEvent(event => { if (event === 'changed') load() })
document.addEventListener('visibilitychange', () => { if (!document.hidden) load() })

document.querySelectorAll('[data-string]').forEach(el => { el.textContent = l(el.getAttribute('data-string')) })
find.placeholder = l('downloadsFind')
load()
