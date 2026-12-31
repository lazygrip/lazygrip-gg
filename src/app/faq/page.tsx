import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import PageHeader from '@/components/ui/PageHeader'
import Card from '@/components/ui/Card'
import { jsonLdString } from '@/lib/json-ld'

export const metadata: Metadata = {
  title: 'GRIP-EMS FAQ',
  description: 'Common questions about GRIP-EMS and LazyGrip.net: importing sequences, whether one-button macros are allowed, accounts, and privacy.',
  alternates: {
    canonical: 'https://lazygrip.net/faq',
  },
  openGraph: {
    title: 'GRIP-EMS FAQ',
    description: 'Common questions about GRIP-EMS and LazyGrip.net: importing sequences, whether one-button macros are allowed, accounts, and privacy.',
    url: 'https://lazygrip.net/faq',
    siteName: 'LazyGrip.net',
    type: 'website',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'LazyGrip.net — GRIP-EMS sequences for World of Warcraft' }],
  },
}

type FaqItem = {
  q: string
  a: ReactNode
  // Set only on items whose visual `a` is JSX (an embedded link) rather than
  // plain text -- see the FAQPage JSON-LD below, which needs a plain string
  // and can't stringify JSX into anything a search engine would want.
  aPlain?: string
}

const GROUPS: { heading: string; items: FaqItem[] }[] = [
  {
    heading: 'About GRIP-EMS',
    items: [
      {
        q: 'What is GRIP-EMS?',
        a: 'It is a World of Warcraft addon that moves through a sequence of your spells one step each time you press a key. You build the sequence, bind it to a key and do the pressing yourself. It is available on CurseForge, Wago and WoWInterface and it is free.',
      },
      {
        q: 'Is it allowed by Blizzard?',
        a: (
          <>
            Nobody at Blizzard has ruled on GRIP-EMS or any sequencer like it by name. The closest thing to guidance is a December 2019 Customer Support reply saying one action per keypress is the rule, and the same rep said they wouldn&apos;t ever touch anything that did more than the game&apos;s own systems allow, so it isn&apos;t a green light. With GRIP-EMS you do the pressing and each press moves the sequence one step, though a step can hold several lines like any macro and the game decides what goes out. That is a reading of the available evidence, not a Blizzard approval, and the full source-by-source breakdown, with dates and links, is on the guide.{' '}
            <a href="/guide/blizzard-and-addons" style={{ color: 'var(--accent)', textDecoration: 'none', fontWeight: 500 }}>What Blizzard has said about addons like GRIP-EMS</a>
          </>
        ),
        aPlain: 'Nobody at Blizzard has ruled on GRIP-EMS or any sequencer like it by name. The closest thing to guidance is a December 2019 Customer Support reply saying one action per keypress is the rule, and the same rep said they wouldn\'t ever touch anything that did more than the game\'s own systems allow, so it isn\'t a green light. With GRIP-EMS you do the pressing and each press moves the sequence one step, though a step can hold several lines like any macro and the game decides what goes out. That is a reading of the available evidence, not a Blizzard approval. See https://lazygrip.net/guide/blizzard-and-addons for the full breakdown with dates and links.',
      },
      {
        q: 'Where do I learn how to build sequences?',
        a: (
          <>
            The LazyGrip guide covers installation, settings, how the step engine works, building sequences from scratch, and validating your work against logs.{' '}
            <a href="/guide" style={{ color: 'var(--accent)', textDecoration: 'none', fontWeight: 500 }}>lazygrip.net/guide</a>
          </>
        ),
        // Plain-text stand-in for the FAQPage JSON-LD below -- Google's rich-
        // result guidelines want a plain-text answer, and JSX with an <a>
        // inside doesn't stringify into anything readable on its own.
        aPlain: 'The LazyGrip guide covers installation, settings, how the step engine works, building sequences from scratch, and validating your work against logs. See https://lazygrip.net/guide.',
      },
      {
        q: 'I need help with the addon itself.',
        a: (
          <>
            <p style={{ margin: 0 }}>
              The GRIP-EMS Discord is the fastest place to get help. The developer is in there along with the rest of the community.{' '}
              <a href="https://discord.gg/temptingus" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)', textDecoration: 'none', fontWeight: 500 }}>discord.gg/temptingus</a>
            </p>
            <p style={{ marginTop: 8 }}>
              The community also has a subreddit for discussion, sharing sequences, and general GRIP-EMS questions.{' '}
              <a href="https://www.reddit.com/r/GRIPEMS/" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)', textDecoration: 'none', fontWeight: 500 }}>r/GRIPEMS</a>
            </p>
          </>
        ),
        aPlain: 'The GRIP-EMS Discord is the fastest place to get help: https://discord.gg/temptingus. The community also has a subreddit for discussion and sharing sequences: https://www.reddit.com/r/GRIPEMS/.',
      },
    ],
  },
  {
    heading: 'Using LazyGrip.net',
    items: [
      {
        q: 'How do I import a sequence?',
        a: 'Copy the GRIP import string from the sequence page, go in-game, type /gems import, and paste it. Done.',
      },
      {
        q: 'How do I post a sequence?',
        a: 'Create a free account, click Post Sequence in the header, fill in your class and spec, paste your GRIP export string, and it goes live.',
      },
      {
        q: 'Can I edit or delete something I posted?',
        a: 'Yes. Open your sequence page while logged in and the Edit and Delete buttons are there. Only you can see them. Delete asks for confirmation before it removes anything.',
      },
      {
        q: 'How do I save a sequence?',
        a: 'Hit the Save button on any sequence page. Your saved sequences show up on your profile.',
      },
      {
        q: 'If a sequence was imported from another macro tool, does it still show who originally made it?',
        a: 'Yes. When the Workshop imports a sequence from another macro tool, it locks in the original author’s name at import time. That name carries through to the published page as "Originally created by," and the Workshop does not let it be edited away, no matter who posts the sequence here.',
      },
      {
        q: 'Should I worry about other addons interfering with GRIP-EMS?',
        a: 'LazyGrip.net does not control what other addons on your machine do, and this site has no visibility into your WoW installation beyond whatever export string you paste in. As general good practice with any addon, it is worth keeping an occasional backup of your WTF folder’s SavedVariables, so nothing you have built is ever one bad update away from gone.',
      },
    ],
  },
  {
    heading: 'Account and Privacy',
    items: [
      {
        q: 'Is this free?',
        a: 'Yes. Browsing, posting, saving, and commenting are all free and there are no paid tiers.',
      },
      {
        q: 'How do I delete my account?',
        a: (
          <>
            Email{' '}
            <a href="mailto:admin@lazygrip.net" style={{ color: 'var(--accent)', textDecoration: 'none', fontWeight: 500 }}>admin@lazygrip.net</a>
            {' '}with your username and we will remove your account and data within 30 days.
          </>
        ),
        aPlain: 'Email admin@lazygrip.net with your username and we will remove your account and data within 30 days.',
      },
      {
        q: 'Who runs LazyGrip.net?',
        a: 'LazyGrip.net is a community site, independently owned and operated. It is not an official GRIP-EMS site, and it is not affiliated with or endorsed by Blizzard Entertainment. The GRIP-EMS developer contributes code to the site as a collaborator, by arrangement, and holds neither ownership nor administrative control over the site or its repository.',
      },
    ],
  },
]

