/*
The grid of task icons (js/util/taskIcons.js), as Search shows its spaces' icons: six across, four
down, in a small popover under the button that opened it. The current one is marked; picking one, or
Esc, or a click anywhere else closes it. Arrow keys move between icons, Return or Space picks.
*/

const taskIcons = require('util/taskIcons.js')
const popoverMotion = require('util/popoverMotion.js')

let popover = null
let onPick = null
let anchorEl = null
// Esc, and a press outside, reach other things at once (the sheet, the task list): they leave those to
// this popover while it's open and just after it closes
let closedAt = 0

function build () {
  popover = document.createElement('div')
  popover.id = 'task-icon-picker'
  popover.setAttribute('role', 'listbox')
  popover.hidden = true

  taskIcons.list.forEach(function (icon) {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'task-icon-choice'
    button.dataset.icon = icon.id
    button.title = icon.name
    button.setAttribute('role', 'option')
    button.setAttribute('aria-label', icon.name)
    button.innerHTML = taskIcons.svg(icon.id)
    button.addEventListener('click', function (e) {
      e.stopPropagation()
      pick(icon.id)
    })
    popover.appendChild(button)
  })

  popover.addEventListener('keydown', function (e) {
    const buttons = Array.from(popover.children)
    const at = buttons.indexOf(document.activeElement)
    const moves = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -6, ArrowDown: 6 }
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      close(true)
    } else if (moves[e.key] !== undefined && at !== -1) {
      e.preventDefault()
      const next = buttons[Math.min(buttons.length - 1, Math.max(0, at + moves[e.key]))]
      next.focus()
    }
  })

  // a press anywhere else puts it away
  document.addEventListener('mousedown', function (e) {
    if (isOpen() && !popover.contains(e.target) && !(anchorEl && anchorEl.contains(e.target))) {
      close(false)
    }
  }, true)

  document.body.appendChild(popover)
}

function pick (id) {
  const then = onPick
  close(true)
  if (then) {
    then(id)
  }
}

function isOpen () {
  return !!popover && !popover.hidden && popover.dataset.closing !== '1'
}

function close (refocus) {
  if (!isOpen()) {
    return
  }
  closedAt = Date.now()
  popover.dataset.closing = '1'
  popoverMotion.hide(popover).then(function (hidden) {
    // opened again meanwhile: it stays, over the page
    if (!hidden || popover.dataset.closing !== '1') return
    delete popover.dataset.closing
    // back under the page, once nothing else needs the browser above it
    ipc.invoke('lowerBrowserUI', 'picker').then(function () {
      if (popover.hidden) {
        document.body.classList.remove('picker-live')
      }
    })
  })
  onPick = null
  const anchor = anchorEl
  anchorEl = null
  if (anchor) {
    anchor.classList.remove('picking')
    if (refocus) {
      anchor.focus()
    }
  }
}

const iconPicker = {
  // anchor: the button it hangs from; current: the icon now; then(id) with the one picked
  open: function (anchor, current, then) {
    if (!popover) {
      build()
    }
    if (isOpen() && anchorEl === anchor) {
      close(true)
      return
    }
    close(false)
    onPick = then
    anchorEl = anchor
    anchor.classList.add('picking')

    Array.from(popover.children).forEach(function (button) {
      const on = button.dataset.icon === current
      button.classList.toggle('current', on)
      button.setAttribute('aria-selected', on ? 'true' : 'false')
    })

    // it can hang over the page (from the row across the top, say), which is drawn above the browser:
    // the browser goes above the page meanwhile, see-through everywhere but the tabs and this
    // (laid out unseen until it is, or the part over the page would come in late)
    document.body.classList.add('picker-live')
    const raised = ipc.invoke('raiseBrowserUI', 'picker')

    // under the button, its left edges lined up, kept inside the window
    const again = popover.dataset.closing === '1'
    delete popover.dataset.closing
    if (!again) popover.style.visibility = 'hidden'
    popover.hidden = false
    const a = anchor.getBoundingClientRect()
    const width = popover.offsetWidth
    const height = popover.offsetHeight
    const left = Math.max(8, Math.min(a.left - 6, window.innerWidth - width - 8))
    let top = a.bottom + 8
    if (top + height > window.innerHeight - 8) {
      top = Math.max(8, a.top - height - 8)
    }
    popover.style.left = left + 'px'
    popover.style.top = top + 'px'

    const selected = popover.querySelector('.current') || popover.firstChild
    selected.focus()
    if (again) {
      popoverMotion.show(popover)
    } else {
      raised.then(function () {
        if (!isOpen() || anchorEl !== anchor) return
        popover.style.visibility = ''
        popoverMotion.show(popover)
      })
    }
  },
  close: () => close(false),
  isOpen: isOpen,
  // whether an Esc or a press outside now belongs to this popover (it's open, or that just closed it)
  handlesDismiss: () => isOpen() || Date.now() - closedAt < 300
}

module.exports = iconPicker
