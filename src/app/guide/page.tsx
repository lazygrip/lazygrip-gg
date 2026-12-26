import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, BookOpen, Wrench, Layers, GitBranch, ScrollText, BarChart2, SlidersHorizontal, Sparkles, AlertTriangle, Scale } from 'lucide-react'
import GuideSection from '@/components/guide/GuideSection'
import GuideImage from '@/components/guide/GuideImage'
import Card from '@/components/ui/Card'

export const metadata: Metadata = {
  title: 'The GRIP-EMS Guide',
  description: 'A practical guide to installing, building, and validating GRIP-EMS sequences for World of Warcraft. Written by a Mythic+ player who validates everything in logs.',
  alternates: {
    canonical: 'https://lazygrip.net/guide',
  },
  openGraph: {
    title: 'The GRIP-EMS Guide',
    description: 'A practical guide to installing, building, and validating GRIP-EMS sequences for World of Warcraft. Written by a Mythic+ player who validates everything in logs.',
    url: 'https://lazygrip.net/guide',
    siteName: 'LazyGrip.net',
    type: 'website',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'LazyGrip.net — GRIP-EMS sequences for World of Warcraft' }],
  },
}

const sections = [
  {
    href: '/guide/installation',
    icon: Wrench,
    time: '5 min',
    title: 'Installation',
    desc: "Download, enable and check your settings. Start here, or come here if nothing fires.",
  },
  {
    href: '/guide/settings',
    icon: SlidersHorizontal,
    time: '6 min',
    title: 'Settings',
    desc: "Queue window, click rate, keybind conflicts and the health check.",
  },
  {
    href: '/guide/how-it-works',
    icon: Layers,
    time: '6 min',
    title: 'How it works',
    desc: "One press, one step. Read this before you build anything.",
  },
  {
    href: '/guide/features-and-behavior',
    icon: Sparkles,
    time: '9 min',
    title: 'Features and behavior',
    desc: "Pause, resets, versions, imports and sharing. Look up what you need.",
  },
  {
    href: '/guide/building-sequences',
    icon: BookOpen,
    time: '14 min',
    title: 'Building sequences',
    desc: "A real Guardian Druid Mythic+ sequence, step by step.",
  },
  {
    href: '/guide/from-gse',
    icon: GitBranch,
    time: '6 min',
    title: 'Coming from GSE',
    desc: "What’s different and how to bring your sequences over.",
  },
  {
    href: '/guide/validating',
    icon: BarChart2,
    time: '7 min',
    title: 'Validating your work',
    desc: "Repair first, then logs.",
  },
  {
    href: '/guide/blizzard-and-addons',
    icon: Scale,
    time: '6 min',
    title: 'Blizzard and addons',
    desc: "What Blizzard has and hasn’t said about macros and addons.",
  },
  {
    href: '/guide/wow-forever',
    icon: AlertTriangle,
    time: '3 min',
    title: 'WoW: Forever',
    desc: "Whether GRIP-EMS runs on WoW: Forever, which has been live since November 4, what was confirmed on the beta and on the live client at launch, where the early SavedVariables bug stands, and what Blizzard has said about addons there. Updated as the game changes.",
  },
  {
    href: '/guide/ems-changelog',
    icon: ScrollText,
    time: 'Every release',
    title: 'EMS-Changelog',
    desc: "Every GRIP-EMS release since the first beta, in Sataana's own words, with a picker that shows what you missed since your version.",
  },
]

