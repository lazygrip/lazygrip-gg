import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Check a Macro or Sequence',
  description: 'Paste a WoW macro, a GRIP-EMS string or a GSE export and see what cannot work before you play it: steps over the 255-character limit, spells on the wrong class or missing from the game.',
  alternates: {
    canonical: 'https://lazygrip.net/workshop/check',
  },
  openGraph: {
    title: 'Check a Macro or Sequence',
    description: 'Paste a WoW macro, a GRIP-EMS string or a GSE export and see what cannot work before you play it.',
    url: 'https://lazygrip.net/workshop/check',
    siteName: 'LazyGrip.net',
    type: 'website',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'LazyGrip.net — GRIP-EMS sequences for World of Warcraft' }],
  },
}

export default function WorkshopCheckLayout({ children }: { children: React.ReactNode }) {
  return children
}
