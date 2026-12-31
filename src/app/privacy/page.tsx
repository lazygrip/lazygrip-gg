import type { Metadata } from 'next'
import PageHeader from '@/components/ui/PageHeader'
import Card from '@/components/ui/Card'

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'What LazyGrip.net collects, how it is used, which third-party services are involved, and how to exercise your rights.',
  alternates: {
    canonical: 'https://lazygrip.net/privacy',
  },
  openGraph: {
    title: 'Privacy Policy',
    description: 'What LazyGrip.net collects, how it is used, which third-party services are involved, and how to exercise your rights.',
    url: 'https://lazygrip.net/privacy',
    siteName: 'LazyGrip.net',
    type: 'website',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'LazyGrip.net — GRIP-EMS sequences for World of Warcraft' }],
  },
}

const SECTIONS = [
  {
    title: 'Overview',
    body: <p>LazyGrip.net runs on Supabase for the database and authentication, Cloudflare for hosting, and Google Analytics for visitor statistics. This page covers what data we collect, what we do with it, and what rights you have. We do not sell your information.</p>,
  },
  {
    title: 'What We Collect',
    body: (
      <>
        <p>When you create an account with email we collect your email address and the username you pick. If you sign in with Discord, Discord passes us your Discord ID, email, name and picture, and if you sign in with Battle.net we get an account ID from Blizzard and no email or name. We store whatever you post to the site, sequences, comments, and ratings, along with anything you choose to put on your profile (a picture, a banner, a bio, links, a BattleTag). We also collect basic usage data like page views and sequence view counts to understand how the site is being used.</p>
        <p style={{ marginTop: 12 }}>When you view a sequence or copy its import string we keep your IP address next to that sequence so the counts can&apos;t be padded, and it gets cleared out after about two days.</p>
        <p style={{ marginTop: 12 }}>We do not collect payment information. The site is free and there is nothing to pay for.</p>
      </>
    ),
  },
  {
    title: 'How We Use It',
    body: <p>Your data is used to identify you on the site, show your username on content you post, send account notifications like password resets, keep the site running, and catch abuse. We do not use it for advertising and we do not share it with ad networks.</p>,
  },
  {
    title: 'Third-Party Services',
    body: <p>Supabase handles the database and authentication. Your account data and content live there. Cloudflare handles hosting, sees each request on its way through and may keep request logs. Google Analytics counts visits to the site and receives the visit data described under Cookies below. When a private message is reported, an alert goes to a private Discord channel that only the site owner can see. The alert has the usernames involved and the reason the reporter gave, and it does not include the text of the message.</p>,
  },
  {
    title: 'Discord',
    body: (
      <>
        <p>Discord is part of how the site works. When you publish or update a sequence it gets posted to a forum channel on the GRIP-EMS Discord with its title, details, import string, link and your public name, and comments travel both ways between the sequence page and that thread (your display name and picture go along with yours). The bot over there, which the author of GRIP-EMS runs, is told when a sequence is published, changed or deleted, gets your site account ID and your Discord ID if you&apos;ve linked one, and can look up which site account goes with which Discord account.</p>
        <p style={{ marginTop: 12 }}>You can switch off comment syncing for your sequences in your profile settings, but that doesn&apos;t stop a published sequence from being posted, and deleting something here doesn&apos;t pull back what&apos;s already on Discord.</p>
      </>
    ),
  },
  {
    title: 'Private Messages',
    body: (
      <>
        <p>Members can send each other private messages. Those messages are stored in our database so the other person can read them, and only the two people in a conversation can read it through the site. They are not end-to-end encrypted, so do not send passwords or anything you would not want the other person to keep.</p>
        <p style={{ marginTop: 12 }}>We do not read private messages as a matter of routine. If someone reports a message, we can look at that message and the conversation around it to deal with the report. Block lists and reports are stored along with the messages. When an account is deleted, its messages go with it, which removes those conversations for the other person as well.</p>
      </>
    ),
  },
  {
    title: 'Cookies',
    body: (
      <>
        <p>We use two kinds of cookies. The first keeps you logged in, and members can't use the site without it. The second comes from Google Analytics, which we run so we can see how many people visit and which pages actually get read, and it sets a couple of cookies in your browser (their names start with _ga) and sends the visit data to Google, so that part is a third-party service and we're not going to pretend it isn't.</p>
        <p style={{ marginTop: 12 }}>We don't run ads, we don't sell anything about you, and the analytics aren't tied to your account on our side. If you'd rather skip it you can block those cookies in your browser or use Google's opt-out browser add-on, and the site works exactly the same either way.</p>
      </>
    ),
  },
  {
    title: 'Your Rights',
    body: (
      <p>
        You can update your profile from your profile page anytime. You can delete sequences and comments you have posted. If you want your account and personal data fully removed, email{' '}
        <a href="mailto:admin@lazygrip.net" style={{ color: 'var(--accent)', textDecoration: 'none' }}>admin@lazygrip.net</a>{' '}
        with your username and we will take care of it within 30 days.
      </p>
    ),
  },
  {
    title: 'Data Retention',
    body: <p>We keep your account data and content as long as your account is open. When your account is deleted your personal information goes from the site with it, though anything already posted to Discord stays there unless it gets removed over there. Some anonymized usage data may stick around for analytics.</p>,
  },
  {
    title: 'Children',
    body: (
      <p>
        This site is not for anyone under 13 and we do not knowingly collect information from children under 13. If you think a child has submitted information to the site contact us at{' '}
        <a href="mailto:admin@lazygrip.net" style={{ color: 'var(--accent)', textDecoration: 'none' }}>admin@lazygrip.net</a>{' '}
        and we will remove it.
      </p>
    ),
  },
  {
    title: 'Changes',
    body: <p>We can update this policy. The date at the top will reflect when it last changed. Continued use of the site after updates means you accept the updated policy.</p>,
  },
  {
    title: 'Contact',
    body: <p>Questions go to <a href="mailto:admin@lazygrip.net" style={{ color: 'var(--accent)', textDecoration: 'none' }}>admin@lazygrip.net</a>.</p>,
  },
]

export default function PrivacyPage() {
  return (
    <div style={{ maxWidth: 720, margin: '0 auto', padding: '40px 24px' }}>
      <PageHeader title="Privacy Policy" description={<span style={{ color: 'var(--text-muted)' }}>Last updated: December 31, 2026</span>} />

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16, fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', lineHeight: 1.8 }}>
        {SECTIONS.map(section => (
          <Card key={section.title} style={{ padding: '20px 24px' }}>
            <h2 style={{ fontSize: 'var(--text-base)', fontWeight: 500, color: 'var(--text-primary)', marginBottom: 10 }}>{section.title}</h2>
            {section.body}
          </Card>
        ))}
      </div>
    </div>
  )
}
