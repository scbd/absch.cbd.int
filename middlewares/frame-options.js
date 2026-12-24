// Framing policy for embeddable pages (widgets.js iframes).
//
// `X-Frame-Options: ALLOW` is not a browser value: it is a sentinel for the scbd-nginx
// proxy, whose iframe-mapping.inc drops the header when the upstream sends ALLOW and
// adds SAMEORIGIN when the upstream sends nothing. Removing it re-enables SAMEORIGIN.

// Share/embed pages stay frameable by any site (third-party widget hosts).
const iframeAllowedUrls = [/^\/((ar|en|es|fr|ru|zh)\/)?share\/embed/]

// Routes frameable with ?embed=true. widgets.js can frame any same-origin `data-url` page (oembed.js
// passes any clearing-house URL through), but only search and record pages are opened here.
// Other pages (e.g. /countries/<code>) stay SAMEORIGIN and render blank in cross-origin embedders.
const embedRoute = /^\/((ar|en|es|fr|ru|zh)\/)?(search|database)(\/|\?|$)/

// Those routes are frameable only by these embedders: the cbd-events app (iOS/Android WebViews) and cbd.int sites.
// *.cbddev.xyz is deliberately absent: the app has no staging-awareness flag (only API_URL defaults), so
// adding it would open production to dev origins.
const embedFrameAncestors = [
  "'self'",
  'https://*.cbd.int',
  'capacitor://localhost',
  'https://localhost'
]

// Parse the raw query, not req.query: qs turns `[embed]=true` into embed='true', but the client's
// $location.search() does not, so auth would load inside the frame.
function isEmbedRequest (url) {
  const embed = new URLSearchParams(url.split('?').slice(1).join('?')).getAll('embed')
  return embed.length === 1 && embed[0] === 'true'
}

export function setFrameOptions (req, res) {
  if (iframeAllowedUrls.some(url => url.test(req.url))) {
    res.setHeader('X-Frame-Options', 'ALLOW')
    return
  }

  // Embed pages run without auth (app/components/scbd-angularjs-services/services/authentication.js:13
  // skips the accounts authorize iframe when `embed` is set), so framing them cannot drive authenticated
  // actions. That client check is the load-bearing control: keep it if you widen embedRoute.
  if (isEmbedRequest(req.url) && embedRoute.test(req.url)) {
    res.setHeader('X-Frame-Options', 'ALLOW')
    res.setHeader('Content-Security-Policy', `frame-ancestors ${embedFrameAncestors.join(' ')}`)
  }
}
