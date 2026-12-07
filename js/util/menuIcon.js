/*
One of Mini's icons (its Hugeicons drawing on the 24px grid, js/util/iconDrawings.js) as a picture for a native menu: drawn at
twice the size, so it's sharp on a Retina screen (main/remoteMenu.js shows it at half), and in black, so
macOS can tint it to suit the menu. Each is drawn once.
*/

const drawn = {}

function menuIcon (paths, strokeWidth = 1.75) {
  const key = strokeWidth + paths
  if (drawn[key]) {
    return drawn[key]
  }
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="#000" stroke-width="' + strokeWidth + '" stroke-linecap="round" stroke-linejoin="round">' + paths + '</svg>'
  drawn[key] = new Promise(function (resolve) {
    const img = new Image()
    img.onload = function () {
      const canvas = document.createElement('canvas')
      canvas.width = 32
      canvas.height = 32
      canvas.getContext('2d').drawImage(img, 0, 0, 32, 32)
      resolve(canvas.toDataURL('image/png'))
    }
    img.onerror = () => resolve(undefined)
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  })
  return drawn[key]
}

module.exports = menuIcon
