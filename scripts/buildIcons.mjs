/*
Builds Mini's icons from Hugeicons' free Stroke Rounded set (MIT): js/util/iconDrawings.js, and
ext/icons/iconfont.css, which draws the old icon font's names (class "i carbon:x") with them.

  curl -sL https://registry.npmjs.org/@hugeicons/core-free-icons/-/core-free-icons-VERSION.tgz | tar xz
  bun scripts/buildIcons.mjs package

To add or change an icon: its Hugeicons name (as on hugeicons.com, without "Icon") in pick below.
*/
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const MINI = path.join(path.dirname(fileURLToPath(import.meta.url)), '..') + '/'
const DIR = path.join(process.argv[2] || 'package', 'dist', 'esm')
const kebab = s => s.replace(/[A-Z]/g, c => '-' + c.toLowerCase())
const keepAttrs = new Set(['d', 'cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'width', 'height', 'points', 'transform', 'opacity', 'fillRule', 'clipRule'])
// a Hugeicons icon file read as text (never run): its SVG inner markup, stroke settings left to the
// surrounding <svg>'s CSS; only what differs (fill, opacity) stays on an element
function inner (name) {
  const src = fs.readFileSync(path.join(DIR, name + 'Icon.js'), 'utf8')
  const out = []
  const re = /\["(\w+)",\s*\{([^}]*)\}\]/g
  let m
  while ((m = re.exec(src))) {
    const tag = m[1]
    if (!/^(path|circle|rect|line|ellipse|polyline|polygon)$/.test(tag)) throw new Error(name + ': unexpected ' + tag)
    const attrs = {}
    const ar = /(\w+):\s*"([^"]*)"/g
    let a
    while ((a = ar.exec(m[2]))) attrs[a[1]] = a[2]
    let s = '<' + tag
    for (const [k, v] of Object.entries(attrs)) {
      if (!/^[-\w .,#%()]*$/.test(v)) throw new Error(name + ': odd value ' + v)
      if (keepAttrs.has(k)) s += ' ' + kebab(k) + '="' + v + '"'
    }
    // filled parts (a dot) stay filled; stroked ones take the svg's stroke
    if (attrs.fill && attrs.fill !== 'none') s += ' fill="currentColor"'
    if (attrs.stroke === undefined && attrs.fill && attrs.fill !== 'none') s += ' stroke="none"'
    if (attrs.strokeWidth && attrs.strokeWidth !== '1.5') s += ' stroke-width="' + attrs.strokeWidth + '"'
    out.push(s + '/>')
  }
  if (!out.length) throw new Error('no shapes in ' + name)
  return out.join('')
}
// Mini's name -> Hugeicons' name
const pick = {
  // js/util/icons.js
  search: 'Search01',
  star: 'Star',
  shield: 'Shield01',
  shieldCheck: 'ShieldCheck',
  shieldOff: 'ShieldOff',
  arrowLeft: 'ArrowLeft02',
  arrowRight: 'ArrowRight02',
  arrowUpRight: 'ArrowUpRight01',
  chevronLeft: 'ArrowLeft01',
  chevronRight: 'ArrowRight01',
  chevronDown: 'ArrowDown01',
  chevronUp: 'ArrowUp01',
  code: 'SourceCode',
  terminal: 'ComputerTerminal01',
  settings: 'FilterHorizontal',
  camera: 'Camera01',
  trash: 'Delete02',
  folder: 'Folder01',
  folderMove: 'FolderExport',
  folderAdd: 'FolderAdd',
  folderClose: 'FolderRemove',
  edit: 'Edit02',
  import: 'FileImport',
  export: 'FileExport',
  bookmark: 'Bookmark01',
  bookmarkAdd: 'BookmarkAdd02',
  clock: 'Clock01',
  history: 'History',
  globe: 'Globe02',
  warning: 'Alert02',
  reload: 'Refresh01',
  redo: 'Redo02',
  close: 'Cancel01',
  check: 'Tick02',
  plus: 'PlusSign',
  download: 'Download01',
  upload: 'Upload01',
  image: 'Image01',
  reader: 'BookOpen01',
  microphone: 'Mic01',
  camera2: 'Video01',
  location: 'Location01',
  bell: 'Notification01',
  cursor: 'Cursor01',
  speaker: 'VolumeHigh',
  speakerMuted: 'VolumeMute02',
  eye: 'View',
  eyeOff: 'ViewOffSlash',
  key: 'Key01',
  more: 'MoreHorizontal',
  unlock: 'SquareUnlock02',
  screen: 'Computer',
  // the browser's own controls
  puzzle: 'Puzzle',
  store: 'Store01',
  split: 'LayoutTwoColumn',
  unsplit: 'Logout01',
  // the rest of the icon font's names
  apps: 'DashboardSquare01',
  browser: 'Browser',
  arrowsHorizontal: 'ArrowHorizontal',
  chat: 'BubbleChat',
  checkCircle: 'CheckmarkCircle02',
  sort: 'UnfoldMore',
  contrast: 'Contrast',
  copy: 'Copy01',
  fork: 'GitFork',
  document: 'File02',
  documentDownload: 'FileDownload',
  info: 'InformationCircle',
  keyboard: 'Keyboard',
  link: 'Link04',
  list: 'LeftToRightListBullet',
  network: 'Network',
  newTab: 'AddSquare',
  panelLeft: 'SidebarLeft',
  panelTop: 'SidebarTop',
  paint: 'PaintBoard',
  password: 'LockPassword',
  play: 'Play',
  power: 'Power',
  restart: 'Refresh04',
  translate: 'Translate',
  languages: 'Languages',
  user: 'UserAccount',
  // task icons (js/util/taskIcons.js)
  'task:briefcase': 'Briefcase01',
  'task:building': 'Building03',
  'task:desktop': 'Computer',
  'task:laptop': 'Laptop',
  'task:code': 'SourceCode',
  'task:terminal': 'ComputerTerminal01',
  'task:sparkles': 'Sparkles',
  'task:brain': 'Brain02',
  'task:lightbulb': 'Idea01',
  'task:gamecontroller': 'GameController03',
  'task:umbrella': 'Umbrella',
  'task:cup': 'Coffee02',
  'task:music': 'MusicNote01',
  'task:film': 'Film02',
  'task:palette': 'PaintBoard',
  'task:camera': 'Camera01',
  'task:house': 'Home01',
  'task:book': 'BookOpen01',
  'task:graduation': 'Mortarboard02',
  'task:cart': 'ShoppingCart01',
  'task:airplane': 'Airplane01',
  'task:dumbbell': 'Dumbbell01',
  'task:leaf': 'Leaf01',
  'task:heart': 'Favourite'
}

// the icon font's names (class "i carbon:x") -> Mini's name
const carbon = {
  add: 'plus',
  application: 'apps',
  'application-web': 'browser',
  'arrow-left': 'arrowLeft',
  'arrow-right': 'arrowRight',
  'arrow-up-right': 'arrowUpRight',
  'arrows-horizontal': 'arrowsHorizontal',
  bookmark: 'bookmark',
  'bookmark-add': 'bookmarkAdd',
  camera: 'camera',
  chat: 'chat',
  checkmark: 'check',
  'checkmark-outline': 'checkCircle',
  'chevron-down': 'chevronDown',
  'chevron-left': 'chevronLeft',
  'chevron-right': 'chevronRight',
  'chevron-sort': 'sort',
  'chevron-up': 'chevronUp',
  close: 'close',
  code: 'code',
  contrast: 'contrast',
  copy: 'copy',
  'cursor-1': 'cursor',
  'direction-fork': 'fork',
  document: 'document',
  'document-download': 'documentDownload',
  'document-export': 'export',
  'document-import': 'import',
  download: 'download',
  earth: 'globe',
  'earth-filled': 'globe',
  edit: 'edit',
  export: 'upload',
  folder: 'folder',
  'folder-add': 'folderAdd',
  'folder-move-to': 'folderMove',
  'folder-off': 'folderClose',
  grid: 'apps',
  image: 'image',
  information: 'info',
  keyboard: 'keyboard',
  link: 'link',
  list: 'list',
  'manage-protection': 'shield',
  'network-3': 'network',
  'new-tab': 'newTab',
  notebook: 'reader',
  'open-panel-left': 'panelLeft',
  'open-panel-top': 'panelTop',
  'overflow-menu-horizontal': 'more',
  'paint-brush': 'paint',
  password: 'password',
  play: 'play',
  power: 'power',
  'recently-viewed': 'history',
  redo: 'redo',
  renew: 'reload',
  restart: 'restart',
  search: 'search',
  security: 'shieldCheck',
  settings: 'settings',
  'settings-adjust': 'settings',
  star: 'star',
  'star-filled': 'star',
  terminal: 'terminal',
  time: 'clock',
  translate: 'translate',
  language: 'languages',
  'trash-can': 'trash',
  unlocked: 'unlock',
  upload: 'upload',
  'user-identification': 'user',
  view: 'eye',
  'view-off': 'eyeOff',
  'warning-alt': 'warning',
  wikis: 'globe'
}

const round = s => s.replace(/-?\d*\.\d+/g, n => String(Math.round(parseFloat(n) * 100) / 100).replace(/^(-?)0\./, '$1.'))
const drawings = {}
for (const [ours, theirs] of Object.entries(pick)) drawings[ours] = round(inner(theirs))

const header = `/*
Mini's icons: Hugeicons' Stroke Rounded set (https://hugeicons.com, free icons, MIT licence; see NOTICE),
on its 24px grid. Each is the inner markup of an <svg viewBox="0 0 24 24">, stroked in currentColor with
round caps and joins by the surrounding CSS (js/util/icons.js says how). Generated; task icons are task:<id>.
Loaded by the browser (require) and by Mini's own pages (a script tag: window.miniIconDrawings).
*/
`
const key = k => /^[a-zA-Z]\w*$/.test(k) ? k : "'" + k + "'"
for (const v of Object.values(drawings)) if (v.includes("'")) throw new Error('quote in drawing')
const body = '(function () {\n  var drawings = {\n' + Object.entries(drawings).map(([k, v]) => '    ' + key(k) + ": '" + v + "'").join(',\n') + '\n  }\n  if (typeof module !== \'undefined\' && module.exports) module.exports = drawings\n  else window.miniIconDrawings = drawings\n})()\n'
fs.writeFileSync(MINI + 'js/util/iconDrawings.js', header + body)

// the icon font, drawn: each name a mask of its icon in the text's colour
const css = ['/* The old icon font\'s names (class "i carbon:x"), each drawn as a Hugeicons icon (js/util/iconDrawings.js):\n   a mask of its stroke over the text\'s colour, one em square, where the font\'s glyph was. Generated. */',
  '.i{font-style:normal}',
  '.i::before{content:"";display:inline-block;width:1em;height:1em;vertical-align:-.125em;background-color:currentColor;-webkit-mask:var(--i) center/100% 100% no-repeat}']
for (const [c, ours] of Object.entries(carbon)) {
  if (!drawings[ours]) throw new Error('missing ' + ours)
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.75' stroke-linecap='round' stroke-linejoin='round'>${drawings[ours].replace(/"/g, "'").replace(/currentColor/g, 'black')}</svg>`
  css.push(`.i.carbon\\:${c}{--i:url("data:image/svg+xml,${encodeURIComponent(svg).replace(/%20/g, ' ').replace(/%3D/g, '=').replace(/%3A/g, ':').replace(/%2F/g, '/').replace(/%27/g, "'")}")}`)
}
fs.writeFileSync(MINI + 'ext/icons/iconfont.css', css.join('\n') + '\n')
console.log(Object.keys(drawings).length, 'drawings;', Object.keys(carbon).length, 'font names')
