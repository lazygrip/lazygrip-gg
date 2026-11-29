import { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'
import { createPublicClient } from '@/lib/supabase/public'
import SequencePageClient from './SequencePageClient'
import { fetchSequencePage } from '@/lib/sequence-server'
import { stripHtml } from '@/lib/html-text'
import { getClassById, CONTENT_TYPES } from '@/lib/wow-data'
import { jsonLdString } from '@/lib/json-ld'
import { sequenceLead, sequenceSeoTitle } from '@/lib/sequence-seo'

type Props = {
  params: Promise<{ slug: string }>
}

// No revalidate and no generateStaticParams: the root layout needs a fresh CSP nonce on
// every response (see src/lib/csp.ts), so sequence pages are rendered per request rather
// than prerendered and cached. Both used to live here to keep these pages warm.

// Resolves a slug through slug_aliases if it doesn't match a published
// sequence directly. Shared by generateMetadata and the page component so
// both agree on the same redirect target -- metadata (canonical URL, OG
// tags) must point at the same place the actual page redirects to, or a
// crawler following the canonical tag and a browser following the redirect
// would land on different signals for the same request.
async function resolveAliasedSlug(slug: string): Promise<string | null> {
  const supabase = createPublicClient()
  const { data: alias } = await supabase
    .from('slug_aliases')
    .select('sequences!inner(slug, status)')
    .eq('old_slug', slug)
    .eq('sequences.status', 'published')
    .maybeSingle()
  return (alias?.sequences as unknown as { slug: string } | null)?.slug ?? null
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params;
  const supabase = createPublicClient()

  const { data: sequence } = await supabase
    .from('sequences')
    // !sequences_author_id_fkey: required as of migration 030 -- see
    // sequence-server.ts's fetchSequencePage for the full explanation.
    .select('title, description, class_name, spec_name, hero_talent, content_type, patch_version, game_version, author:profiles!sequences_author_id_fkey(username)')
    .eq('slug', params.slug)
    .eq('status', 'published')
    .single()

  if (!sequence) {
    // Not found under this exact slug -- check slug_aliases before treating
    // it as truly gone. If it resolves, point metadata at the corrected
    // URL rather than describing a page that's about to redirect out from
    // under a crawler.
    const aliasedSlug = await resolveAliasedSlug(params.slug)
    if (aliasedSlug) {
      return {
        alternates: { canonical: `https://lazygrip.net/sequences/${aliasedSlug}` },
      }
    }
    return {
      title: 'Sequence Not Found',
      description: 'This sequence could not be found.',
    }
  }

  const contentLabels: Record<string, string> = {
    raid: 'Raid',
    mythic_plus: 'Mythic+',
    pvp: 'PvP',
    solo: 'Solo',
  }

  const contentLabel = contentLabels[sequence.content_type] ?? sequence.content_type
  const specPart = sequence.spec_name ? `${sequence.spec_name} ` : ''
  const heroTalentPart = sequence.hero_talent ? ` — ${sequence.hero_talent}` : ''
  const patchPart = sequence.patch_version ? ` | ${sequence.patch_version}` : ''
  const authorName = (sequence.author as any)?.username
  const authorPart = authorName ? ` by ${authorName}` : ''

  const title = sequenceSeoTitle(sequence)

  const plainDescription = sequence.description
    ? stripHtml(sequence.description).slice(0, 155)
    : `${specPart}${sequence.class_name}${heroTalentPart} one-button macro for ${contentLabel}${authorPart}${patchPart}. A free GRIP-EMS sequence to import on LazyGrip.net.`

  const keywords = [
    'GRIP-EMS',
    'one-button macro',
    `${sequenceLead(sequence)} macro`,
    'WoW macro',
    sequence.class_name,
    sequence.spec_name,
    sequence.hero_talent,
    contentLabel,
    'World of Warcraft',
    'GSE alternative',
    sequence.patch_version,
  ].filter(Boolean).join(', ')

  return {
    title,
    description: plainDescription,
    keywords,
    openGraph: {
      title,
      description: plainDescription,
      url: `https://lazygrip.net/sequences/${params.slug}`,
      siteName: 'LazyGrip.net',
      type: 'article',
      images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'LazyGrip.net — GRIP-EMS sequences for World of Warcraft' }],
    },
    twitter: {
      card: 'summary',
      title,
      description: plainDescription,
    },
    alternates: {
      canonical: `https://lazygrip.net/sequences/${params.slug}`,
    },
  }
}

