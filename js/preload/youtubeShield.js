/*
YouTube without ads, as Search's Shield has it. In the page's own world, before its scripts run, on YouTube's
pages only, and only while ads are blocked there (Settings > Privacy, and the site's shield: main/filtering.js
answers youtubeShield).

YouTube decides the ads on its own servers now, and checks they were played: they come stitched into the
video's stream, and a page that takes them out of the player's answer, or plays them at sixteen times the
speed, is taken for a blocker, its videos refused ("Something went wrong. Please try again later.",
282054944) or stopped by "Ad blockers are not allowed". So each video is asked for where YouTube serves it
with no ads at all: the player's own request for it carries the parameters YouTube's player uses for
playback without ads (askAdFree, below). Nothing is taken out, nothing is played too fast, and there's
nothing for YouTube to catch. The first page's video, which comes in the page with its ads, is loaded again
in the player that way before it plays (reloadAdFree); a video refused all the same is too.

What was done before stays behind it, for when YouTube sends ads anyway: they're taken out of its answers,
the reports on them answered here, the video started where its ad was, and an ad that gets through muted
and skipped. The ad requests the player makes are blocked (main/filtering.js), and the sponsored tiles,
banners and promoted videos hidden (main/cosmeticFiltering.js). A video refused even when loaded again has
its page loaded once more with all this set aside (stepAside, below), the next page trying again with it all:
asked for by a mark in the tab's session storage, which is read here once and taken away.
*/
;(function () {
  if (!/(^|\.)youtube\.com$/.test(window.location.hostname)) return
  // false where the shield is off; where it's on, what YouTube's ad-free playback goes by (main/youtubeConfig.js)
  var config = false
  try {
    config = ipc.sendSync('youtubeShield', window.location.href)
  } catch (e) {}
  if (!config) return
  var aside = false
  try {
    aside = window.sessionStorage.getItem('mini-shield-aside') === '1'
    window.sessionStorage.removeItem('mini-shield-aside')
  } catch (e) {}
  // the ad requests let through for this page too (main/filtering.js)
  if (aside) ipc.send('youtubeShieldAside')
  try {
    electron.contextBridge.executeInMainWorld({
      func: youtubeShieldInPage,
      args: [aside, {
        adFreeParams: String(config.adFreeParams || ''),
        previewMarker: String(config.previewMarker || ''),
        askAdFree: config.askAdFree !== false
      }]
    })
  } catch (e) {}
})()

