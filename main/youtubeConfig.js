/*
What YouTube's ad-free playback hangs on (js/preload/youtubeShield.js), kept where it can change without a
new Mini: YouTube changes these every few weeks, and a Mini waiting on a release would show ads, or refuse
videos, until it came. Read from a small file on Mini's site (minibrowser.app/config/youtube.json, the
website repository's config/youtube.json), six hours at most out of date, and kept here for the next start.

  adFreeParams   the player-request parameters YouTube serves with no ads (protocol buffers, as base64)
  previewMarker  how a hover preview's own parameters begin: those requests are left alone
  askAdFree      false turns asking ad-free off altogether, leaving the older ways (taking ads out, muting
                 and skipping them), if asking should start getting videos refused

Only data, never code, and every value checked for its form: one that isn't right is passed over, and
Mini goes on with what it had, the values it was built with first of all. Asked for plainly, nothing about
you or what you watch sent with it. MINI_YOUTUBE_CONFIG (a URL) reads another file instead, to try one.
*/
const youtubeConfig = {
  URL: process.env.MINI_YOUTUBE_CONFIG || 'https://minibrowser.app/config/youtube.json',
  SCHEMA: 1, // a file for a later Mini (its schema higher) is left to it
  EVERY: 6 * 60 * 60 * 1000,

  // as Mini is built: what holds until the file says otherwise
  builtIn: {
    adFreeParams: 'eAFgAQ',
    previewMarker: 'YAHIAQ',
    askAdFree: true
  },
  current: null,
  checkedAt: 0,

  file: function () {
    return path.join(app.getPath('userData'), 'youtubeConfig.json')
  },

  /*
  A file's values over the built-in ones (a value it leaves out stays as built); null if it isn't one, or any
  value in it isn't of its form: a file half wrong is likelier a mistake than meant, and passed over whole.
  */
  read: function (data) {
    if (!data || typeof data !== 'object' || Array.isArray(data) || data.schema !== youtubeConfig.SCHEMA) return null
    const config = Object.assign({}, youtubeConfig.builtIn)
    const checks = {
      // base64 (or its URL form) a page's atob reads: of a length that makes whole bytes
      adFreeParams: v => typeof v === 'string' && v.length >= 2 && v.length <= 128 && /^[A-Za-z0-9+/_-]+={0,2}$/.test(v) &&
        v.replace(/=+$/, '').length % 4 !== 1,
      previewMarker: v => typeof v === 'string' && /^[A-Za-z0-9+/_-]{2,32}$/.test(v),
      askAdFree: v => typeof v === 'boolean'
    }
    for (const key in checks) {
      if (!(key in data)) continue
      if (!checks[key](data[key])) return null
      config[key] = data[key]
    }
    return config
  },

  // what a YouTube page is given (main/filtering.js answers youtubeShield with it)
  get: function () {
    if (!youtubeConfig.current) {
      let kept = null
      try {
        kept = youtubeConfig.read(JSON.parse(fs.readFileSync(youtubeConfig.file(), 'utf8')))
      } catch (e) {}
      youtubeConfig.current = kept || Object.assign({}, youtubeConfig.builtIn)
    }
    return youtubeConfig.current
  },

  fetch: async function () {
    youtubeConfig.checkedAt = Date.now()
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 15000)
    try {
      const response = await net.fetch(youtubeConfig.URL, {
        signal: controller.signal,
        cache: 'no-cache',
        credentials: 'omit',
        bypassCustomProtocolHandlers: true
      })
      if (!response.ok) throw new Error('answered ' + response.status)
      const text = await response.text()
      if (text.length > 16384) throw new Error('too long')
      const data = JSON.parse(text)
      const config = youtubeConfig.read(data)
      if (!config) throw new Error('not a schema ' + youtubeConfig.SCHEMA + ' file, or a value in it not of its form')
      youtubeConfig.current = config
      fs.promises.writeFile(youtubeConfig.file(), JSON.stringify(Object.assign({ schema: youtubeConfig.SCHEMA }, config))).catch(() => {})
    } catch (e) {
      console.warn('YouTube settings from ' + youtubeConfig.URL + ' not taken:', e.message)
    } finally {
      clearTimeout(timeout)
    }
  }
}

app.whenReady().then(function () {
  // not in the way of starting: a little after, then every six hours (and on waking, if that's passed)
  setTimeout(youtubeConfig.fetch, 5000)
  setInterval(youtubeConfig.fetch, youtubeConfig.EVERY)
  electron.powerMonitor.on('resume', function () {
    if (Date.now() - youtubeConfig.checkedAt > youtubeConfig.EVERY) youtubeConfig.fetch()
  })
})
