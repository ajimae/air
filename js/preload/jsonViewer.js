/*
JSON, shown in Mini's look instead of Chromium's plain text with a "Pretty print" box: a tree with soft
colours, where objects and arrays open and close, a Pretty / Raw switch and Copy at the top, following
light and dark. The raw text is the page's own, kept as it came.

Only for a page that is JSON through and through (a JSON response, in the tab itself, whose text parses).
Big ones open with only their first level showing, and draw the rest as it's opened, so they stay quick.
The styles go in through a constructed stylesheet, which a page's Content-Security-Policy doesn't block.
*/

(function () {
  if (window.top !== window) {
    return
  }
  var type = document.contentType || ''
  if (!/^(application|text)\/([a-z.+-]*\+)?json$/i.test(type)) {
    return
  }

  // past this size the text is shown as it is: a tree that big would take long to draw
  var maxTreeSize = 10 * 1024 * 1024
  // up to this size everything opens at once; past it only the first level does
  var openAllSize = 256 * 1024

  var css = `
:root {
  color-scheme: light dark;
  --ground: #ffffff;
  --ink: #171717;
  --muted: #737373;
  --faint: #b5b5b5;
  --hairline: #e9e9e9;
  --tile: rgba(0, 0, 0, 0.055);
  --hover: rgba(0, 0, 0, 0.042);
  --key: #1c1c1c;
  --string: #2f7a52;
  --number: #2b5fb4;
  --literal: #b1561c;
  --punct: #a3a3a3;
}
@media (prefers-color-scheme: dark) {
  :root {
    --ground: #1c1c1c;
    --ink: #ececec;
    --muted: #949494;
    --faint: #5c5c5c;
    --hairline: #2e2e2e;
    --tile: rgba(255, 255, 255, 0.08);
    --hover: rgba(255, 255, 255, 0.06);
    --key: #e8e8e8;
    --string: #7cc79b;
    --number: #82aef0;
    --literal: #e6a06b;
    --punct: #6b6b6b;
  }
}
html, body {
  margin: 0;
  background: var(--ground);
  color: var(--ink);
}
body > pre, .json-formatter-container {
  display: none !important;
}
body.mini-json-raw > pre {
  display: block !important;
  margin: 0;
  padding: 16px 24px 40px;
  font: 12.5px/1.6 ui-monospace, "SF Mono", Menlo, monospace;
  white-space: pre-wrap;
  word-break: break-all;
  color: var(--ink);
}
body.mini-json-raw .mini-json-tree {
  display: none;
}
.mini-json-bar {
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 10px;
  height: 44px;
  padding: 0 16px 0 24px;
  background: var(--ground);
  border-bottom: 1px solid var(--hairline);
  font: 13px -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif;
}
.mini-json-title {
  font-weight: 600;
}
.mini-json-size {
  color: var(--muted);
}
.mini-json-spacer {
  flex: 1;
}
.mini-json-segments {
  position: relative;
  display: flex;
  padding: 2px;
  border-radius: 8px;
  background: var(--tile);
}
/* one highlight, sliding to Pretty or Raw */
.mini-json-thumb {
  position: absolute;
  top: 2px;
  bottom: 2px;
  left: 2px;
  width: calc(50% - 2px);
  border-radius: 6px;
  background: var(--ground);
  box-shadow: 0 0 0 0.5px rgba(0, 0, 0, 0.08), 0 1px 3px rgba(0, 0, 0, 0.1);
  transition: transform 0.26s cubic-bezier(0.3, 0.7, 0.2, 1.05);
}
.mini-json-segments.second .mini-json-thumb {
  transform: translateX(100%);
}
@media (prefers-color-scheme: dark) {
  .mini-json-thumb {
    background: rgba(255, 255, 255, 0.14);
  }
}
@media (prefers-reduced-motion: reduce) {
  .mini-json-thumb {
    transition: none;
  }
}
.mini-json-segments button, .mini-json-copy {
  position: relative;
  min-width: 56px;
  height: 24px;
  padding: 0 12px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--muted);
  font: inherit;
  font-size: 12.5px;
  cursor: default;
  outline: none;
}
.mini-json-segments button {
  flex: 1;
  transition: color 0.2s;
}
.mini-json-segments button.selected {
  color: var(--ink);
}
.mini-json-segments button:active, .mini-json-copy:active {
  transform: scale(0.97);
}
.mini-json-copy {
  background: var(--tile);
  color: var(--ink);
  height: 28px;
  border-radius: 8px;
}
.mini-json-copy:hover, .mini-json-segments button:not(.selected):hover {
  color: var(--ink);
}
.mini-json-tree {
  padding: 14px 24px 40px;
  font: 12.5px/1.65 ui-monospace, "SF Mono", Menlo, monospace;
  color: var(--ink);
}
.mini-json-node {
  padding-left: 18px;
}
.mini-json-line {
  position: relative;
  white-space: pre-wrap;
  word-break: break-word;
}
.mini-json-toggle {
  position: absolute;
  left: -16px;
  top: 0.35em;
  width: 12px;
  height: 12px;
  padding: 0;
  border: none;
  border-radius: 3px;
  background: transparent;
  color: var(--faint);
  cursor: default;
}
.mini-json-toggle:hover {
  color: var(--ink);
  background: var(--hover);
}
.mini-json-toggle svg {
  display: block;
  width: 12px;
  height: 12px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2.7;
  stroke-linecap: round;
  stroke-linejoin: round;
  transition: transform 0.12s;
}
.mini-json-closed > .mini-json-line > .mini-json-toggle svg {
  transform: rotate(-90deg);
}
.mini-json-closed > .mini-json-children,
.mini-json-closed > .mini-json-end {
  display: none;
}
.mini-json-summary {
  display: none;
  color: var(--muted);
}
.mini-json-closed > .mini-json-line > .mini-json-summary {
  display: inline;
}
.mini-json-key { color: var(--key); font-weight: 500; }
.mini-json-string { color: var(--string); }
.mini-json-number { color: var(--number); }
.mini-json-literal { color: var(--literal); }
.mini-json-punct { color: var(--punct); }
.mini-json-string a { color: inherit; text-decoration: underline; text-decoration-color: var(--faint); }
`

  function el (tag, className, text) {
    var e = document.createElement(tag)
    if (className) e.className = className
    if (text !== undefined) e.textContent = text
    return e
  }

  function sizeText (bytes) {
    if (bytes < 1024) return bytes + ' B'
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
    return (bytes / 1024 / 1024).toFixed(1) + ' MB'
  }

  var chevron = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9C18 9 13.58 15 12 15C10.42 15 6 9 6 9"/></svg>'

  function valueEl (value) {
    if (value === null) return el('span', 'mini-json-literal', 'null')
    if (typeof value === 'boolean') return el('span', 'mini-json-literal', String(value))
    if (typeof value === 'number') return el('span', 'mini-json-number', String(value))
    var s = el('span', 'mini-json-string')
    var quoted = JSON.stringify(value)
    // a web address in a string can be followed
    if (/^https?:\/\/\S+$/.test(value)) {
      s.append('"')
      var a = el('a', null, quoted.slice(1, -1))
      a.href = value
      s.append(a, '"')
    } else {
      s.textContent = quoted
    }
    return s
  }

  // one value, with its key if it has one; objects and arrays open and close
  function nodeEl (key, value, isLast, depth, openAll) {
    var comma = isLast ? '' : ','
    var isContainer = value !== null && typeof value === 'object'
    var node = el('div', 'mini-json-node')
    var line = el('div', 'mini-json-line')
    node.appendChild(line)

    if (key !== null) {
      line.append(el('span', 'mini-json-key', JSON.stringify(key)), el('span', 'mini-json-punct', ': '))
    }

    if (!isContainer) {
      line.append(valueEl(value), el('span', 'mini-json-punct', comma))
      return node
    }

    var isArray = Array.isArray(value)
    var keys = isArray ? null : Object.keys(value)
    var count = isArray ? value.length : keys.length
    var open = isArray ? '[' : '{'
    var close = isArray ? ']' : '}'

    if (count === 0) {
      line.append(el('span', 'mini-json-punct', open + close + comma))
      return node
    }

    var toggle = el('button', 'mini-json-toggle')
    toggle.innerHTML = chevron
    toggle.setAttribute('aria-label', 'Open or close')
    line.prepend(toggle)
    line.append(el('span', 'mini-json-punct', open))
    var summary = el('span', 'mini-json-summary', ' … ' + count + (isArray ? (count === 1 ? ' item ' : ' items ') : (count === 1 ? ' key ' : ' keys ')) + close + comma)
    line.append(summary)

    var children = el('div', 'mini-json-children')
    var end = el('div', 'mini-json-end')
    end.append(el('span', 'mini-json-punct', close + comma))
    node.append(children, end)

    var drawn = false
    function draw () {
      if (drawn) return
      drawn = true
      var frag = document.createDocumentFragment()
      for (var i = 0; i < count; i++) {
        var k = isArray ? null : keys[i]
        frag.appendChild(nodeEl(k, isArray ? value[i] : value[k], i === count - 1, depth + 1, openAll))
      }
      children.appendChild(frag)
    }

    var startOpen = openAll || depth < 1
    if (startOpen) {
      draw()
    } else {
      node.classList.add('mini-json-closed')
    }
    toggle.addEventListener('click', function () {
      draw()
      node.classList.toggle('mini-json-closed')
    })
    return node
  }

  function build () {
    var pre = document.body && document.body.querySelector(':scope > pre')
    if (!pre) return
    var raw = pre.textContent
    var data
    try {
      data = JSON.parse(raw)
    } catch (e) {
      return // not JSON after all: left as it is
    }

    var sheet = new CSSStyleSheet()
    sheet.replaceSync(css)
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]

    var bar = el('div', 'mini-json-bar')
    var segments = el('div', 'mini-json-segments')
    var pretty = el('button', 'selected', 'Pretty')
    var rawButton = el('button', null, 'Raw')
    segments.append(el('span', 'mini-json-thumb'), pretty, rawButton)
    var copy = el('button', 'mini-json-copy', 'Copy')
    bar.append(el('span', 'mini-json-title', 'JSON'), el('span', 'mini-json-size', sizeText(new Blob([raw]).size)), el('span', 'mini-json-spacer'), segments, copy)

    function show (asRaw) {
      document.body.classList.toggle('mini-json-raw', asRaw)
      pretty.classList.toggle('selected', !asRaw)
      rawButton.classList.toggle('selected', asRaw)
      segments.classList.toggle('second', asRaw)
    }
    pretty.addEventListener('click', function () { show(false) })
    rawButton.addEventListener('click', function () { show(true) })
    copy.addEventListener('click', function () {
      navigator.clipboard.writeText(raw).then(function () {
        copy.textContent = 'Copied'
        setTimeout(function () { copy.textContent = 'Copy' }, 1200)
      }, function () {})
    })

    document.body.prepend(bar)
    if (raw.length > maxTreeSize) {
      show(true)
      pretty.disabled = true
      return
    }
    var tree = el('div', 'mini-json-tree')
    tree.appendChild(nodeEl(null, data, true, 0, raw.length <= openAllSize))
    document.body.insertBefore(tree, bar.nextSibling)
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', build, { once: true })
  } else {
    build()
  }
})()
