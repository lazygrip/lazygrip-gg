import type { Metadata } from 'next'
import CopyButton from '@/components/ui/CopyButton'
import Link from 'next/link'
import { ArrowLeft, ExternalLink } from 'lucide-react'
import GuideHeader from '@/components/guide/GuideHeader'
import GuideSection from '@/components/guide/GuideSection'
import GuideInfoBox from '@/components/guide/GuideInfoBox'

export const metadata: Metadata = {
  title: 'Validating Your Work | GRIP-EMS Guide',
  description: 'How to know your GRIP-EMS sequence is actually working. The Repair module as a first-pass diagnostic, and Warcraft Logs CSV exports as the proof standard for any spec.',
  alternates: {
    canonical: 'https://lazygrip.net/guide/validating',
  },
  openGraph: {
    title: 'Validating Your Work | GRIP-EMS Guide',
    description: 'How to know your GRIP-EMS sequence is actually working. The Repair module as a first-pass diagnostic, and Warcraft Logs CSV exports as the proof standard for any spec.',
    url: 'https://lazygrip.net/guide/validating',
    siteName: 'LazyGrip.net',
    type: 'website',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'LazyGrip.net — GRIP-EMS sequences for World of Warcraft' }],
  },
}

export default function ValidatingPage() {
  return (
    <div>
      <GuideHeader
        crumbLabel="Validating your work"
        title="Validating your work"
        description="A sequence that feels smooth on a training dummy can still fall apart in a real fight. Run Repair first, then real content, then check the logs."
      />

      <GuideSection title="Start with the Repair module">
        <p style={{ marginBottom: 12 }}>
          Repair is the quickest way to catch problems before they cost you a key.
        </p>
        <p style={{ marginBottom: 12 }}>
          It checks for things like steps over the 255 character limit, renamed spells, missing variables and (since v2.5.0) brackets that don&apos;t match and slash commands nothing knows, shows a health score in the editor and fixes most issues in one click.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 16 }}>
          {[
            { cmd: '/gems repair <name>', desc: 'Scan and repair a single sequence by name' },
            { cmd: '/gems repairall', desc: 'Scan every sequence you own in one pass' },
            { cmd: '/gems validate', desc: 'Check all sequences specifically for stale or renamed spells' },
            { cmd: '/gems revalidate', desc: 'Re-tags every sequence with current spell IDs, run this after a patch' },
          ].map(item => (
            <div key={item.cmd} style={{ display: 'flex', gap: 12, alignItems: 'baseline', padding: '9px 14px', background: 'var(--bg-primary)', border: '0.5px solid var(--border)', borderRadius: 'var(--radius-md)' }}>
              <code style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--text-xs)', color: 'var(--accent-text)', flexShrink: 0, minWidth: 200 }}>{item.cmd}</code>
              <CopyButton text={item.cmd} label={`Copy ${item.cmd}`} size={12} style={{ alignSelf: 'center' }} />
              <span style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>{item.desc}</span>
            </div>
          ))}
        </div>

        <p>
          A green score means the sequence is built soundly, not that the order and timing are right for your spec. Only logs tell you that.
        </p>
        <GuideInfoBox>
          Run /gems repairall after every patch that touches your spec, because renamed spells can quietly stop working.
        </GuideInfoBox>
        <p style={{ marginTop: 12 }}>
          Watch for two warnings. Spell not learned means your talents don&apos;t match what the sequence was written for. Spell never casts means two global cooldown spells share a step, so the lower one never goes off. A proc or form spell written outside its proc or form also gets a warning, which names the spell to write instead.
        </p>
      </GuideSection>

      <GuideSection title="Why logs are the proof standard">
        <p style={{ marginBottom: 12 }}>
          A sequence can feel good while your main buff is only up 71% of the fight instead of 94%. Logs show that and your gut doesn&apos;t, which matters most on tanks, where gaps only hurt once the content gets hard.
        </p>
        <p>
          Dummies don&apos;t move, interrupt or lag you. In real content a press made while you&apos;re moving or stunned still advances the sequence and casts nothing.
        </p>
      </GuideSection>

      <GuideSection title="The validation framework for any spec">
        <p style={{ marginBottom: 16 }}>
          The targets differ by class but the method doesn&apos;t.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 20 }}>
          {[
            {
              step: '1',
              title: 'Identify your two or three most important spells',
              desc: "For a tank that's your main defensive buff and damage button, for DPS your top spell and major cooldown. Get the expected casts per minute from Icy Veins or your spec Discord.",
            },
            {
              step: '2',
              title: 'Enable Advanced Combat Logging before the run',
              desc: "Turn on Advanced Combat Logging under System > Network, then type /combatlog. You need both, before you enter the instance.",
            },
            {
              step: '3',
              title: 'Run at least two sessions at relevant difficulty',
              desc: "Use the difficulty you're building for. Two runs tell you whether the numbers hold steady.",
            },
            {
              step: '4',
              title: 'Upload to Warcraft Logs and pull your cast data',
              desc: "At warcraftlogs.com, open your report, click your character, go to Casts and export the CSV.",
            },
            {
              step: '5',
              title: 'Compare against your targets',
              desc: "Divide casts by fight length in minutes. Within 15% of your target is fine, more than 20% under means something is wrong in the structure, and zero means something is blocking the spell.",
            },
            {
              step: '6',
              title: 'Adjust and rerun',
              desc: "Trace the bad number back to the steps (the list below helps), change one thing and run it again.",
            },
          ].map(item => (
            <div key={item.step} style={{ display: 'flex', gap: 16, padding: '14px 16px', background: 'var(--bg-primary)', border: '0.5px solid var(--border)', borderRadius: 'var(--radius-md)' }}>
              <div style={{ width: 26, height: 26, borderRadius: '50%', background: 'var(--accent)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 'var(--text-xs)', fontWeight: 600, flexShrink: 0 }}>
                {item.step}
              </div>
              <div>
                <div style={{ fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6 }}>{item.title}</div>
                <div style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', lineHeight: 1.65 }}>{item.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </GuideSection>

      <GuideSection title="Worked example: applying the framework to a real build">
        <p style={{ marginBottom: 16 }}>
          Here&apos;s where each spell sits in the Guardian Druid sequence from <Link href="/guide/building-sequences" style={{ color: 'var(--accent)', textDecoration: 'none', fontWeight: 500 }}>Building sequences</Link>, so you know where to look when a number comes in low.
        </p>

        <div style={{ background: 'var(--bg-primary)', border: '0.5px solid var(--border)', borderRadius: 'var(--radius-md)', overflow: 'hidden', marginBottom: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 2fr', gap: 1, background: 'var(--border)' }}>
            {['Metric', 'Where it is', 'What it tells you'].map(h => (
              <div key={h} style={{ padding: '10px 14px', background: 'var(--bg-secondary)', fontSize: 'var(--text-xs)', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{h}</div>
            ))}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 1, background: 'var(--border)' }}>
            {[
              ['Ironfur uptime', 'Steps 1, 5 and 10', 'The time between those steps depends on how fast you press, so gaps in the buff are a spacing or pace question first.'],
              ['Thrash casts', 'Steps 2, 6 and 11', 'All three are plain /cast lines with no conditions.'],
              ['Maul casts', 'Steps 3, 7 and 12', 'Steps 3 and 12 are castsequence lines that only send Maul when it is Maul\'s turn, and a Maul that fails leaves them waiting.'],
              ['Lunar Beam casts', 'Step 4', 'It appears nowhere else, so if it never shows up start with that line and your talents.'],
              ['Barkskin casts', 'Step 1, and Key Press with Ctrl held', 'Step 1 sends it in combat on its own, so expect casts you didn\'t ask for.'],
              ['Berserk timing', 'Step 9', 'It only sends in combat, and when it comes up depends on which step you pulled on. With these talents the editor shows it as Incarnation: Guardian of Ursoc.'],
            ].map(([metric, target, note], i) => (
              <div key={i} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 2fr', gap: 1, background: 'var(--border)' }}>
                <div style={{ padding: '10px 14px', background: 'var(--bg-primary)', fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', fontWeight: 500 }}>{metric}</div>
                <div style={{ padding: '10px 14px', background: 'var(--accent-subtle)', fontSize: 'var(--text-sm)', color: 'var(--accent)' }}>{target}</div>
                <div style={{ padding: '10px 14px', background: 'var(--bg-primary)', fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', lineHeight: 1.6 }}>{note}</div>
              </div>
            ))}
          </div>
        </div>

        <p>
          For your own spec, do the same with your two or three biggest spells.
        </p>
      </GuideSection>

      <GuideSection title="What bad numbers tell you">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {[
            {
              signal: 'A high-priority spell has significantly lower CPM than expected',
              cause: 'It isn\'t in enough steps, or it sits below a global cooldown spell that\'s often on cooldown, which stops that press before it gets there.',
            },
            {
              signal: 'A maintenance buff shows below 80% uptime',
              cause: 'Its steps are too far apart for the buff\'s duration, or a [combat] condition is blocking it.',
            },
            {
              signal: 'Your major cooldown is firing late or not on pull',
              cause: 'Reset on Combat End is off so you start mid loop, or early steps lack [combat] and the sequence moves before the pull.',
            },
            {
              signal: 'Numbers look fine on a dummy but fall apart in keys',
              cause: 'Movement, stuns and lag. Those presses still advance the sequence and cast nothing.',
            },
            {
              signal: 'A spell drops to zero casts entirely',
              cause: 'Check the spell name for typos, any [known:] condition for a talent you don\'t have and any modifier condition.',
            },
            {
              signal: 'The editor shows an orange warning on a spell that is actually working',
              cause: 'Talents and procs can rename a spell in combat. If /gems repair comes back clean and the logs show it casting, ignore the warning.',
            },
          ].map(item => (
            <div key={item.signal} style={{ padding: '14px 16px', background: 'var(--bg-primary)', border: '0.5px solid var(--border)', borderRadius: 'var(--radius-md)' }}>
              <div style={{ fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6 }}>{item.signal}</div>
              <div style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', lineHeight: 1.65 }}>{item.cause}</div>
            </div>
          ))}
        </div>
      </GuideSection>

      <GuideSection title="Validating a sequence you did not write">
        <p style={{ marginBottom: 12 }}>
          Check an imported sequence the same way before you trust it, because it was tested on the author&apos;s talents, gear and content, not yours.
        </p>
        <p>
          If the page lists a talent string and yours differs, treat the sequence as a starting point.
        </p>
        <GuideInfoBox>
          Slowdog doesn&apos;t publish one of his own before two logged runs. Other authors&apos; sequences are only as tested as they say they are.
        </GuideInfoBox>
      </GuideSection>

      <div style={{ padding: '14px 18px', background: 'var(--bg-primary)', border: '0.5px solid var(--border)', borderRadius: 'var(--radius-md)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <span style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>Ready to find a validated sequence to start from?</span>
        <Link href="/browse" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 'var(--text-sm)', color: 'var(--accent)', textDecoration: 'none', fontWeight: 500 }}>
          Browse sequences <ExternalLink size={12} />
        </Link>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-start', paddingTop: 16, borderTop: '0.5px solid var(--border)' }}>
        <Link href="/guide/from-gse" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 'var(--text-sm)', color: 'var(--text-tertiary)', textDecoration: 'none' }}>
          <ArrowLeft size={14} /> Coming from GSE
        </Link>
      </div>
    </div>
  )
}
