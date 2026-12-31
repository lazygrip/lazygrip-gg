import type { NextRequest } from 'next/server'

export const dynamic = 'force-dynamic'

// The same shape sanitizeStorageImageUrl accepts: <profile uuid>.<image ext>.
// Anything else is refused, so this cannot be used to fetch arbitrary paths.
const NAME_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpe?g|webp|gif|avif)$/i
const IMAGE_TYPE_RE = /^image\/(png|jpeg|webp|gif|avif)\b/i

const notFound = () => new Response('Not found', { status: 404 })

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ bucket: string; name: string }> },
) {
  const { bucket, name } = await params
  if ((bucket !== 'avatars' && bucket !== 'banners') || !NAME_RE.test(name)) return notFound()

  // ?t= changes on every upload, so a URL carrying it never changes content.
  const t = request.nextUrl.searchParams.get('t')
  const version = t && /^\d{1,16}$/.test(t) ? t : null
  const file = `${bucket}/${name}${version ? `?t=${version}` : ''}`

  // caches.default only exists on Cloudflare; elsewhere this just passes through.
  const cache = (globalThis as { caches?: { default?: Cache } }).caches?.default
  const key = new Request(new URL(`/pic/${file}`, request.url).toString())
  const hit = await cache?.match(key)
  if (hit) return hit

  const upstream = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${file}`)
  const type = upstream.headers.get('content-type') ?? ''
  if (!upstream.ok || !IMAGE_TYPE_RE.test(type)) return notFound()

  const response = new Response(await upstream.arrayBuffer(), {
    headers: {
      'Content-Type': type,
      'Cache-Control': version ? 'public, max-age=31536000, immutable' : 'public, max-age=86400',
      'X-Content-Type-Options': 'nosniff',
    },
  })
  await cache?.put(key, response.clone())
  return response
}
