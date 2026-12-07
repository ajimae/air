/*
YouTube without ads, as Search's Shield has it: its ads aren't separate requests a list can block (they come
from YouTube itself, described in the same answer as the video), so they're taken out of that answer before
the player reads it. In the page's own world, before its scripts run, on YouTube's pages only, and only while
ads are blocked there (Settings > Privacy, and the site's shield: main/filtering.js answers youtubeShield).
The rest is done elsewhere: the ad requests the player still makes are blocked (main/filtering.js), and the
sponsored tiles, banners and promoted videos are hidden (main/cosmeticFiltering.js).
*/
;(function () {
  if (!/(^|\.)youtube\.com$/.test(window.location.hostname)) return
  var on = false
  try {
    on = ipc.sendSync('youtubeShield', window.location.href)
  } catch (e) {}
  if (!on) return
  try {
    electron.contextBridge.executeInMainWorld({ func: youtubeShieldInPage })
  } catch (e) {}
})()

// sent to the page as its source: it can use nothing from here
function youtubeShieldInPage () {
  'use strict'
  // the page's own, taken before it runs: what it puts in their place later is never what's called here
  var call = Reflect.apply
  var has = Object.prototype.hasOwnProperty
  var define = Object.defineProperty
  var isArray = Array.isArray
  var own = function (o, key) { return call(has, o, [key]) }
  var isObject = function (o) { return o !== null && typeof o === 'object' && !isArray(o) }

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

  // an answer, or the few the page reads at once; whatever happens, the page gets back what it asked for
  function clean (value) {
    try {
      var list = isArray(value) ? value.slice(0, 8) : [value]
      list.forEach(function (o) {
        if (!isObject(o)) return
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
    define(JSON, 'parse', {
      value: ({ parse: function (text, reviver) { return clean(call(parse, JSON, arguments)) } }).parse,
      writable: true,
      enumerable: false,
      configurable: true
    })
  } catch (e) {}
  try {
    var json = Response.prototype.json
    var then = Promise.prototype.then
    define(Response.prototype, 'json', {
      value: ({ json: function () { return call(then, call(json, this, []), [clean]) } }).json,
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
  // the first page's video, its ad taken out before the player had it
  document.addEventListener('DOMContentLoaded', function () {
    var id = new URLSearchParams(window.location.search).get('v')
    if (firstHadAds && id && window.location.pathname === '/watch') startIfHeld(id)
  }, { once: true })

  // ---- an ad that gets through all the same ----

  // muted while it shows, and skipped as soon as it can be
  var muted = new WeakMap()
  function watchAd (event) {
    var video = event.target
    if (!(video instanceof HTMLVideoElement)) return
    var player = video.closest('.html5-video-player')
    var isAd = !!player && player.classList.contains('ad-showing')
    try {
      if (isAd) {
        if (!muted.has(video)) {
          muted.set(video, video.muted)
          video.muted = true
        }
        var skip = player.querySelector('.ytp-skip-ad-button, .ytp-ad-skip-button, .ytp-ad-skip-button-modern')
        if (skip) skip.click()
      } else if (muted.has(video)) {
        video.muted = muted.get(video)
        muted.delete(video)
      }
    } catch (e) {}
  }
  ;['playing', 'timeupdate', 'durationchange', 'emptied'].forEach(function (type) {
    document.addEventListener(type, watchAd, true)
  })
}
