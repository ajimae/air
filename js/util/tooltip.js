/*
Mini's own tooltips (main/miniTooltip.js draws them), in place of the system's: every title in the browser UI
is moved to data-tip as it's set, so the system's never shows, and shown in Mini's after the pointer has
rested a moment. Beside a button in a column (into the page side), under it across the top.
*/
const delay = 500
// once one has shown, the next comes at once (moving along a row of buttons), as macOS's do
const warmFor = 900

let timer = null
let shownFor = null
let warmUntil = 0

function adopt (el) {
  const title = el.getAttribute('title')
  if (title) {
    el.dataset.tip = title
    el.removeAttribute('title')
    // a button still has its name for VoiceOver
    if (!el.hasAttribute('aria-label') && !el.textContent.trim()) {
      el.setAttribute('aria-label', title)
    }
    if (shownFor === el) {
      show(el)
    }
  } else if (title === '') {
    el.removeAttribute('title')
    delete el.dataset.tip
  }
}

function sideFor (el) {
  const navbar = document.getElementById('navbar')
  if (navbar && navbar.contains(el) && !document.body.classList.contains('tabs-top')) {
    return document.body.classList.contains('tabs-right') ? 'left' : 'right'
  }
  return 'below'
}

function show (el) {
  const text = el.dataset.tip
  // a button whose own popover is open (the extensions'): the popover says what it is
  if (!text || !el.isConnected || el.classList.contains('open')) {
    hide()
    return
  }
  const r = el.getBoundingClientRect()
  shownFor = el
  ipc.send('tooltipShow', { text, side: sideFor(el), anchor: { x: r.left, y: r.top, width: r.width, height: r.height } })
}

function hide () {
  clearTimeout(timer)
  timer = null
  if (shownFor) {
    shownFor = null
    warmUntil = Date.now() + warmFor
    ipc.send('tooltipHide')
  }
}

function initialize () {
  document.querySelectorAll('[title]').forEach(adopt)
  new MutationObserver(function (records) {
    records.forEach(function (r) {
      if (r.type === 'attributes') {
        adopt(r.target)
      } else {
        r.addedNodes.forEach(function (n) {
          if (n.nodeType !== 1) return
          if (n.hasAttribute('title')) adopt(n)
          n.querySelectorAll && n.querySelectorAll('[title]').forEach(adopt)
        })
      }
    })
  }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['title'] })

  document.addEventListener('mouseover', function (e) {
    const el = e.target.closest && e.target.closest('[data-tip]')
    if (el === shownFor) return
    if (!el) {
      hide()
      return
    }
    const wasShown = !!shownFor
    hide()
    timer = setTimeout(() => show(el), wasShown || Date.now() < warmUntil ? 0 : delay)
  }, true)
  document.addEventListener('mouseleave', hide)
  window.addEventListener('blur', hide)
  // a press, a key, a scroll or the tabs moving: away it goes
  document.addEventListener('mousedown', hide, true)
  document.addEventListener('keydown', hide, true)
  document.addEventListener('wheel', hide, { capture: true, passive: true })
  document.addEventListener('scroll', hide, true)
}

module.exports = { initialize }
