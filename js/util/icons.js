/*
Mini's icons: Hugeicons' Stroke Rounded set on its 24px grid (js/util/iconDrawings.js), as on hugeicons.com:
smooth, rounded, sharp. Styled by css/listItem.css and css/tabEditor.css (.fine-icon): stroke is
currentColor, with round caps and joins.

icons.svg(name) gives the markup for one; icons.forCarbon(name) gives the one standing in for an
icon-font name (carbon:folder), or null where there isn't one, so callers can fall back to the font
(which draws the same icons: ext/icons/iconfont.css).
*/

const drawings = require('util/iconDrawings.js')

// the icon-font names used across the browser, and the fine icon standing in for each
const carbon = {
  'carbon:search': 'search',
  'carbon:star': 'star',
  'carbon:star-filled': 'star',
  'carbon:security': 'shieldCheck',
  'carbon:manage-protection': 'shield',
  'carbon:unlocked': 'shieldOff',
  'carbon:arrow-left': 'arrowLeft',
  'carbon:arrow-right': 'arrowRight',
  'carbon:arrow-up-right': 'arrowUpRight',
  'carbon:chevron-right': 'chevronRight',
  'carbon:chevron-down': 'chevronDown',
  'carbon:code': 'code',
  'carbon:terminal': 'terminal',
  'carbon:settings': 'settings',
  'carbon:camera': 'camera',
  'carbon:trash-can': 'trash',
  'carbon:folder': 'folder',
  'carbon:folder-move-to': 'folderMove',
  'carbon:folder-add': 'folderAdd',
  'carbon:folder-off': 'folderClose',
  'carbon:edit': 'edit',
  'carbon:document-import': 'import',
  'carbon:document-export': 'export',
  'carbon:bookmark': 'bookmark',
  'carbon:bookmark-add': 'bookmarkAdd',
  'carbon:time': 'clock',
  'carbon:recently-viewed': 'history',
  'carbon:earth': 'globe',
  'carbon:earth-filled': 'globe',
  'carbon:wikis': 'globe',
  'carbon:warning-alt': 'warning',
  'carbon:renew': 'reload',
  'carbon:redo': 'redo',
  'carbon:close': 'close',
  'carbon:checkmark': 'check',
  'carbon:add': 'plus',
  'carbon:download': 'download',
  'carbon:upload': 'upload',
  'carbon:image': 'image',
  'carbon:notebook': 'reader',
  'carbon:view-off': 'eyeOff',
  'carbon:overflow-menu-horizontal': 'more'
}

function svg (name) {
  if (!drawings[name]) {
    return null
  }
  return '<svg class="fine-icon" viewBox="0 0 24 24" aria-hidden="true">' + drawings[name] + '</svg>'
}

// the same, bare: for a control whose own CSS sizes and strokes it
function plain (name) {
  return drawings[name] ? '<svg viewBox="0 0 24 24" aria-hidden="true">' + drawings[name] + '</svg>' : null
}

function forCarbon (carbonName) {
  return carbon[carbonName] ? svg(carbon[carbonName]) : null
}

// an icon's drawing alone, to draw elsewhere (a native menu's icon: js/util/menuIcon.js)
function drawing (name) {
  return drawings[name] || null
}

module.exports = { svg, plain, forCarbon, drawing }
