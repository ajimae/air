/*
After an update, the first time the new Mini opens: a small card saying it's up to date and what changed, in
a line or two (from What's New, dist/whatsnew.json, which the build makes from CHANGELOG.md), with See what
changed for all of it (Settings › What's New) and "Don't show this after updates" (the showWhatsNewAfterUpdate
setting). Once per version; not on a first install, which has nothing to compare with, nor going back to an
older Mini.
*/
const miniUpdated = {
  // a Mini that has been used before: one installed fresh has nothing to say it's new to
  usedBefore: fs.existsSync(path.join(app.getPath('userData'), 'sessionRestore.json')),

  // the release's lines, as plain text
  plain: function (html) {
    return String(html || '').replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&').trim()
  },

  // its first sentence, without the area it's in ("Command line: …"), short enough for a line
  headline: function (item) {
    let text = miniUpdated.plain(item).replace(/^[^:.]{2,24}:\s+/, '')
    const end = text.search(/[.!?](\s|$)/)
    if (end !== -1) text = text.slice(0, end + 1)
    return text.length > 80 ? text.slice(0, 78).replace(/\s+\S*$/, '') + '…' : text
  },

  // what changed, in a line or two: the release's own summary, or how much is new and fixed and the first new thing
  detail: function (release) {
    if (release.summary) return miniUpdated.plain(release.summary)
    const count = title => release.groups.filter(g => g.title === title).reduce((n, g) => n + g.items.length, 0)
    const added = count('New') + count('Better')
    const fixed = count('Fixed')
    const lines = []
    if (added && fixed) lines.push(l('updatedNewAndFixed').replace('%n', added).replace('%f', fixed))
    else if (added) lines.push(l('updatedNew').replace('%n', added))
    else if (fixed) lines.push(l('updatedFixed').replace('%f', fixed))
    else lines.push(l('updatedSmall'))
    // a version's own short line for it (### Also New), else the first new thing's first sentence
    if (release.also && release.also.length) {
      lines.push(l('updatedNewLine') + miniUpdated.plain(release.also[0]))
      return lines.join('\n')
    }
    const first = release.groups.find(g => g.title === 'New' && g.items.length) || release.groups.find(g => g.items.length)
    if (first) lines.push((first.title === 'New' ? l('updatedNewLine') : '') + miniUpdated.headline(first.items[0]))
    return lines.join('\n')
  },

  check: function () {
    const current = app.getVersion()
    const seen = settings.get('lastVersionSeen')
    if (seen === current) return
    settings.set('lastVersionSeen', current)
    if (!seen && !miniUpdated.usedBefore) return
    if (seen && !miniUpdater.newer(current, seen)) return
    if (settings.get('showWhatsNewAfterUpdate') === false) return
    let release = null
    try {
      release = (JSON.parse(fs.readFileSync(path.join(__dirname, 'dist/whatsnew.json'), 'utf8')).releases || [])[0]
    } catch (e) {}
    miniUpdated.whenWindowReady(function (win) {
      miniUpdated.show(win, release)
    })
  },

  // once the first window has opened and settled (its tabs back), so the card isn't lost behind it
  whenWindowReady: function (callback, tries = 0) {
    const win = windows.getCurrent()
    const contents = win && !win.isDestroyed() && getWindowWebContents(win)
    if (contents && !contents.isLoading()) {
      setTimeout(() => !win.isDestroyed() && callback(win), 1500)
    } else if (tries < 120) {
      setTimeout(() => miniUpdated.whenWindowReady(callback, tries + 1), 500)
    }
  },

  show: async function (win, release) {
    const { response, checked } = await miniDialog.show(win, {
      kind: 'app',
      title: l('updatedTitle').replace('%v', app.getVersion()),
      detail: release ? miniUpdated.detail(release) : l('updatedSmall'),
      buttons: [l('updatedSeeChanges'), l('updatedClose')],
      defaultId: 1,
      cancelId: 1,
      quietId: 0,
      layout: 'notice',
      checkbox: { label: l('updatedDontShow'), checked: false }
    })
    if (checked) settings.set('showWhatsNewAfterUpdate', false)
    if (response === 0 && !win.isDestroyed()) {
      sendIPCToWindow(win, 'addTab', { url: 'mini://app/pages/settings/index.html#whatsnew' })
    }
  }
}

app.whenReady().then(function () {
  miniUpdated.check()
})
