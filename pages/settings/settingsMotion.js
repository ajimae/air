/*
Motion for Settings' choices, as in Search: in each row of options (Site icons / Letters / None, the
blocking levels, ...) one highlight slides to the chosen option rather than jumping. It follows the
choice however it's made: a click, the keyboard, or a setting changed elsewhere and shown here.
*/
(function () {
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

  function place (group, animate) {
    var thumb = group.querySelector('.segmented-thumb')
    var checked = group.querySelector('input:checked')
    var label = checked && group.querySelector('label[for="' + checked.id + '"]')
    // nothing chosen, or not on screen yet (a page not shown has no size): nothing to place
    if (!label || !label.offsetWidth) {
      thumb.style.opacity = label ? thumb.style.opacity : '0'
      return
    }
    thumb.classList.toggle('still', !animate || reduceMotion.matches)
    thumb.style.width = label.offsetWidth + 'px'
    thumb.style.transform = 'translateX(' + label.offsetLeft + 'px)'
    thumb.style.opacity = '1'
  }

  var groups = Array.from(document.querySelectorAll('.segmented'))
  groups.forEach(function (group) {
    var thumb = document.createElement('span')
    thumb.className = 'segmented-thumb still'
    thumb.setAttribute('aria-hidden', 'true')
    group.insertBefore(thumb, group.firstChild)
    group.classList.add('has-thumb')

    group.addEventListener('change', function () {
      place(group, true)
    })
    // shown (its page opened): in place at once. Resized while on screen (the chosen label turning bold,
    // a narrower window): it keeps sliding, rather than cutting short the slide under way
    var wasShown = false
    new ResizeObserver(function () {
      var shown = group.offsetWidth > 0
      place(group, wasShown && shown)
      wasShown = shown
    }).observe(group)
  })

  // choices set from the saved settings (or changed elsewhere) without a click
  var lastChecked = new Map()
  function follow () {
    groups.forEach(function (group) {
      var checked = group.querySelector('input:checked')
      if (lastChecked.get(group) !== checked) {
        var first = !lastChecked.has(group)
        lastChecked.set(group, checked)
        place(group, !first)
      }
    })
  }
  settings.onLoad(function () {
    follow()
    settings.listen(follow)
  })
})()
