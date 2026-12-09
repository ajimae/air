/*
The bangs you make yourself (Settings › Browsing › Custom bangs, pages/settings/settings.js), as Min's:
!phrase opens its address, the words typed after it in place of %s (encoded). One with no %s opens at once.
Mini's own commands come first: a phrase one of them has stays theirs.
*/

const settings = require('util/settings/settings.js')
const bangsPlugin = require('searchbar/bangsPlugin.js')

function open (redirect, text) {
  const url = redirect.replace(/%s/g, encodeURIComponent(text || ''))
  // as an address chosen in the field: the tab you're on goes there (js/browserUI.js)
  require('searchbar/searchbar.js').events.emit('url-selected', { url: url, background: false })
}

function initialize () {
  settings.listen('customBangs', function (value) {
    const bangs = (Array.isArray(value) ? value : []).filter(b => b && typeof b.phrase === 'string' && b.phrase.startsWith('!') && typeof b.redirect === 'string')
    bangsPlugin.setUserBangs(bangs.map(function (bang) {
      return {
        phrase: bang.phrase,
        snippet: bang.snippet || bang.redirect,
        icon: 'carbon:arrow-up-right',
        // nothing to fill in: run as soon as it's chosen
        isAction: !bang.redirect.includes('%s'),
        fn: text => open(bang.redirect, text)
      }
    }))
  })
}

module.exports = { initialize }