// sent to the page as its source: it can use nothing from here
function youtubeShieldInPage (aside, config) {
  'use strict'
  // YouTube refused the video with this in place: this once, only an ad that comes muted and skipped
  if (aside) {
    watchAds()
    return
  }
  // the page's own, taken before it runs: what it puts in their place later is never what's called here
  var call = Reflect.apply
  var has = Object.prototype.hasOwnProperty
  var define = Object.defineProperty
  var isArray = Array.isArray
  var own = function (o, key) { return call(has, o, [key]) }
  var isObject = function (o) { return o !== null && typeof o === 'object' && !isArray(o) }

  // ---- each video asked for where YouTube serves no ads ----

  /*
  The parameters YouTube's player sends for a playback without ads, put on every request the page makes for
  a video to play: the player's own (/youtubei/v1/player: as it loads one, the next of a playlist, or ahead), and the one a
  watch page makes for its video and the page around it at once (/youtubei/v1/get_watch: playerRequest). Its
  answer then has no ads in it, and its stream none stitched in. Requests go as JSON made by JSON.stringify,
  before they're compressed. Not on YouTube Music, whose player is another.

  The parameters, and how a hover preview's begin (below), are what YouTube changes: they come from
  main/youtubeConfig.js, which has them from Mini's site as soon as they do, no new Mini needed; and which
  can turn the asking off (askAdFree), leaving the rest.
  */
  var adFreeParams = config.adFreeParams
  var previewMarker = config.previewMarker
  var asksAdFree = window.location.hostname === 'www.youtube.com' && config.askAdFree && !!adFreeParams
  /*
  Added to the parameters the request has (a playlist's, the audio language): they're protocol buffers, as
  base64, and two put one after the other read as one, the later field winning. Whatever can't be read is
  replaced.
  */
  var atob = window.atob
  var btoa = window.btoa
  function withAdFree (params) {
    if (typeof params !== 'string' || !params) return adFreeParams
    try {
      var escaped = params.indexOf('%') !== -1
      var text = escaped ? decodeURIComponent(params) : params
      var bytes = atob(text.replace(/-/g, '+').replace(/_/g, '/')) + atob(adFreeParams.replace(/-/g, '+').replace(/_/g, '/'))
      var merged = btoa(bytes)
      if (/[-_]/.test(text)) merged = merged.replace(/\+/g, '-').replace(/\//g, '_')
      return escaped ? encodeURIComponent(merged) : merged
    } catch (e) {
      return adFreeParams
    }
  }
  // a request for a video to play: the player's (as it loads one, or the next of a playlist, or ahead), which
  // only it says how it's to play (contentPlaybackContext); not the one for the page around it (/next)
  function isPlayerRequest (o) {
    return typeof o.videoId === 'string' && (own(o, 'attestationRequest') || (isObject(o.playbackContext) && isObject(o.playbackContext.contentPlaybackContext)))
  }
  /*
  Those are the parameters of the muted previews a video plays as the pointer rests on it, and its answer
  says so: playerConfig.audioConfig.muteOnStart. So the videos asked for this way are remembered, and that
  taken out of their answers (soundOnStart, below), or they, and the next of a playlist, started muted. The
  previews themselves (their parameters start with previewMarker, YAHIAQ as this is written) are left as they
  are, muted.
  */
  var askedAdFree = Object.create(null)
  function adFreeFor (request) {
    if (previewMarker && typeof request.params === 'string' && request.params.indexOf(previewMarker) === 0) return
    request.params = withAdFree(request.params)
    askedAdFree[request.videoId] = true
    lastAsked = request.videoId
  }
  var lastAsked = null
  /*
  A Short's requests are left as they are: their parameters are the Shorts sequence itself, and YouTube
  answers a Short asked for with anything added to them "Video unavailable". The request says it's for a Short:
  the player's has the Short's address (playbackContext.contentPlaybackContext.currentUrl), the page's the
  address it's going to (context.client.mainAppWebInfo.graftUrl); and on a Short's page, every one is.
  */
  var shortsPath = /^(https:\/\/www\.youtube\.com)?\/shorts\//
  function isShort (o) {
    var request = isObject(o.playerRequest) ? o.playerRequest : o
    var playback = isObject(request.playbackContext) && request.playbackContext.contentPlaybackContext
    var web = isObject(o.context.client.mainAppWebInfo) && o.context.client.mainAppWebInfo
    return shortsPath.test(window.location.pathname) ||
      (isObject(playback) && typeof playback.currentUrl === 'string' && shortsPath.test(playback.currentUrl)) ||
      (isObject(web) && typeof web.graftUrl === 'string' && shortsPath.test(web.graftUrl))
  }
  function askAdFree (o) {
    if (!isObject(o) || !isObject(o.context) || !isObject(o.context.client)) return
    if (isShort(o)) return
    if (isPlayerRequest(o)) {
      adFreeFor(o)
    } else if (isObject(o.playerRequest) && typeof o.playerRequest.videoId === 'string') {
      adFreeFor(o.playerRequest)
    }
  }
  function soundOnStart (o) {
    var details = isObject(o) && o.videoDetails
    if (!isObject(details) || !askedAdFree[details.videoId]) return
    var audio = isObject(o.playerConfig) && o.playerConfig.audioConfig
    if (isObject(audio) && audio.muteOnStart === true) audio.muteOnStart = false
  }
  if (asksAdFree) {
    try {
      var stringify = JSON.stringify
      define(JSON, 'stringify', {
        value: ({ stringify: function (value) {
          try { askAdFree(value) } catch (e) {}
          return call(stringify, JSON, arguments)
        } }).stringify,
        writable: true,
        enumerable: false,
        configurable: true
      })
    } catch (e) {}
  }

  /*
  A watch page's video loaded again in its player, which asks for it ad-free (above), from where the address
  says: the first page's, whose answer came in the page with its ads, before it plays; or one refused. Once a
  video a page; false when it's been tried (or can't be).
  */
  var reloaded = Object.create(null)
  function startAt () {
    var query = new URLSearchParams(window.location.search)
    return seconds(query.get('t') || query.get('start'))
  }
  // a playlist's: the page's panel and its next and previous told again, which a video loaded straight
  // into the player leaves behind
  function keepPlaylist () {
    if (!new URLSearchParams(window.location.search).get('list')) return
    setTimeout(function () {
      try {
        var manager = document.querySelector('yt-playlist-manager')
        var data = manager && typeof manager.getPlaylistData === 'function' ? manager.getPlaylistData() : null
        if (!data) return
        if (typeof manager.setPlaylistData === 'function') manager.setPlaylistData(data)
        if (typeof manager.setPlayerPlaybackControlData === 'function') manager.setPlayerPlaybackControlData({ playlistPanelRenderer: data })
      } catch (e) {}
    }, 500)
  }
  function maySound () {
    try {
      if (typeof navigator.getAutoplayPolicy === 'function') return navigator.getAutoplayPolicy('mediaelement') === 'allowed'
      return !!(navigator.userActivation && navigator.userActivation.hasBeenActive)
    } catch (e) {
      return false
    }
  }
  function reloadAdFree (id) {
    if (!asksAdFree || reloaded[id]) return false
    reloaded[id] = true
    var start = startAt()
    var from = Date.now()
    ;(function look () {
      try {
        if (window.location.pathname !== '/watch' || new URLSearchParams(window.location.search).get('v') !== id) return
        var player = document.getElementById('movie_player')
        var data = player && typeof player.getVideoData === 'function' ? player.getVideoData() : null
        if (data && data.video_id === id && typeof player.loadVideoById === 'function') {
          /*
          Loaded to play only where it may play with its sound (the page clicked, or Settings › Autoplay):
          told to play where it may only play muted, the player plays it muted, and the next ones after it
          (the next of a playlist) too. Otherwise put in place to play when asked, as it would have been.
          */
          var options = start ? { videoId: id, startSeconds: start } : { videoId: id }
          if (maySound() || typeof player.cueVideoById !== 'function') player.loadVideoById(options)
          else player.cueVideoById(options)
          keepPlaylist()
          return
        }
      } catch (e) {}
      if (Date.now() - from < 15000) setTimeout(look, 30)
    })()
    return true
  }

  // ---- the ads taken out of the player's answers ----

  // what the player is told to play as ads, and when
  var adKeys = ['adPlacements', 'adSlots', 'playerAds', 'adBreakHeartbeatParams']
  // what only a player's answer has (not every JSON the page reads)
  var playerKeys = ['playabilityStatus', 'streamingData', 'videoDetails', 'responseContext']
  function isPlayerAnswer (o) {
    if (!isObject(o)) return false
    for (var i = 0; i < playerKeys.length; i++) if (own(o, playerKeys[i])) return true
    return false
  }

  /*
  YouTube tests for a blocker: every few seconds it reads back a made-up answer, ad and all, its values
  nonsense (a video called "ux", a status "by"), and if its ads come back gone, it knows. So only a real
  answer is touched: one whose video has a real id (eleven letters, digits, - and _), or, with no video in
  it, whose status is one of YouTube's own (in capitals: OK, ERROR, LOGIN_REQUIRED...).
  */
  function isReal (o) {
    var details = isObject(o.videoDetails) && o.videoDetails
    if (details) return typeof details.videoId === 'string' && /^[\w-]{11}$/.test(details.videoId)
    var status = isObject(o.playabilityStatus) && o.playabilityStatus.status
    return typeof status === 'string' && /^[A-Z][A-Z_]+$/.test(status)
  }

  // its ads gone; whether there were any
  function removeAds (o) {
    if (!isPlayerAnswer(o) || !isReal(o)) return false
    var removed = false
    adKeys.forEach(function (key) {
      if (own(o, key)) {
        delete o[key]
        removed = true
      }
    })
    keepPlaying(o)
    return removed
  }

  /*
  YouTube's warning about ad blockers, which stops the video: its message taken out, and the video's status
  kept as it was when one comes to stand in for it (an answer that played stays playable).
  */
  function isWarning (status) {
    return isObject(status) && isObject(status.errorScreen) && own(status.errorScreen, 'enforcementMessageViewModel')
  }
  function keepPlaying (o) {
    var messages = isObject(o.auxiliaryUi) && o.auxiliaryUi.messageRenderers
    if (isObject(messages) && own(messages, 'bkaEnforcementMessageViewModel')) {
      delete messages.bkaEnforcementMessageViewModel
    }
    if (!own(o, 'playabilityStatus') || isWarning(o.playabilityStatus)) return
    var status = o.playabilityStatus
    var details = o.videoDetails
    var warned = false
    try {
      define(o, 'playabilityStatus', {
        get: function () { return status },
        set: function (value) { if (isWarning(value)) warned = true; else status = value },
        enumerable: true,
        configurable: true
      })
      define(o, 'videoDetails', {
        get: function () { return details },
        set: function (value) { if (value !== undefined || !warned) details = value },
        enumerable: true,
        configurable: true
      })
    } catch (e) {}
  }

  // the video an answer is for (not a live one: starting it again would move it)
  function videoIn (o) {
    var details = isObject(o) && o.videoDetails
    if (!isObject(details) || details.isLive === true || details.isLiveContent === true) return null
    return typeof details.videoId === 'string' ? details.videoId : null
  }

  /*
  The video refused, YouTube taking this for a blocker (see the top of the file): its status ERROR, with a
  number for the reason (one for a video gone or private has words instead).
  */
  // the video refused: the answer's, or (a refusal can come without it) the one last asked for, or the page's
  function refusedVideo (o) {
    var status = isObject(o) && isObject(o.playabilityStatus) && o.playabilityStatus
    if (!status || status.status !== 'ERROR') return null
    var message = isObject(status.errorScreen) && status.errorScreen.playerErrorMessageRenderer
    var runs = isObject(message) && isObject(message.subreason) && message.subreason.runs
    var code = isArray(runs) && isObject(runs[0]) && runs[0].text
    if (typeof code !== 'string' || !/^\d{6,}$/.test(code)) return null
    var id = isObject(o.videoDetails) && o.videoDetails.videoId
    if (typeof id !== 'string') id = lastAsked || new URLSearchParams(window.location.search).get('v')
    return typeof id === 'string' && /^[\w-]{11}$/.test(id) ? id : null
  }
  var storage = window.sessionStorage
  var location = window.location
  var steppingAside = false
  // its page loaded again with all this set aside, once a video in ten minutes
  function stepAside (id) {
    if (steppingAside) return
    try {
      var tried = 'mini-shield-aside-' + id
      var last = +storage.getItem(tried) || 0
      if (Date.now() - last < 10 * 60000) return
      storage.setItem(tried, String(Date.now()))
      storage.setItem('mini-shield-aside', '1')
      steppingAside = true
      // the page may be on its way to it already, or still on the one before
      var here = location.pathname === '/watch' && new URLSearchParams(location.search).get('v') === id
      if (here) location.reload()
      else location.assign('/watch?v=' + encodeURIComponent(id))
    } catch (e) {}
  }

  /*
  A video's answer sent ahead with another's (the next in a playlist, what the page may go to): the player
  would play it as it is, ads and all, never asking for it. Taken away, so it's asked for, ad-free. Looked for
  only where the text has one (or in the first page's data), and so far down.
  */
  var prefetchKey = 'unserializedPrefetchData'
  function dropPrefetched (root) {
    var stack = [root]
    var seen = 0
    while (stack.length && seen < 200000) {
      var o = stack.pop()
      seen++
      if (o === null || typeof o !== 'object') continue
      if (!isArray(o) && own(o, prefetchKey) && isObject(o[prefetchKey]) && own(o[prefetchKey], 'playerResponse')) {
        delete o[prefetchKey].playerResponse
      }
      for (var key in o) {
        if (own(o, key)) {
          var v = o[key]
          if (v !== null && typeof v === 'object') stack.push(v)
        }
      }
    }
  }

  // an answer, or the few the page reads at once; whatever happens, the page gets back what it asked for
  function clean (value) {
    try {
      var list = isArray(value) ? value.slice(0, 8) : [value]
      list.forEach(function (o) {
        if (!isObject(o)) return
        soundOnStart(o)
        if (isObject(o.playerResponse)) soundOnStart(o.playerResponse)
        var refused = refusedVideo(o) || refusedVideo(o.playerResponse)
        if (refused && window.location.hostname.indexOf('music.') !== 0) {
          // loaded again in the player, asking for it ad-free; then, refused again, its page without all this
          if (!reloadAdFree(refused)) stepAside(refused)
          return
        }
        var removed = removeAds(o)
        var video = videoIn(o)
        if (isObject(o.playerResponse)) {
          removed = removeAds(o.playerResponse) || removed
          video = video || videoIn(o.playerResponse)
        }
        if (removed && video) startIfHeld(video, true)
      })
    } catch (e) {}
    return value
  }

  // the answers come as JSON the page parses, from fetch, and on the first page as variables
  try {
    var parse = JSON.parse
    var indexOf = String.prototype.indexOf
    define(JSON, 'parse', {
      value: ({ parse: function (text, reviver) {
        var value = call(parse, JSON, arguments)
        try {
          if (asksAdFree && typeof text === 'string' && call(indexOf, text, [prefetchKey]) !== -1) dropPrefetched(value)
        } catch (e) {}
        return clean(value)
      } }).parse,
      writable: true,
      enumerable: false,
      configurable: true
    })
  } catch (e) {}
  try {
    var json = Response.prototype.json
    var text = Response.prototype.text
    var then = Promise.prototype.then
    define(Response.prototype, 'json', {
      value: ({ json: function () {
        // as text, and parsed by JSON.parse above (prefetched answers dropped there); as it was if that can't be
        var response = this
        if (typeof response.text !== 'function') return call(then, call(json, response, []), [clean])
        return call(then, call(text, response, []), [function (t) { return JSON.parse(t) }])
      } }).json,
      writable: true,
      enumerable: true,
      configurable: true
    })
  } catch (e) {}
  var firstHadAds = false
  ;['ytInitialPlayerResponse', 'ytInitialData'].forEach(function (name) {
    if (own(window, name)) return
    var value
    try {
      define(window, name, {
        get: function () { return value },
        set: function (v) {
          if (name === 'ytInitialPlayerResponse' && isPlayerAnswer(v) && adKeys.some(function (k) { return own(v, k) })) firstHadAds = true
          if (name === 'ytInitialData' && asksAdFree) {
            try { dropPrefetched(v) } catch (e) {}
          }
          value = clean(v)
        },
        enumerable: true,
        configurable: true
      })
    } catch (e) {}
  })

  // ---- the ad reports, answered here ----

  /*
  The player still reports on the ads it was to show, and counts a report that fails as a sign of a blocker:
  they're answered here, as if sent, and nothing is sent.
  */
  var adReport = /^https?:\/\/(?:googleads\.g\.doubleclick\.net\/pagead\/id|(?:[^/]+\.)?youtube\.com\/(?:api\/stats\/ads|pagead\/|ptracking|api\/stats\/qoe\?.*adformat=))/
  function isAdReport (url) {
    try { return adReport.test(String(new URL(url, window.location.href))) } catch (e) { return false }
  }
  try {
    var fetch = window.fetch
    window.fetch = ({
      fetch: function (input, init) {
        var url = typeof input === 'string' || input instanceof URL ? input : input && input.url
        if (url && isAdReport(url)) return Promise.resolve(new Response('', { status: 200, statusText: 'OK' }))
        return call(fetch, this, arguments)
      }
    }).fetch
  } catch (e) {}
  try {
    var XHR = XMLHttpRequest.prototype
    var open = XHR.open
    var send = XHR.send
    var reports = new WeakMap()
    XHR.open = ({
      open: function (method, url) {
        if (isAdReport(url)) reports.set(this, String(new URL(url, window.location.href)))
        else reports.delete(this)
        return call(open, this, arguments)
      }
    }).open
    XHR.send = ({
      send: function () {
        var url = reports.get(this)
        if (!url) return call(send, this, arguments)
        var request = this
        ;[['readyState', 4], ['status', 200], ['statusText', 'OK'], ['responseText', ''], ['response', ''], ['responseURL', url]].forEach(function (p) {
          define(request, p[0], { value: p[1] })
        })
        setTimeout(function () {
          ;['readystatechange', 'load', 'loadend'].forEach(function (type) {
            request.dispatchEvent(type === 'readystatechange' ? new Event(type) : new ProgressEvent(type))
          })
        }, 0)
      }
    }).send
  } catch (e) {}
  try {
    var beacon = navigator.sendBeacon
    navigator.sendBeacon = ({
      sendBeacon: function (url) { return isAdReport(url) ? true : call(beacon, this, arguments) }
    }).sendBeacon
  } catch (e) {}

  // ---- the video started, where its ad was ----

  /*
  An experiment can have the player count an ad the server streams, missing from the schedule taken out
  above, as a blocker: it's turned off in the player's config (only that).
  */
  var flag = 'html5_enable_t1_enf_on_sabr'
  function turnOffFlag (config) {
    try {
      var players = isObject(config) && config.WEB_PLAYER_CONTEXT_CONFIGS
      if (isObject(players)) {
        Object.keys(players).forEach(function (k) {
          var c = players[k]
          if (isObject(c) && typeof c.serializedExperimentFlags === 'string') {
            c.serializedExperimentFlags = c.serializedExperimentFlags.split(flag + '=true').join(flag + '=false')
          }
        })
      }
      var flags = isObject(config) && config.EXPERIMENT_FLAGS
      if (isObject(flags) && flags[flag] === true) flags[flag] = false
    } catch (e) {}
  }
  if (!own(window, 'ytcfg')) {
    var ytcfg
    try {
      define(window, 'ytcfg', {
        get: function () { return ytcfg },
        set: function (value) {
          ytcfg = value
          try {
            if (isObject(value) && typeof value.set === 'function' && typeof value.d === 'function') {
              var set = value.set
              var data = value.d
              value.set = ({
                set: function () {
                  var result = call(set, this, arguments)
                  turnOffFlag(call(data, value, []))
                  return result
                }
              }).set
            }
          } catch (e) {}
        },
        enumerable: true,
        configurable: true
      })
    } catch (e) {}
  }

  /*
  With its ad taken out, the stream can still hold a video for the ad's length, black. A watch page's
  video held is started again, from where the page says if it does: loaded afresh, or in a playlist (a
  mix, say) stopped and played again, which keeps its place in the list. Held is the player
  asked to play and still at its very start with nothing shown most of a second later (buffering, paused
  there, or not begun at all: the player shows the ad's wait each of those ways); or, before it's asked,
  none of the video come in a second, which it otherwise does while it waits for its button. A video waiting for its
  play button (Mini plays nothing by itself unless asked to, Settings) isn't held, and
  is watched until it's played, or the page goes to another. Twice at most a video, and not again for a
  minute; not on YouTube
  Music, whose player goes on by itself.
  */
  var started = Object.create(null)
  var watching = Object.create(null)
  function startedLately (id) { return started[id] && Date.now() - started[id] < 60000 }
  function seconds (t) {
    if (!t) return 0
    if (/^\d+$/.test(t)) return +t
    var m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(t)
    return m ? (+(m[1] || 0)) * 3600 + (+(m[2] || 0)) * 60 + (+(m[3] || 0)) : 0
  }
  var UNSTARTED = -1
  var PLAYING = 1
  var CUED = 5
  /*
  When you last asked for a video to play: a click or a key on the player (its play button, the picture,
  k or the space bar). Only your own: the player trying to start a video by itself, which the browser can
  refuse until you've clicked on the page (Settings > Autoplay), isn't asking.
  */
  var askedAt = 0
  ;['pointerdown', 'keydown'].forEach(function (type) {
    document.addEventListener(type, function (event) {
      var t = event.target
      if (event.isTrusted && t && t.closest && t.closest('#movie_player')) askedAt = Date.now()
    }, true)
  })
  // opened: a video opened from inside YouTube (a click there), which plays by itself when it can
  function startIfHeld (id, opened) {
    if (startedLately(id) || watching[id] || Object.keys(watching).length >= 3) return
    if (window.location.pathname.indexOf('/shorts') === 0 || window.location.hostname.indexOf('music.') === 0) return
    watching[id] = true
    var since = 0
    var starvedSince = 0
    var reloaded = false
    var had = false
    var tries = 0
    var from = Date.now()
    var giveUp = Date.now() + 10 * 60000
    var done = function () { delete watching[id] }
    ;(function look () {
      try {
        if (startedLately(id) || Date.now() > giveUp) return done()
        var query = new URLSearchParams(window.location.search)
        var player = document.getElementById('movie_player')
        var data = player && typeof player.getVideoData === 'function' ? player.getVideoData() : null
        var here = window.location.pathname === '/watch' && query.get('v') === id
        // gone to another video, once the player had this one
        if (had && (!here || !data || data.video_id !== id)) return done()
        if (here && data && data.video_id === id && typeof player.loadVideoById === 'function') {
          had = true
          var video = player.querySelector('video')
          if (video && !video.paused && video.readyState >= 2 && video.currentTime > 0) return done()
          var state = typeof player.getPlayerState === 'function' ? player.getPlayerState() : -1
          var asked = askedAt >= from || (opened && navigator.userActivation && navigator.userActivation.hasBeenActive)
          var noAd = !player.classList.contains('ad-showing')
          var held = !!video && asked && video.currentTime < 0.1 && state !== PLAYING && noAd
          // before it's asked to play: nothing of the video come at all (it comes within a second or two
          // when not held), so it's ready when its button is clicked; once
          var starved = !!video && !asked && !reloaded && video.readyState === 0 && (state === UNSTARTED || state === CUED) && noAd
          since = held ? (since || Date.now()) : 0
          starvedSince = starved ? (starvedSince || Date.now()) : 0
          if ((held && Date.now() - since >= 800) || (starved && Date.now() - starvedSince >= 1000)) {
            // loaded again (in a playlist, stopped and played again, which keeps its place in it); twice at most
            if (starved && !held) reloaded = true
            else tries++
            since = 0
            starvedSince = 0
            var t = query.get('t') || query.get('start')
            if (query.get('list') && typeof player.stopVideo === 'function') {
              player.stopVideo()
              if (asked) player.playVideo()
              if (t) player.seekTo(seconds(t), true)
            } else {
              player.loadVideoById(t ? { videoId: id, startSeconds: seconds(t) } : { videoId: id })
              if (asked) {
                setTimeout(function () {
                  try {
                    var v = player.querySelector('video')
                    if (v && v.paused && v.currentTime < 0.1) player.playVideo()
                  } catch (e) {}
                }, 500)
              }
            }
            if (tries >= 2) {
              done()
              started[id] = Date.now()
              return
            }
          }
        }
      } catch (e) {}
      setTimeout(look, 100)
    })()
  }
  /*
  The first page's video, its ads taken out before the player had it: loaded again in the player, asking for
  it ad-free, before it plays (or started where its ad was, a live one, or where that can't be done).
  */
  document.addEventListener('DOMContentLoaded', function () {
    var id = new URLSearchParams(window.location.search).get('v')
    if (!firstHadAds || !id || window.location.pathname !== '/watch') return
    var first = window.ytInitialPlayerResponse
    var live = isObject(first) && isObject(first.videoDetails) && first.videoDetails.isLive === true
    if (live || !reloadAdFree(id)) startIfHeld(id)
  }, { once: true })

  // ---- an ad that gets through all the same ----

  watchAds()

  /*
  Muted while it shows, and skipped as soon as it can be. Muted by the player (its mute and unMute), not by the
  <video> itself: the player takes a muted <video> for yours, and keeps it as your setting (yt-player-volume),
  so the next video, the next in a playlist, and the next page all started muted. Unmuted once the ad's gone,
  only if Mini muted it, and if a page went while it was muted, by the next one (the mark in local storage).
  */
  function watchAds () {
    var mark = 'mini-shield-muted'
    var store = window.localStorage
    var mutedHere = false
    function playerOf (node) { return node && node.closest ? node.closest('.html5-video-player') : null }
    function remember (on) { try { if (on) store.setItem(mark, '1'); else store.removeItem(mark) } catch (e) {} }
    function unmute (player) {
      try { if (typeof player.isMuted === 'function' && player.isMuted()) player.unMute() } catch (e) {}
      mutedHere = false
      remember(false)
    }
    function watchAd (event) {
      var video = event.target
      if (!(video instanceof HTMLVideoElement)) return
      var player = playerOf(video)
      if (!player || typeof player.mute !== 'function') return
      var isAd = player.classList.contains('ad-showing')
      try {
        if (isAd) {
          if (!mutedHere && !player.isMuted()) {
            mutedHere = true
            remember(true)
            player.mute()
          }
          var skip = player.querySelector('.ytp-skip-ad-button, .ytp-ad-skip-button, .ytp-ad-skip-button-modern')
          if (skip) skip.click()
        } else if (mutedHere) {
          unmute(player)
        }
      } catch (e) {}
    }
    ;['playing', 'timeupdate', 'durationchange', 'emptied'].forEach(function (type) {
      document.addEventListener(type, watchAd, true)
    })
    // a mute Mini left (the page went during an ad): taken back once there's a player, not showing an ad
    var left = false
    try { left = store.getItem(mark) === '1' } catch (e) {}
    if (left) {
      var from = Date.now()
      ;(function look () {
        var player = document.getElementById('movie_player')
        if (player && typeof player.isMuted === 'function' && !player.classList.contains('ad-showing')) return unmute(player)
        if (Date.now() - from < 20000) setTimeout(look, 200)
      })()
    }
  }
}
