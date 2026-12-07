/*
How Mini's popovers come and go (the bookmarks', the extensions'), as an NSPopover does in Search: in, a
fade with a slight growth out of its arrow, quick and settling gently; away, a shorter fade. Both on the
compositor only (opacity and transform, the layer kept meanwhile with will-change), so nothing is laid out
or painted again while they move.

  popoverMotion.show(el) - el already placed and showing; it fades in
  popoverMotion.hide(el) -> Promise of true once it's hidden (el.hidden), or false if it was shown again first

A hide that's still running when the popover is shown again is undone where it is, so it never jumps; and
the faded-out popover is hidden before its fade is let go, so it never shows again for a frame at the end.
*/

const motion = require('util/motion.js')

const running = new WeakMap() // el -> its animation

function stop (el) {
  const a = running.get(el)
  if (a) {
    running.delete(el)
    a.cancel()
  }
}

function settle (el, a) {
  if (running.get(el) === a) running.delete(el)
  el.style.willChange = ''
}

module.exports = {
  show: function (el) {
    // from wherever a hide had got to
    const from = Number(getComputedStyle(el).opacity)
    stop(el)
    el.hidden = false
    if (motion.reduced()) {
      return
    }
    el.style.willChange = 'opacity, transform'
    const start = from < 1 && from > 0 ? from : 0
    const a = el.animate([
      { opacity: start, transform: 'scale(' + (0.94 + 0.06 * start) + ')' },
      { opacity: 1, transform: 'none' }
    ], { duration: 240, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' })
    running.set(el, a)
    a.finished.then(() => settle(el, a), () => {})
  },
  hide: function (el) {
    if (el.hidden) {
      return Promise.resolve(true)
    }
    // from wherever a show had got to
    const from = Number(getComputedStyle(el).opacity)
    stop(el)
    if (motion.reduced()) {
      el.hidden = true
      return Promise.resolve(true)
    }
    el.style.willChange = 'opacity, transform'
    const a = el.animate([
      { opacity: from > 0 ? from : 1, transform: 'none' },
      { opacity: 0, transform: 'scale(0.98)' }
    ], { duration: Math.round(150 * (from > 0 ? from : 1)), easing: 'cubic-bezier(0.4, 0, 0.6, 1)', fill: 'forwards' })
    running.set(el, a)
    return a.finished.then(function () {
      // hidden first, then the fade let go: never a frame of it back at full strength
      el.hidden = true
      settle(el, a)
      a.cancel()
      return true
    }, () => false)
  }
}