// Every item's answer is either already plain text (a: string) or carries an
// aPlain override for the JSX ones -- see FaqItem above. typeof item.a ===
// 'string' is the fallback rather than String(item.a), which would stringify
// a JSX element into '[object Object]' for any item someone adds later
// without remembering to set aPlain.
function faqPageJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: GROUPS.flatMap(group => group.items).map(item => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.aPlain ?? (typeof item.a === 'string' ? item.a : ''),
      },
    })).filter(q => q.acceptedAnswer.text.length > 0),
  }
}

export default function FAQPage() {
  return (
    <div style={{ maxWidth: 720, margin: '0 auto', padding: '40px 24px' }}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdString(faqPageJsonLd()) }}
      />
      <PageHeader title="Frequently Asked Questions" description="About LazyGrip.net and GRIP-EMS." />

      <div style={{ display: 'flex', flexDirection: 'column', gap: 32 }}>
        {GROUPS.map(group => (
          <div key={group.heading}>
            <h2 style={{ fontSize: 'var(--text-xs)', fontWeight: 500, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 12 }}>
              {group.heading}
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {group.items.map(item => (
                <Card key={item.q} padding="md" style={{ padding: '20px 24px' }}>
                  <h3 style={{ fontSize: 'var(--text-sm)', fontWeight: 500, color: 'var(--text-primary)', marginBottom: 10 }}>{item.q}</h3>
                  <div style={{ fontSize: 'var(--text-base)', color: 'var(--text-secondary)', lineHeight: 1.7 }}>{item.a}</div>
                </Card>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