export default function GuidePage() {
  return (
    <div>
      <div style={{ marginBottom: 36 }}>
        {/* Anchor — same layered-glow badge treatment as the homepage mark, scaled down to
            page-header size, so this reads as part of the same design language instead of
            a plain text title. */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 18 }}>
          <div style={{ position: 'relative', width: 44, height: 44, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div aria-hidden style={{ position: 'absolute', width: 84, height: 84, borderRadius: '50%', background: 'radial-gradient(circle, var(--accent-subtle) 0%, transparent 70%)' }} />
            <div style={{ position: 'relative', width: 44, height: 44, borderRadius: 12, background: 'var(--accent-subtle)', border: '0.5px solid rgba(29,158,117,0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <BookOpen size={20} style={{ color: 'var(--accent)' }} />
            </div>
          </div>
          <h1 style={{ fontSize: 28, fontWeight: 700, letterSpacing: '-0.03em', lineHeight: 1.2, color: 'var(--text-primary)' }}>
            The GRIP-EMS Guide
          </h1>
        </div>
        <p style={{ fontSize: 'var(--text-lg)', fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.5, maxWidth: 620, marginBottom: 14 }}>
          How to install GRIP-EMS, build a sequence and check that it works, from a player who logs his own before publishing them.
        </p>
        <p style={{ fontSize: 'var(--text-base)', color: 'var(--text-secondary)', lineHeight: 1.75, maxWidth: 620 }}>
          New here? Start with <Link href="/guide/installation" style={{ color: 'var(--accent)', textDecoration: 'none', fontWeight: 500 }}>Installation</Link>. Coming from another sequencer? Start with <Link href="/guide/from-gse" style={{ color: 'var(--accent)', textDecoration: 'none', fontWeight: 500 }}>Coming from GSE</Link>. If GRIP-EMS is missing from your AddOns list after a patch, update it. Newer features are often described from the addon&apos;s release notes, and we haven&apos;t tried every one in game.
        </p>

        <GuideImage
          src="/guide/hero-editor.png"
          alt="The GRIP-EMS sequence editor open on a real sequence in the game"
          caption="The GRIP-EMS editor, mid-sequence. Every screenshot in this guide is pulled from a real character, not a mockup."
          maxWidth={620}
        />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 48 }}>
        {sections.map(s => {
          const Icon = s.icon
          return (
            <Card key={s.href} href={s.href} padding="sm">
              <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
                <div style={{ width: 34, height: 34, borderRadius: 'var(--radius-sm)', background: 'var(--accent-subtle)', border: '0.5px solid rgba(29,158,117,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <Icon size={16} style={{ color: 'var(--accent)' }} />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                    <span style={{ fontSize: 'var(--text-base)', fontWeight: 600, color: 'var(--text-primary)' }}>{s.title}</span>
                    <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', background: 'var(--bg-tertiary)', border: '0.5px solid var(--border)', borderRadius: 99, padding: '1px 8px' }}>{s.time}</span>
                  </div>
                  <p style={{ fontSize: 'var(--text-base)', color: 'var(--text-secondary)', lineHeight: 1.65, margin: 0 }}>{s.desc}</p>
                </div>
                <ArrowRight size={14} style={{ color: 'var(--text-muted)', flexShrink: 0, marginTop: 10 }} />
              </div>
            </Card>
          )
        })}
      </div>

      <GuideSection title="Before you open the editor">
        <p style={{ marginBottom: 12 }}>
          GRIP-EMS runs a rotation you&apos;ve already worked out, it doesn&apos;t work one out for you.
        </p>
        <p style={{ marginBottom: 12 }}>
          So before you build, check Icy Veins or your spec Discord and answer four things. What&apos;s your top priority spell? Which cooldown can&apos;t you miss on the pull? Which spells can be skipped when they aren&apos;t ready? And do you need a different version for different content?
        </p>
        <p>
          <Link href="/guide/building-sequences" style={{ color: 'var(--accent)', textDecoration: 'none', fontWeight: 500 }}>Building sequences</Link> shows how those answers turn into a sequence.
        </p>
      </GuideSection>

      <GuideSection title="About the sequences on this site">
        <p style={{ marginBottom: 12 }}>
          Some sequences here list the content, difficulty and talents they were tested with and many don&apos;t. If yours don&apos;t match, or none are listed, treat it as a starting point and test it before serious content.
        </p>
      </GuideSection>

      {/* CTA — same pill-with-icon-badge chrome as the homepage action row, so the "go do
          the thing" moment looks like it belongs to the same site instead of a generic
          outline button. */}
      <div style={{ padding: '14px 18px', background: 'var(--bg-primary)', border: '0.5px solid var(--border)', borderRadius: 'var(--radius-md)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>The GRIP-EMS Guide</span>
        <Link
          href="/guide/installation"
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 10,
            background: 'var(--bg-tertiary)', border: '0.5px solid var(--border-strong)',
            borderRadius: 99, padding: '6px 14px 6px 6px',
            fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--text-primary)',
            textDecoration: 'none',
          }}
        >
          <span style={{ width: 22, height: 22, borderRadius: '50%', background: 'var(--accent-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent)', flexShrink: 0 }}>
            <ArrowRight size={12} />
          </span>
          Start with Installation
        </Link>
      </div>
    </div>
  )
}
