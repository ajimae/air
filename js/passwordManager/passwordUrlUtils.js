const ipaddr = require('ipaddr.js')

// domains that hand out subdomains to different people (a short list of the common ones)
const sharedHosts = ['github.io', 'gitlab.io', 'vercel.app', 'netlify.app', 'pages.dev', 'workers.dev', 'web.app', 'firebaseapp.com',
  'herokuapp.com', 'onrender.com', 'fly.dev', 'glitch.me', 'repl.co', 'replit.app', 'appspot.com', 'azurewebsites.net',
  'cloudfront.net', 'amazonaws.com', 'blogspot.com', 'wordpress.com', 'tumblr.com', 'neocities.org', 'surge.sh', 'ngrok.io',
  'ngrok-free.app', 'railway.app', 'deno.dev', 'myshopify.com', 'webflow.io', 'framer.app', 'notion.site', 'substack.com']

const PasswordUrlUtils = {
  urlSupportedForPasswordManagement: function (url) {
    const isSecureProtocol = ['https:', 'file:'].includes(url.protocol)

    const isLocalAddress =
  url.hostname === 'localhost' ||
  (ipaddr.isValid(url.hostname) && [
    'private',
    'loopback',
    'linkLocal',
    'uniqueLocal'
  ].includes(ipaddr.parse(url.hostname).range()))

    return isSecureProtocol || isLocalAddress
  },
  /*
  The site a host belongs to: its registrable part (spacefix.io for app.spacefix.io, example.co.uk for
  www.example.co.uk), so a login saved on one part of a site is offered on the others. Without a full
  public-suffix list, a short second label before a country code (co.uk, com.au) counts as part of it.
  */
  siteOf: function (host) {
    host = (host || '').toLowerCase().replace(/^www\./, '')
    if (ipaddr.isValid(host) || !host.includes('.')) {
      return host
    }
    const labels = host.split('.')
    const last = labels[labels.length - 1]
    const second = labels[labels.length - 2]
    let keep = (last.length === 2 && labels.length > 2 && (second.length <= 3 || ['gov', 'org', 'net', 'com', 'edu', 'ac', 'co'].includes(second))) ? 3 : 2
    // hosting where each subdomain belongs to someone else (alice.github.io, bob.github.io): each one
    // its own site, so a login saved on one is never offered on another's
    if (sharedHosts.includes(labels.slice(-keep).join('.')) && labels.length > keep) {
      keep++
    }
    return labels.slice(-keep).join('.')
  },
  getSavedKeyForUrl: function (url) {
    const hostname = url.hostname
    if (hostname.startsWith('www.')) {
      return hostname.replace('www.', '')
    } else {
      return hostname
    }
  }
}

module.exports = PasswordUrlUtils
