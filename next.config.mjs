// Same origin proxy.js forwards to; see that file for why the API is proxied.
// Where pages may load things from and send data to. 'unsafe-inline' for
// scripts because Next.js writes inline scripts without a nonce, so this
// can't stop code already inside a page; it stops loading outside scripts
// and sending data (like a login token) to outside sites.
const SUPABASE = 'https://shrsxgzrdbxlptwzuevb.supabase.co'
const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === 'production' ? '' : " 'unsafe-eval'"} https://8x8.vc https://va.vercel-scripts.com`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${SUPABASE} https://lh3.googleusercontent.com`,
  "font-src 'self' data:",
  `connect-src 'self' ${SUPABASE} wss://shrsxgzrdbxlptwzuevb.supabase.co`,
  'frame-src https://8x8.vc',
  "media-src 'self' blob:",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  'report-uri /api/csp-report',
].join('; ')

const API_ORIGIN = process.env.API_ORIGIN || 'https://linguaxchange-backend-production.up.railway.app'

// Base64 uploads bigger than a Vercel function accepts. proxy.js's matcher
// excludes exactly these; keep the two lists in sync.
const UPLOAD_ROUTES = [
  '/api/classes/:id/materials-pdf',
  '/api/resources/:id/pdf',
  '/api/users/:id/avatar',
  '/api/users/:id/certificate',
  '/api/reports',
]

/** @type {import('next').NextConfig} */
const nextConfig = {
  // The rewritten guides are read from their markdown at request time
  // (lib/guideSource.js); this ships those files with the page's server code.
  outputFileTracingIncludes: {
    '/resources/[language]/[level]': ['./docs/resources/*.md'],
    '/guide-outline': ['./docs/resources/*.md'],
  },
  // Study guides are served from gongbuleng.com/guides/... rather than
  // from the Supabase project hostname they are actually stored on.
  //
  // A rewrite, not a redirect: the address bar stays on our domain, so a
  // guide someone links to or bookmarks builds authority for this site
  // rather than for supabase.co. The guides are the SEO asset — they are in
  // the sitemap and submitted to Search Console — and pointing that at a
  // storage provider's domain gives the benefit away.
  //
  // Uploading is unchanged: the admin panel still writes to the same bucket.
  // Only the address people see is different.
  // Until 2026-09 the site sent only HSTS; the API already had helmet's set.
  //
  // - frame-ancestors / X-Frame-Options: no other site may frame these
  //   pages, which closes clickjacking (an invisible framed "Join class" or
  //   "Delete account" under a decoy button). Nothing here frames its own
  //   pages. This does not touch the Jitsi video iframe the classroom embeds:
  //   these govern who may frame us, not what we frame.
  // - nosniff: a response is only ever run as the type it declares.
  // - Referrer-Policy: other sites get the origin, never the path. The
  //   participation record's URL is its credential (/record/<token>), so a
  //   full-URL referrer would hand the token to every third party the page
  //   loads. Modern browsers default to this; the header makes it a floor.
  //
  // Deliberately absent: Permissions-Policy (the classroom iframe needs
  // camera, microphone and screen share delegated to 8x8.vc) and a full CSP
  // (inline Next scripts, Supabase, Google sign-in, analytics and Jitsi
  // would all need allow-listing — a separate, testable change).
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
          // Watch only for now: browsers report what this would block to
          // /api/csp-report (logged as [CSP] on the backend) and block
          // nothing. Once a week of reports is clean, rename the key to
          // Content-Security-Policy to enforce it.
          { key: 'Content-Security-Policy-Report-Only', value: CSP },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ]
  },

  // The Saved teachers page became a tab on People (2026-12-01). Old links,
  // bookmarks and tips land on that tab instead of a 404.
  async redirects() {
    return [{ source: '/saved-teachers', destination: '/people?tab=saved', permanent: true }]
  },

  async rewrites() {
    return [
      {
        source: '/guides/:file',
        destination:
          'https://shrsxgzrdbxlptwzuevb.supabase.co/storage/v1/object/public/resources/:file',
      },
      // Upload routes reach the API through a plain rewrite rather than
      // proxy.js, which skips them: a function's request body is capped at
      // 4.5MB on Vercel, a rewrite's is not (a 14.5MB body went through).
      ...UPLOAD_ROUTES.map(source => ({ source, destination: `${API_ORIGIN}${source}` })),
    ]
  },
};

export default nextConfig;
