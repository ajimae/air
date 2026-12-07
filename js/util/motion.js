/*
Motion, as Mini moves things: whether to move at all (macOS's Reduce Motion stills every animation in
Mini, as in Search), and the easing almost everything eases with (quick out, gentle landing).
*/
const query = window.matchMedia('(prefers-reduced-motion: reduce)')

module.exports = {
  // Reduce Motion is on: things change in place, without moving
  reduced: () => query.matches,
  ease: 'cubic-bezier(0.2, 0.8, 0.2, 1)'
}
