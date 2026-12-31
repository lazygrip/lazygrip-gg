// Avatars and banners are shown through /pic on our own domain, so Cloudflare
// keeps a copy and Supabase (5 GB a month of cached downloads on Free) is asked
// rarely. Only what is DRAWN changes; the database keeps the Supabase URL.
// Pass a URL that already went through sanitizeAvatarUrl / sanitizeBannerUrl.
const PUBLIC_PICTURE_RE = /\/storage\/v1\/object\/public\/(avatars|banners)\/([^/?#]+)(\?t=\d+)?$/

export function pictureSrc(url: string): string {
  const match = url.match(PUBLIC_PICTURE_RE)
  return match ? `/pic/${match[1]}/${match[2]}${match[3] ?? ''}` : url
}
