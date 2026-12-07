/*
Where a popover or menu opened from a bar button should point: the button, or, with it hidden (Settings ›
Appearance › Advanced › Buttons in the bar) and opened from the keyboard, where it would be: at the end of
the column's foot or of the bar across the top (end), or at its start (start).
*/
module.exports = function anchorRect (el, side = 'end') {
  const r = el && el.getBoundingClientRect()
  if (r && r.width > 0 && r.height > 0) {
    return r
  }
  const foot = document.getElementById('sidebar-footer').getBoundingClientRect()
  const size = 24
  const left = side === 'start' ? foot.left + 10 : foot.right - 10 - size
  const top = foot.top + (foot.height - size) / 2
  return { left, right: left + size, top, bottom: top + size, width: size, height: size, x: left, y: top }
}
