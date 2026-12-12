/*
Element hiding (EasyList's ## rules), alongside the blocking in main/filtering.js. Blocking an ad's request
leaves the box the page kept for it: an empty grey banner where the ad would have been (Merriam-Webster's
sticky footer, say). EasyList names those boxes, generally (##.adthrive-ad, on any site) and for a site
(merriam-webster.com##.abl); here they're hidden, as uBlock Origin and Chrome's own ad filtering do.

Each page gets one user stylesheet as its document starts (user styles outrank the page's own, even its
!important ones): every generic rule, the rules for its site and the sites above it (a.b.example.com,
b.example.com, example.com), less any the list excepts there (#@#), and none at all where the list says a
site's hiding is off ($elemhide, $generichide). Only when blocking is on (Settings > Privacy) and the site
isn't one blocking is turned off for, as blocking itself.

The extended rules (#?#, scriptlets) need a script in the page and aren't run.
*/
const cosmeticFilters = {
  loaded: false,
  generic: [], // selectors for every site
  genericExcept: [], // { selector, not: [domains] }: every site but those
  specific: new Map(), // domain -> [{ selector, not: [domains] }]
  exceptions: new Map(), // domain -> Set of selectors not hidden there
  noGeneric: new Set(), // domains whose generic hiding is off ($generichide)
  noHiding: new Set(), // domains whose hiding is off altogether ($elemhide)
  genericCSS: '',
  cache: new Map(), // host -> its stylesheet

  // selectors Chromium's CSS doesn't understand (Adblock Plus's own): left out, as one would void the rest
  unsupported: /:-abp-|:has-text\(|:contains\(|:xpath\(|:upward\(|:remove\(|:style\(|:matches-css|:min-text-length|:watch-attr|:others\(/,

  /*
  Mini's own, with the list's: YouTube's sponsored tiles, banners, promoted videos and the boxes left by the
  ads taken out of its player (js/preload/youtubeShield.js), as Search's Shield hides them.
  */
  builtIn: [
    'ytd-rich-item-renderer:has(ytd-ad-slot-renderer)',
    'ytd-rich-section-renderer:has(> #content > ytd-statement-banner-renderer)',
    'ytd-ad-slot-renderer',
    'ytd-in-feed-ad-layout-renderer',
    'ytd-display-ad-renderer',
    'ytd-promoted-sparkles-web-renderer',
    'ytd-promoted-video-renderer',
    'ytd-compact-promoted-video-renderer',
    'ytd-search-pyv-renderer',
    'ytd-banner-promo-renderer',
    'ytd-statement-banner-renderer',
    'ytd-video-masthead-ad-v3-renderer',
    '#masthead-ad',
    'ytd-companion-slot-renderer',
    'ytd-action-companion-ad-renderer',
    'ytd-player-legacy-desktop-watch-ads-renderer',
    '#player-ads',
    'ytm-rich-item-renderer:has(> ad-slot-renderer)',
    'ad-slot-renderer',
    'ytm-promoted-sparkles-web-renderer',
    'ytm-companion-ad-renderer'
  ].map(selector => 'youtube.com##' + selector),

  parse: function (text) {
    for (let line of text.split('\n')) {
      line = line.trim()
      if (!line || line.startsWith('!')) continue
      if (line.startsWith('@@')) {
        const m = /^@@\|\|([^/^$*]+)\^?\$(.*)$/.exec(line)
        if (!m) continue
        const options = m[2].split(',')
        if (options.includes('elemhide') || options.includes('ehide')) cosmeticFilters.noHiding.add(m[1])
        if (options.includes('generichide') || options.includes('ghide')) cosmeticFilters.noGeneric.add(m[1])
        continue
      }
      const m = /^([^#]*)(##|#@#)(.+)$/.exec(line)
      if (!m || cosmeticFilters.unsupported.test(m[3])) continue
      const selector = m[3].trim()
      const domains = m[1] ? m[1].split(',').map(d => d.trim()).filter(Boolean) : []
      const yes = domains.filter(d => !d.startsWith('~'))
      const not = domains.filter(d => d.startsWith('~')).map(d => d.slice(1))
      if (m[2] === '#@#') {
        for (const d of (yes.length ? yes : [''])) {
          if (!cosmeticFilters.exceptions.has(d)) cosmeticFilters.exceptions.set(d, new Set())
          cosmeticFilters.exceptions.get(d).add(selector)
        }
      } else if (yes.length) {
        for (const d of yes) {
          if (!cosmeticFilters.specific.has(d)) cosmeticFilters.specific.set(d, [])
          cosmeticFilters.specific.get(d).push({ selector, not })
        }
      } else if (not.length) {
        cosmeticFilters.genericExcept.push({ selector, not })
      } else {
        cosmeticFilters.generic.push(selector)
      }
    }
  },

  load: function () {
    if (cosmeticFilters.loaded) return
    cosmeticFilters.loaded = true
    fs.readFile(path.join(__dirname, 'ext/filterLists/easylist+easyprivacy-elementhiding.txt'), 'utf8', function (err, data) {
      if (err) return
      cosmeticFilters.parse(data)
      cosmeticFilters.parse(cosmeticFilters.builtIn.join('\n'))
      // yours, from customFilters.txt (main/filtering.js)
      let own = ''
      try {
        own = fs.readFileSync(customFilters.path, 'utf8')
      } catch (e) {}
      cosmeticFilters.parse(own)
      // excepted everywhere: never hidden
      const everywhere = cosmeticFilters.exceptions.get('') || new Set()
      cosmeticFilters.generic = cosmeticFilters.generic.filter(s => !everywhere.has(s))
      cosmeticFilters.genericCSS = cosmeticFilters.css(cosmeticFilters.generic)
      cosmeticFilters.cache.clear()
    })
  },

  // everything read again (customFilters.txt changed): pages loaded from now on get the new rules
  reload: function () {
    cosmeticFilters.generic = []
    cosmeticFilters.genericExcept = []
    cosmeticFilters.specific = new Map()
    cosmeticFilters.exceptions = new Map()
    cosmeticFilters.noGeneric = new Set()
    cosmeticFilters.noHiding = new Set()
    cosmeticFilters.genericCSS = ''
    cosmeticFilters.cache.clear()
    cosmeticFilters.loaded = false
    cosmeticFilters.load()
  },

  /*
  A plain #id or .class, nearly all of them, can't be one this Chromium doesn't take, so they share rules, 500
  to each: a rule apiece took each page twice the memory (13,000 of them). Any other has a rule to itself, so
  one Chromium doesn't take can't void its neighbours.
  */
  plain: /^[.#]-?[A-Za-z_][\w-]*$/,
  css: function (selectors) {
    const plain = []
    const rules = []
    for (const s of selectors) (cosmeticFilters.plain.test(s) ? plain : rules).push(s)
    for (let i = 0; i < plain.length; i += 500) rules.push(plain.slice(i, i + 500).join(','))
    return rules.map(s => s + '{display:none!important}').join('\n')
  },

  // the host and the sites above it: a.b.example.com, b.example.com, example.com
  lineage: function (host) {
    const parts = host.split('.')
    const out = []
    for (let i = 0; i < parts.length - 1; i++) out.push(parts.slice(i).join('.'))
    return out
  },

  stylesheet: function (host) {
    if (cosmeticFilters.cache.has(host)) return cosmeticFilters.cache.get(host)
    const sites = cosmeticFilters.lineage(host)
    const isAny = list => list.some(d => sites.includes(d))
    let css = ''
    if (!sites.some(d => cosmeticFilters.noHiding.has(d))) {
      const excepted = new Set()
      sites.forEach(d => (cosmeticFilters.exceptions.get(d) || []).forEach(s => excepted.add(s)))
      const own = []
      sites.forEach(d => (cosmeticFilters.specific.get(d) || []).forEach(r => {
        if (!isAny(r.not) && !excepted.has(r.selector)) own.push(r.selector)
      }))
      if (!sites.some(d => cosmeticFilters.noGeneric.has(d))) {
        cosmeticFilters.genericExcept.forEach(r => {
          if (!isAny(r.not) && !excepted.has(r.selector)) own.push(r.selector)
        })
        css = excepted.size
          ? cosmeticFilters.css(cosmeticFilters.generic.filter(s => !excepted.has(s)))
          : cosmeticFilters.genericCSS
      }
      css += '\n' + cosmeticFilters.css(own)
    }
    if (cosmeticFilters.cache.size > 200) cosmeticFilters.cache.clear()
    cosmeticFilters.cache.set(host, css)
    return css
  },

  // as a page's document starts
  apply: function (contents, url) {
    if (!(enabledFilteringOptions.blockingLevel > 0) || !cosmeticFilters.genericCSS) return
    let host
    try {
      const u = new URL(url)
      if (u.protocol !== 'http:' && u.protocol !== 'https:') return
      host = u.hostname.replace(/^www\./, '')
    } catch (e) {
      return
    }
    if (requestDomainIsException(host)) return
    const css = cosmeticFilters.stylesheet(host)
    if (css.trim()) {
      contents.insertCSS(css, { cssOrigin: 'user' }).catch(() => {})
    }
  }
}

app.on('web-contents-created', function (e, contents) {
  // pages only: not the browser's own UI, its pages, or extensions' (their sessions aren't filtered)
  contents.on('did-navigate', function (e, url) {
    if (contents.getType() === 'backgroundPage') return
    cosmeticFilters.apply(contents, url)
  })
})

// after main/filtering.js has read the setting (blocking is on by default, with no setting kept)
settings.listen('filtering', function () {
  if (enabledFilteringOptions.blockingLevel > 0) cosmeticFilters.load()
})
