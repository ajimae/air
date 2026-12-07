/*
Every rounded corner in Mini's own UI drawn as Apple draws them (Search, a native app, uses continuous corners
throughout): the curve starts further along each side and eases into the corner, rather than a circle's
quarter meeting a straight edge. css/squircle.css explains the numbers: corner-shape: superellipse(1.4) at
1.25 times the radius traces Apple's curve, so a corner meant as 7px is drawn as 8.75px of superellipse and
looks the same size, only smoother.

Rather than each rule saying so, Mini's stylesheets are read once at start and every rule that rounds its
corners gets the continuous shape, its radius scaled to match. Left as they are: circles and pills (a
percentage, or 999px; these say round, so another rule can't change them), corners of 3px or less (too small for the difference to show), and rules that already
choose their own shape (css/squircle.css, the extensions popover). A rule that only inherits its radius
(a tab's ground) gets the shape too, since corner-shape isn't inherited.
*/
const SHAPE = 'superellipse(1.4)'
const SCALE = 1.25
const CORNERS = ['border-top-left-radius', 'border-top-right-radius', 'border-bottom-right-radius', 'border-bottom-left-radius']

// one corner's value ("7px", or "7px 5px"), scaled; null if it's one to leave alone
function scaled (value) {
  const parts = value.trim().split(/\s+/)
  let changed = false
  const out = []
  for (const part of parts) {
    const m = /^(\d*\.?\d+)px$/.exec(part)
    if (!m) {
      if (part === '0' || part === '0px') {
        out.push(part)
        continue
      }
      return null // a percentage, a calc(), a variable: left to itself
    }
    const px = parseFloat(m[1])
    if (px >= 999) return null // a pill
    if (px > 0 && px <= 3) return null
    out.push(px === 0 ? '0' : +(px * SCALE).toFixed(2) + 'px')
    if (px > 0) changed = true
  }
  return changed ? out.join(' ') : ''
}

function shapeRule (rule) {
  const style = rule.style
  if (!style || style.getPropertyValue('corner-shape')) return
  const values = CORNERS.map(c => style.getPropertyValue(c))
  if (values.every(v => !v)) return
  if (values.every(v => !v || v === 'inherit')) {
    style.setProperty('corner-shape', SHAPE)
    return
  }
  const next = values.map(v => (v ? scaled(v) : ''))
  // all or nothing: one corner left round beside three continuous ones would look like a mistake. A circle
  // or a pill says so, so that a shaped rule also matching the same element (a close button that's also a
  // tab's icon) can't make it squarish
  if (next.some((v, i) => values[i] && v === null)) {
    if (values.some(v => /%|\b9{3,}px/.test(v))) style.setProperty('corner-shape', 'round')
    return
  }
  if (next.every(v => !v)) return
  CORNERS.forEach(function (corner, i) {
    if (next[i]) {
      style.setProperty(corner, next[i], style.getPropertyPriority(corner))
    }
  })
  style.setProperty('corner-shape', SHAPE)
}

function walk (rules) {
  for (const rule of Array.from(rules)) {
    if (rule.cssRules && rule.cssRules.length && !rule.style) {
      walk(rule.cssRules) // @media, @supports
    } else {
      shapeRule(rule)
      if (rule.cssRules && rule.cssRules.length) walk(rule.cssRules) // nested rules
    }
  }
}

module.exports = {
  apply: function (doc = document) {
    if (!window.CSS || !CSS.supports('corner-shape', SHAPE)) return
    for (const sheet of Array.from(doc.styleSheets)) {
      let rules
      try { rules = sheet.cssRules } catch (e) { continue } // another origin's
      if (rules) walk(rules)
    }
  }
}
