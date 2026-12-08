/*
A site's menu, as Search's site card (SiteCard.swift): opened by the tab's Site Information…
(js/navbar/tabContextMenu.js), under the tab.
The site, and whether the connection is secure; Copy Address, Share…; Print; Zoom; Block Ads and Trackers;
Site Permissions (Camera, Microphone, Location, Notifications: Ask, Allow or Deny, for the site, kept in
settings and used by main/permissionManager.js); Developer Tools.
*/

const remoteMenu = require('remoteMenuRenderer.js')
const webviews = require('webviews.js')
const webviewGestures = require('webviewGestures.js')
const urlParser = require('util/urlParser.js')
const settings = require('util/settings/settings.js')
const contentBlockingToggle = require('navbar/contentBlockingToggle.js')
const PDFViewer = require('pdfViewer.js')

const kinds = ['camera', 'microphone', 'location', 'notifications']

function decision (host, kind) {
  const all = settings.get('sitePermissions') || {}
  return (all[host] && all[host][kind]) || 'ask'
}

function setDecision (host, kind, value) {
  const all = Object.assign({}, settings.get('sitePermissions') || {})
  all[host] = Object.assign({}, all[host] || {})
  if (value === 'ask') {
    delete all[host][kind]
  } else {
    all[host][kind] = value
  }
  settings.set('sitePermissions', all)
}

function zoomOf (tabId) {
  return new Promise(resolve => {
    webviews.callAsync(tabId, 'zoomFactor', function (err, factor) {
      resolve(err || !factor ? 1 : factor)
    })
  })
}

async function open (tabId, x, y) {
  const tab = tabs.get(tabId)
  if (!tab || !tab.url) {
    return
  }
  const address = urlParser.getSourceURL(tab.url)
  let url
  try {
    url = new URL(address)
  } catch (e) {
    return
  }
  const host = url.hostname
  const web = /^https?:$/.test(url.protocol)
  const secure = url.protocol === 'https:' || urlParser.isInternalURL(tab.url)
  const zoom = Math.round((await zoomOf(tabId)) * 100)

  const header = [
    { label: host || address, enabled: false },
    { label: secure ? l('siteMenuSecure') : l('siteMenuNotSecure'), enabled: false }
  ]

  const actions = [
    {
      label: l('siteMenuCopyAddress'),
      accelerator: 'Shift+CmdOrCtrl+C',
      registerAccelerator: false,
      click: function () {
        ipc.send('clipboardWriteItem', { 'text/plain': address })
      }
    }
  ]
  if (window.platformType === 'mac' && web) {
    actions.push({
      label: l('tabMenuShare'),
      click: () => setTimeout(() => ipc.send('shareURL', { url: address, x: x, y: y }), 0)
    })
  }

  const printing = [
    {
      label: l('siteMenuPrint'),
      accelerator: 'CmdOrCtrl+P',
      registerAccelerator: false,
      click: function () {
        if (PDFViewer.isPDFViewer(tabId)) {
          PDFViewer.printPDF(tabId)
        } else {
          webviews.callAsync(tabId, 'executeJavaScript', 'window.print()')
        }
      }
    }
  ]

  const site = [
    {
      label: l('siteMenuZoom').replace('%n', zoom),
      submenu: [
        { label: l('siteMenuZoomIn'), click: () => webviewGestures.zoomWebviewIn(tabId) },
        { label: l('siteMenuZoomOut'), click: () => webviewGestures.zoomWebviewOut(tabId) },
        { label: l('siteMenuZoomReset'), enabled: zoom !== 100, click: () => webviewGestures.resetWebviewZoom(tabId) }
      ]
    }
  ]
  if (web) {
    const blocking = contentBlockingToggle.isBlockingEnabled(address)
    site.push({
      label: l('siteMenuBlockAds'),
      type: 'checkbox',
      checked: blocking,
      click: function () {
        if (blocking) {
          contentBlockingToggle.disableBlocking(address)
        } else {
          contentBlockingToggle.enableBlocking(address)
        }
        webviews.callAsync(tabId, 'reload')
      }
    })
    site.push({
      label: l('siteMenuPermissions'),
      submenu: kinds.map(function (kind) {
        const current = decision(host, kind)
        return {
          label: l('sitePermission_' + kind) + '  ·  ' + l('sitePermission' + current.charAt(0).toUpperCase() + current.slice(1)),
          submenu: ['ask', 'allow', 'deny'].map(value => ({
            label: l('sitePermission' + value.charAt(0).toUpperCase() + value.slice(1)),
            type: 'radio',
            checked: current === value,
            click: () => setDecision(host, kind, value)
          }))
        }
      })
    })
  }

  const tools = [
    {
      label: l('siteMenuDeveloperTools'),
      accelerator: 'Alt+CmdOrCtrl+I',
      registerAccelerator: false,
      click: () => webviews.callAsync(tabId, 'toggleDevTools')
    }
  ]

  // as Search's card: the site, its connection, Copy Address and Share… together; then the rest
  remoteMenu.open([header.concat(actions), printing.concat(site, tools)], Math.round(x), Math.round(y))
}

module.exports = { open }
