import { readGuide } from '../../lib/guideSource'
import { outlineOf } from '../../lib/guideOutline'

// GET /guide-outline?language=ES&level=A2 — a guide's "I can" list and its
// practice topics, for the dashboard's Progress tab. Not under /api: that
// path goes to the backend (proxy.js). The guide files are traced into this
// route's bundle in next.config.mjs.
export function GET(request) {
  const params = new URL(request.url).searchParams
  const guide = readGuide(params.get('language') || '', params.get('level') || '')
  return Response.json(outlineOf(guide), { headers: { 'Cache-Control': 'public, max-age=3600' } })
}