// Builds this sequence's JSON-LD: a BreadcrumbList (Home > Browse > class >
// title, so search results show that trail instead of the raw URL) and a
// SoftwareApplication block carrying an aggregateRating when the sequence
// actually has one. SoftwareApplication is the type Google's own structured-
// data documentation lists as eligible for review/rating rich results, and
// it's the honest fit here: a GRIP-EMS sequence is literally an importable
// piece of macro configuration, not an article about one. aggregateRating is
// omitted entirely rather than sent as zeros when rating_count is 0 --
// Google's guidelines require a rating to reflect real submitted reviews,
// and this site's own ratings are exactly that, so there's nothing to fake
// and nothing to hide either.
function buildSequenceJsonLd(seq: import('@/types').Sequence, canonicalUrl: string) {
  const classInfo = getClassById(seq.class_id)
  const contentLabel = CONTENT_TYPES.find(c => c.value === seq.content_type)?.label ?? seq.content_type
  const authorName = seq.author?.display_name || seq.author?.username

  const breadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://lazygrip.net' },
      { '@type': 'ListItem', position: 2, name: 'Browse', item: 'https://lazygrip.net/browse' },
      ...(classInfo
        ? [{ '@type': 'ListItem', position: 3, name: classInfo.name, item: `https://lazygrip.net/browse/${classInfo.slug}` }]
        : []),
      { '@type': 'ListItem', position: classInfo ? 4 : 3, name: seq.title, item: canonicalUrl },
    ],
  }

  const description = seq.description
    ? stripHtml(seq.description).slice(0, 500)
    : `${seq.spec_name ? `${seq.spec_name} ` : ''}${seq.class_name} GRIP-EMS sequence for ${contentLabel}${authorName ? ` by ${authorName}` : ''}. Free to import.`

  const softwareApplication: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: seq.title,
    description,
    url: canonicalUrl,
    applicationCategory: 'GameApplication',
    operatingSystem: 'World of Warcraft',
    ...(authorName ? { author: { '@type': 'Person', name: authorName } } : {}),
    datePublished: seq.created_at,
    dateModified: seq.updated_at,
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: 0, priceCurrency: 'USD' },
  }

  if (seq.rating_count && seq.rating_count > 0 && seq.avg_score != null) {
    softwareApplication.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: seq.avg_score,
      ratingCount: seq.rating_count,
      bestRating: 10,
      worstRating: 1,
    }
  }

  return [breadcrumb, softwareApplication]
}

export default async function SequencePage(props: Props) {
  const params = await props.params
  const initial = await fetchSequencePage(params.slug)

  // A corrected slug (see slug_aliases / the 2026-08-08 untitled-draft
  // backfill) redirects here rather than rendering a not-found page. Next's
  // redirect() throws internally and is caught by the framework -- this is
  // the standard pattern, not an unhandled exception.
  // permanentRedirect (308), not redirect (307): an alias means the sequence moved
  // for good, and a temporary redirect tells Google to keep indexing the old URL.
  if (initial.status === 'redirect') {
    permanentRedirect(`/sequences/${initial.slug}`)
  }

  // A slug that resolves nowhere (no published row, no alias) must answer 404.
  // Rendering the client's "Sequence not found" shell here returned HTTP 200 with
  // `index, follow` and no canonical, which Search Console reported as soft 404s and
  // as duplicates of each other (four URLs on 2026-11-29, including re-slugged
  // sequences whose old URLs Google already knew). 'unavailable' is different: it is
  // an error path, so it still falls through and lets the client fetch.
  if (initial.status === 'not-found') {
    notFound()
  }

  const jsonLdBlocks = initial.status === 'ok'
    ? buildSequenceJsonLd(initial.data.sequence, `https://lazygrip.net/sequences/${params.slug}`)
    : []

  return (
    <>
      {jsonLdBlocks.map((block, i) => (
        <script
          key={i}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLdString(block) }}
        />
      ))}
      <SequencePageClient key={params.slug} initial={initial} />
    </>
  )
}
