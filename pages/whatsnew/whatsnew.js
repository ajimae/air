/*
What's New: the releases in dist/whatsnew.json (made from CHANGELOG.md by scripts/buildWhatsNew.js), newest
first: each a heading with its date (or "pre-release"), its summary, and its groups of lines. The lines are
the build's own HTML from the changelog, escaped there, with only bold, code and links kept.
*/

const releases = document.getElementById('releases')

function draw (data) {
  releases.textContent = ''
  ;(data.releases || []).forEach(function (release) {
    const section = document.createElement('section')
    section.className = 'release'

    const heading = document.createElement('h2')
    const name = document.createElement('span')
    name.textContent = release.title
    heading.appendChild(name)
    if (release.preRelease || release.date) {
      const when = document.createElement('span')
      when.className = 'when'
      when.textContent = release.date || l('whatsNewPreRelease')
      heading.appendChild(when)
    }
    section.appendChild(heading)

    if (release.summary) {
      const summary = document.createElement('p')
      summary.className = 'summary'
      summary.innerHTML = release.summary
      section.appendChild(summary)
    }

    release.groups.forEach(function (group) {
      const title = document.createElement('h3')
      title.textContent = group.title
      section.appendChild(title)
      const list = document.createElement('ul')
      group.items.forEach(function (item) {
        const line = document.createElement('li')
        line.innerHTML = item
        list.appendChild(line)
      })
      section.appendChild(list)
    })

    releases.appendChild(section)
  })
}

document.title = l('whatsNewTitle')
document.querySelectorAll('[data-string]').forEach(el => { el.textContent = l(el.getAttribute('data-string')) })

fetch('../../dist/whatsnew.json')
  .then(response => response.json())
  .then(draw)
  .catch(function () {
    releases.innerHTML = '<p class="empty"></p>'
    releases.firstChild.textContent = l('whatsNewMissing')
  })
