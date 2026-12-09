/*
Site Information › Connection is secure › Show Certificate… (js/navbar/siteMenu.js), as Search's: the
system's own certificate sheet for the site's certificate (on macOS, the one with Trust and Details).

The certificate is kept as each site's connection is checked: every session's verify step sees it, and
hands the decision straight back to Chromium's own check (-3), so nothing about what's trusted changes.
One per host, the most recent; a few hundred at most.
*/

const siteCertificates = {
  byHost: new Map(), // host -> { certificate, valid }
  limit: 400,
  keep: function (host, certificate, valid) {
    siteCertificates.byHost.delete(host)
    siteCertificates.byHost.set(host, { certificate, valid })
    if (siteCertificates.byHost.size > siteCertificates.limit) {
      siteCertificates.byHost.delete(siteCertificates.byHost.keys().next().value)
    }
  },
  watch: function (ses) {
    try {
      ses.setCertificateVerifyProc(function (request, callback) {
        if (request.hostname && request.certificate) {
          siteCertificates.keep(request.hostname, request.certificate, request.errorCode === 0)
        }
        callback(-3)
      })
    } catch (e) {
      console.warn('certificates not watched', e)
    }
  }
}

app.on('session-created', siteCertificates.watch)

// whether there's a certificate to show for a host, and whether it checked out
ipc.handle('siteCertificateInfo', function (e, host) {
  const kept = siteCertificates.byHost.get(host)
  return kept ? { has: true, valid: kept.valid, issuer: kept.certificate.issuerName, expires: kept.certificate.validExpiry } : { has: false }
})

ipc.on('showSiteCertificate', function (e, host) {
  const kept = siteCertificates.byHost.get(host)
  const win = windows.windowFromContents(e.sender)?.win
  if (!kept || !win || typeof electron.dialog.showCertificateTrustDialog !== 'function') {
    return
  }
  electron.dialog.showCertificateTrustDialog(win, {
    certificate: kept.certificate,
    message: l('siteCertificateMessage').replace('%s', host)
  }).catch(err => console.warn('certificate sheet', err))
})
