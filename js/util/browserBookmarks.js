/*
Other browsers' bookmarks on this Mac, for the Bookmarks page's Bring in…: Search's own list, every browser
built on Chromium (Chrome, Brave, Edge, Vivaldi, Arc, Opera, Chromium itself; each of their profiles with
bookmarks in it) and Safari's, when macOS lets Mini read it (Settings › Privacy & Security › Full Disk
Access). Each is read as a tree of folders ({ name, children }) and bookmarks ({ title, url }).
*/

const fs = require('fs')
const path = require('path')
const os = require('os')
const { execFileSync } = require('child_process')

const support = path.join(os.homedir(), 'Library', 'Application Support')

// the browsers built on Chromium: their name, and where their profiles are
const chromiumFamily = [
  ['Chrome', 'Google/Chrome'],
  ['Brave', 'BraveSoftware/Brave-Browser'],
  ['Edge', 'Microsoft Edge'],
  ['Vivaldi', 'Vivaldi'],
  ['Arc', 'Arc/User Data'],
  ['Chromium', 'Chromium'],
  ['Opera', 'com.operasoftware.Opera'],
  ['Opera GX', 'com.operasoftware.OperaGX']
]

function readJSON (file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch (e) {
    return null
  }
}

function countIn (tree) {
  return tree.reduce((n, node) => n + (node.children ? countIn(node.children) : 1), 0)
}

// a Chromium Bookmarks file: the bar's at the top, the others in folders of their own
function chromiumTree (file) {
  const data = readJSON(file)
  if (!data || !data.roots) return []
  const read = nodes => (nodes || []).map(function (node) {
    if (node.type === 'folder') return { name: node.name, children: read(node.children) }
    if (node.type === 'url') return { title: node.name, url: node.url }
    return null
  }).filter(Boolean)
  const tree = read(data.roots.bookmark_bar && data.roots.bookmark_bar.children)
  ;[['other', 'Other Bookmarks'], ['synced', 'Mobile Bookmarks']].forEach(function ([key, name]) {
    const children = read(data.roots[key] && data.roots[key].children)
    if (children.length > 0) tree.push({ name: (data.roots[key] && data.roots[key].name) || name, children })
  })
  return tree
}

// Search's list: bookmarks and folders, a folder's in children
function searchTree (file) {
  const read = nodes => (Array.isArray(nodes) ? nodes : []).map(function (node) {
    if (Array.isArray(node.children)) return { name: node.title, children: read(node.children) }
    if (node.url) return { title: node.title, url: node.url }
    return null
  }).filter(Boolean)
  return read(readJSON(file))
}

// Safari's, through plutil: its reading list left out
function safariTree (file) {
  let data
  try {
    data = JSON.parse(execFileSync('/usr/bin/plutil', ['-convert', 'json', '-o', '-', file], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 5000 }))
  } catch (e) {
    return []
  }
  const read = nodes => (nodes || []).map(function (node) {
    if (node.WebBookmarkType === 'WebBookmarkTypeList') {
      if (node.Title === 'com.apple.ReadingList') return null
      return { name: node.Title === 'BookmarksBar' ? 'Favourites' : node.Title === 'BookmarksMenu' ? 'Bookmarks Menu' : node.Title, children: read(node.Children) }
    }
    if (node.WebBookmarkType === 'WebBookmarkTypeLeaf') return { title: (node.URIDictionary && node.URIDictionary.title) || node.URLString, url: node.URLString }
    return null
  }).filter(Boolean)
  return read(data && data.Children)
}

// a Chromium browser's profiles with a Bookmarks file, named as the browser names them
function chromiumProfiles (dir) {
  const root = path.join(support, dir)
  let entries
  try {
    entries = fs.readdirSync(root)
  } catch (e) {
    return []
  }
  if (entries.includes('Bookmarks')) {
    return [{ file: path.join(root, 'Bookmarks'), profile: null }]
  }
  const names = ((readJSON(path.join(root, 'Local State')) || {}).profile || {}).info_cache || {}
  return entries
    .filter(e => e === 'Default' || /^Profile \d+$/.test(e))
    .map(e => ({ file: path.join(root, e, 'Bookmarks'), profile: (names[e] && names[e].name) || e }))
    .filter(p => fs.existsSync(p.file))
}

const browserBookmarks = {
  // [{ id, name, count }]: each place there are bookmarks to bring in
  find: function () {
    const found = []
    const add = function (id, name, read) {
      const tree = read()
      const count = countIn(tree)
      if (count > 0) found.push({ id, name, count })
    }
    add('search', 'Search', () => searchTree(path.join(support, 'Search', 'bookmarks.json')))
    chromiumFamily.forEach(function ([name, dir]) {
      const profiles = chromiumProfiles(dir)
      profiles.forEach(function (p) {
        add('chromium:' + p.file, profiles.length > 1 && p.profile ? name + ' (' + p.profile + ')' : name, () => chromiumTree(p.file))
      })
    })
    add('safari', 'Safari', () => safariTree(path.join(os.homedir(), 'Library', 'Safari', 'Bookmarks.plist')))
    return found
  },
  // the tree of bookmarks from one of those
  read: function (id) {
    if (id === 'search') return searchTree(path.join(support, 'Search', 'bookmarks.json'))
    if (id === 'safari') return safariTree(path.join(os.homedir(), 'Library', 'Safari', 'Bookmarks.plist'))
    if (id.startsWith('chromium:')) {
      const file = id.slice('chromium:'.length)
      // only a Bookmarks file in one of the browsers' own folders
      if (path.basename(file) !== 'Bookmarks' || !chromiumFamily.some(([, dir]) => file.startsWith(path.join(support, dir) + path.sep))) return []
      return chromiumTree(file)
    }
    return []
  }
}

module.exports = browserBookmarks
