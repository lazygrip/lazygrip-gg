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
        description="Gut feel is not validation. Dummy parsing is not validation. A sequence that feels smooth in the training area can still have structural problems that only appear under real pressure. This section covers how to actually verify your sequence is working, starting with the tools built into GRIP-EMS and ending with Warcraft Logs, which is the only standard that tells you the full picture."
      />

      <GuideSection title="Start with the Repair module">
        <p style={{ marginBottom: 12 }}>
          Before you run any content, run the Repair module. It is the fastest way to catch structural problems that would otherwise waste a key or a raid attempt finding out.
        </p>
        <p style={{ marginBottom: 12 }}>
          GRIP-EMS scans your sequence across 11 diagnostic categories: spells, structure, limits, variables, actions, macro stubs, config, locale, readiness, post-substitution and cross-sequence. That covers things like oversized steps that exceed WoW&apos;s 255-character limit, stale or renamed spells, and missing variables. Each issue gets flagged in the editor with a colored health score badge and most can be fixed in a single click.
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
          A clean repair pass with a green health score badge means the sequence is structurally sound. It does not mean the step ordering and timing are optimal for your spec, and that is what logs are for. Run repair first, then run content, then check logs.
        </p>
        <GuideInfoBox>
          Run /gems repairall after every game patch that touches your spec. Blizzard renames and reshuffles spells with some patches and sequences that were working silently stop working because a spell name no longer resolves. The Repair module catches these and fixes most of them automatically.
        </GuideInfoBox>
        <p style={{ marginTop: 12 }}>
          Two checks arrived in v2.4.24 (released November 28, 2026, per the addon&apos;s own notes). A step that names a talent spell you haven&apos;t taken now shows Spell not learned, and a proc or form spell written outside its proc or form, such as Devour outside Metamorphosis, gets a warning of its own that names the spell to write instead. So if a step you imported lights up with either message, that is the editor telling you the build the sequence was written for and the build you are playing don&apos;t match, which is worth sorting out before you read anything into a log. We read those notes and have not run either check on a live character ourselves.
        </p>
        <p style={{ marginTop: 12 }}>
          v2.4.28 (December 25, 2026) added a third warning called Spell never casts, which is the check for a mistake that is easy to make and hard to see. The game stops a step at its first spell on the global cooldown, so a second spell on the global cooldown written below it in the same step never goes off, and the warning names the version, the steps and both spells, with the advice to give the lower spell a step of its own or to put a condition on the spell above it. Going by its source it classifies each spell&apos;s timing from the game, and only for spells your character knows, so it can tell a spell on the global cooldown from one that is off it, where the Workshop macro checker has no such list and can only note the pattern. Its help text says the game stops at the first spell whether that spell is ready or not, and we have only watched the case where it was ready, in a test on WoW Forever on December 25, 2026, where Claw and then Rake in one macro cast Claw every time and refused Rake all 26 times with the message Not yet recovered. The same release stopped the Repair window from warning about an If block that plays both of its branches, and stopped it from calling a spell tag you typed yourself untranslated. v2.4.29 then put a second place for this kind of problem in front of you, the Health Check page on the <Link href="/guide/settings" style={{ color: 'var(--accent)', textDecoration: 'none' }}>Settings page</Link> of this guide, which pulls the Repair findings together with keys that run nothing, imports that left things out and errors that name EMS.
        </p>
      </GuideSection>

      <GuideSection title="Why logs are the proof standard">
        <p style={{ marginBottom: 12 }}>
          When you are iterating on a sequence, you are making decisions about step order, step frequency, and timing. Your gut tells you the sequence felt good, but your gut does not know whether your primary maintenance buff was up for 94% of the fight or 71%. Logs do.
        </p>
        <p style={{ marginBottom: 12 }}>
          The specific problem with tank and buffer validation is that the consequences of a bad sequence are sometimes invisible in the moment. A sequence with poor defensive uptime does not feel dramatically different on a plus 10 where you are significantly overgearing the content. It shows up on a plus 13 when the healer goes dry covering gaps. Logs let you find those gaps before the key tells you about them the hard way.
        </p>
        <p>
          Target dummies have none of the variables that real content introduces: movement, interrupts, crowd control, latency spikes, or the reaction time that interrupts your keypress rhythm. A sequence that looks perfect on a dummy degrades in live content in ways that are only visible in logs. That is where the gap between a well-structured sequence and a poorly-structured one becomes measurable, because a step you press while moving or stunned still advances and the spell it named simply does not go out.
        </p>
      </GuideSection>

      <GuideSection title="The validation framework for any spec">
        <p style={{ marginBottom: 16 }}>
          The process is the same regardless of what class you play. The targets you are looking for differ, but the method does not.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 20 }}>
          {[
            {
              step: '1',
              title: 'Identify your two or three most important spells',
              desc: "Before you run anything, know what you are measuring. For a tank this is your primary defensive buff and your main damage ability. For a DPS spec it is your highest priority spell and your major cooldown. Check Icy Veins or your spec Discord for the expected casts per minute of each. These are your targets.",
            },
            {
              step: '2',
              title: 'Enable Advanced Combat Logging before the run',
              desc: "In-game, go to System > Network and turn on Advanced Combat Logging, then type /combatlog to start writing the log. Those are two separate things and you need both, and both have to be on before you enter the instance. If you forget either one, the log will not contain the data you need for cast analysis.",
            },
            {
              step: '3',
              title: 'Run at least two sessions at relevant difficulty',
              desc: "Run the content at the difficulty level you are building the sequence for. A plus 10 gives you different data than a plus 13 because mob damage, movement requirements, and latency pressure are different. Two runs at the same difficulty lets you see whether your numbers are consistent or varying, which tells you whether the sequence is stable.",
            },
            {
              step: '4',
              title: 'Upload to Warcraft Logs and pull your cast data',
              desc: "Upload your combat log at warcraftlogs.com, navigate to your report, click on your character to filter to your casts, and go to the Casts tab. Export the CSV. This gives you spell name, cast count, and cast time for every ability you used.",
            },
            {
              step: '5',
              title: 'Compare against your targets',
              desc: "Filter the CSV by each of your key spells. Divide cast count by fight duration in minutes to get casts per minute. Compare against your Icy Veins or SimCraft targets. If you are within 15% of the expected number, the sequence is in the right range. If a spell is more than 20% below target, there is a structural problem. If a spell drops to zero casts entirely, something is blocking it and it needs immediate attention.",
            },
            {
              step: '6',
              title: 'Adjust and rerun',
              desc: "When you find a number that is out of range, trace it back to the sequence structure. A maintenance buff with low uptime usually means the loop is too long for the buff duration, so the step that refreshes it does not come around often enough. It can also mean the refresh sits under a global cooldown spell that is often on cooldown, because that failed cast stops the lines below it on that press. A major cooldown firing late usually means Reset on Combat End is turned off or something is advancing the sequence pre-pull. Make one structural change at a time and rerun before making another, because changing multiple things at once makes it impossible to know which change fixed the problem.",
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
          The example here is the Guardian Druid sequence that <Link href="/guide/building-sequences" style={{ color: 'var(--accent)', textDecoration: 'none', fontWeight: 500 }}>Building sequences</Link> walks through. An earlier version of this page printed target numbers taken from an older Season 1 build, and they&apos;re gone because we can&apos;t stand them up against logs we can link and they didn&apos;t all agree with that build&apos;s own published notes. What you can read straight off a sequence is which steps carry which spell, and so where to look when a number in your own log comes in low. If you&apos;re playing anything other than Guardian Druid the rows aren&apos;t about you, but the shape of the table works for any spec.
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
          To build the equivalent table for your spec, take your two or three highest value spells from the Icy Veins priority list, find their expected CPM or uptime percentage from SimCraft or your spec Discord, and use those as your targets. The diagnostic logic is the same: if a spell is significantly below target, trace it back to the step structure.
        </p>
      </GuideSection>

      <GuideSection title="What bad numbers tell you">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {[
            {
              signal: 'A high-priority spell has significantly lower CPM than expected',
              cause: 'Step spacing is wrong, or the spell sits below a global cooldown spell that is frequently on cooldown, which stops the rest of that press before it reaches your spell. Count how many times that spell appears in your step loop and compare to total steps. If it appears at the right frequency in the sequence but not in the logs, look at the lines above it on that step.',
            },
            {
              signal: 'A maintenance buff shows below 80% uptime',
              cause: 'Steps for that buff are too far apart in the loop, or [combat] guards are incorrectly blocking it. Check that the buff step does not carry a [combat] conditional that prevents it from firing when you need it, and verify the spacing matches the buff duration.',
            },
            {
              signal: 'Your major cooldown is firing late or not on pull',
              cause: 'Reset on Combat End is turned off so the sequence starts mid-loop, or the sequence is advancing pre-pull due to missing [combat] guards on early steps. Check both.',
            },
            {
              signal: 'Numbers look fine on a dummy but fall apart in keys',
              cause: 'Dummies have no movement, interrupts, or latency spikes. On a dummy every press produces a cast, so the loop looks perfect. In a key the presses you spend moving or stunned still advance the sequence and produce nothing, which is where a fragile sequence falls apart and the dummy gives you a false positive.',
            },
            {
              signal: 'A spell drops to zero casts entirely',
              cause: 'A conditional is misconfigured and blocking the spell completely. Check for typos in the spell name, a [known:] conditional for a talent you do not have, or a modifier guard that is preventing the spell from firing under any conditions.',
            },
            {
              signal: 'The editor shows an orange warning on a spell that is actually working',
              cause: 'Some abilities change names mid-combat based on talents or procs, like Raptor Strike becoming Raptor Swipe, Slam turning into Heroic Strike for an Arms Warrior with the Master of Warfare apex talent, or hero talent overrides replacing the base spell name. GRIP-EMS flags these because the stored name no longer matches what is in your spellbook, but the spell still fires correctly. Run /gems repair to confirm the sequence is structurally sound. If repair comes back clean and the spell is casting in logs, the warning is cosmetic and safe to ignore.',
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
          When you import someone else&apos;s sequence, run the same validation process before relying on it in serious content. Published sequences are validated against specific talent builds and specific content levels, and those conditions may not match yours exactly. A sequence validated on one hero talent path with one set of tier bonuses will produce different numbers on a different configuration because the spells and their interactions are different.
        </p>
        <p>
          Sequences on LazyGrip that list a talent string list the one they were validated with, and not every sequence lists one. If your talents do not match, the sequence is worth importing as a structural reference but treat it as a starting point rather than a finished product. Two runs at your target difficulty with log analysis takes about thirty minutes and tells you everything you need to know about whether it needs tuning for your setup.
        </p>
        <GuideInfoBox>
          The validation workflow Slowdog uses for his own sequences is: run the content, export the Warcraft Logs CSV, check the key metrics, adjust one thing if a metric is out of range, rerun. He does not publish one of his own before at least two validated runs at relevant difficulty. Sequences from other authors are only as validated as that author says they are.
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
