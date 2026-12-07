/*
Settings' tooltips (the ⓘ beside a setting, a shortcut's keys...), in Mini's design system as the browser's
own buttons have them (js/util/tooltip.js): each title is moved aside as it's set, so the system's never
shows, and drawn here after the pointer rests a moment, under what it belongs to.
*/
(function () {
  const tip = document.createElement('div')
  tip.id = 'mini-tip'
  tip.setAttribute('role', 'tooltip')
  document.body.appendChild(tip)
  let timer = null
  let shownFor = null
  let warmUntil = 0

  function adopt (el) {
    const title = el.getAttribute('title')
    if (title === null) return
    el.removeAttribute('title')
    if (title) {
      el.dataset.tip = title
      if (!el.hasAttribute('aria-label') && !el.textContent.trim()) el.setAttribute('aria-label', title)
      if (shownFor === el) show(el)
    } else {
      delete el.dataset.tip
    }
  }
  function show (el) {
    if (!el.dataset.tip || !el.isConnected) return hide()
    shownFor = el
    tip.textContent = el.dataset.tip
    tip.classList.remove('shown')
    const r = el.getBoundingClientRect()
    const w = tip.offsetWidth
    const h = tip.offsetHeight
    let top = r.bottom + 6
    if (top + h > window.innerHeight - 6) top = r.top - h - 6
    tip.style.left = Math.max(6, Math.min(r.left + r.width / 2 - w / 2, window.innerWidth - w - 6)) + 'px'
    tip.style.top = Math.max(6, top) + 'px'
    requestAnimationFrame(() => tip.classList.add('shown'))
  }
  function hide () {
    clearTimeout(timer)
    if (shownFor) {
      shownFor = null
      warmUntil = Date.now() + 900
      tip.classList.remove('shown')
    }
  }
  document.querySelectorAll('[title]').forEach(adopt)
  new MutationObserver(function (records) {
    records.forEach(function (r) {
      if (r.type === 'attributes') return adopt(r.target)
      r.addedNodes.forEach(function (n) {
        if (n.nodeType !== 1) return
        if (n.hasAttribute('title')) adopt(n)
        n.querySelectorAll('[title]').forEach(adopt)
      })
    })
  }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['title'] })

  document.addEventListener('mouseover', function (e) {
    const el = e.target.closest && e.target.closest('[data-tip]')
    if (el === shownFor) return
    const wasShown = !!shownFor
    hide()
    if (el) timer = setTimeout(() => show(el), wasShown || Date.now() < warmUntil ? 0 : 500)
  })
  document.addEventListener('mousedown', hide, true)
  document.addEventListener('keydown', hide, true)
  document.addEventListener('scroll', hide, true)
  window.addEventListener('blur', hide)
})()
