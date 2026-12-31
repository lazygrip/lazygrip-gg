import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, ArrowLeft } from 'lucide-react'
import GuideHeader from '@/components/guide/GuideHeader'
import GuideSection from '@/components/guide/GuideSection'
import GuideInfoBox from '@/components/guide/GuideInfoBox'
import GuideCode, { GuideCommand } from '@/components/guide/GuideCode'

export const metadata: Metadata = {
  title: 'Coming from GSE | GRIP-EMS Guide',
  description: 'If you use GSE (Gnome Sequencer Enhanced) and are evaluating GRIP-EMS, this section covers how step advancement actually works, what transfers automatically, and what to watch for.',
  alternates: {
    canonical: 'https://lazygrip.net/guide/from-gse',
  },
  openGraph: {
    title: 'Coming from GSE | GRIP-EMS Guide',
    description: 'If you use GSE (Gnome Sequencer Enhanced) and are evaluating GRIP-EMS, this section covers how step advancement actually works, what transfers automatically, and what to watch for.',
    url: 'https://lazygrip.net/guide/from-gse',
    siteName: 'LazyGrip.net',
    type: 'website',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'LazyGrip.net — GRIP-EMS sequences for World of Warcraft' }],
  },
}

export default function FromGsePage() {
  return (
    <div>
      <GuideHeader
        crumbLabel="Coming from GSE"
        title="Coming from GSE"
        description="If you use GSE (Gnome Sequencer Enhanced) and are evaluating whether to switch, this section is written specifically for you. GSE works and a lot of good sequences exist for it. The reason to use GRIP-EMS is the structure you can build into a sequence and the diagnostic tooling around it, plus the fact that every feature is free. This is not a pitch, it is an honest breakdown of what is different."
      />

      <GuideSection title="Getting your sequences into GRIP-EMS">
        <p style={{ marginBottom: 14 }}>
          GRIP-EMS imports GSE sequences, and there are four ways to do it.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
          {[
            {
              title: 'Option 1: In-game migration (recommended)',
              desc: "With GSE installed and enabled alongside GRIP-EMS, open /gems and click Migrate, or type /gems migrate. It brings your sequences with your changes, your variables, macros and keys (v2.4.28 and later), and a report in chat says what came across and what didn't. Keys you already use in EMS stay as they are, untick Take over my settings if you don't want your GSE click rate and reset settings, and timed pauses really wait now (one click pauses come in switched off). Keys come across for every spec and loadout (both talent groups on Forever since v2.5.0), but action bar buttons are only filled for the spec and loadout you're in, so switch and migrate again to fill the others. We haven't run it ourselves.",
            },
            {
              title: 'Option 2: The saved file on your PC (when the data is closed)',
              desc: "If GSE is uninstalled, or the game won't let GRIP-EMS read its data (the release notes expect that from patch 12.2), the Migrate button shows you the steps instead: type /reload, open griphub.dev/ems/convert, choose the file it names, copy the string and paste it into /gems import.",
            },
            {
              title: 'Option 3: Clipboard import',
              desc: "Export from GSE, run /gems import and paste. You get a preview where you can skip, replace or rename each sequence, and one paste can hold several strings (v2.4.28 and later). GSE's own export leaves out sequences that came from its website, so use Option 1 or 2 for those.",
            },
            {
              title: 'Option 4: Convert it on LazyGrip first',
              desc: "Paste the GSE export into the Convert tool in the Workshop and you get a GRIP-EMS string back, with a short report of what came across and the original author kept on the sequence. No account is needed and nothing you paste is saved. Then run /gems import in game and paste the result.",
            },
          ].map(opt => (
            <div key={opt.title} style={{ padding: '14px 16px', background: 'var(--bg-primary)', border: '0.5px solid var(--border)', borderRadius: 'var(--radius-md)' }}>
              <div style={{ fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6 }}>{opt.title}</div>
              <div style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', lineHeight: 1.65 }}>{opt.desc}</div>
            </div>
          ))}
        </div>

        <p>
          After importing, run <GuideCommand>/gems repairall</GuideCommand>. It checks every sequence and fixes most format differences on its own, which beats finding them mid-pull.
        </p>
        <GuideInfoBox>
          Some GSE sequences have steps over WoW&apos;s 255 character limit. Repair flags them, and you fix it by splitting the step in two.
        </GuideInfoBox>
        <GuideInfoBox>
          GRIP-EMS stores spells as IDs, so a sequence built on an English client shows up in your language.
        </GuideInfoBox>
      </GuideSection>

      <GuideSection title="How advancement actually works">
        <p style={{ marginBottom: 14 }}>
          GRIP-EMS moves one step per keypress and doesn&apos;t wait for the cast to land. If a /cast line has a global cooldown spell that&apos;s still on cooldown, the lines under it don&apos;t fire and that press comes up empty. A spell off the global cooldown doesn&apos;t block, and a line whose conditional is false is skipped. Only one global cooldown spell goes out per press, so a second one lower in the same step is wasted, and Repair warns you about it (Spell never casts).
        </p>
        <p style={{ marginBottom: 14 }}>
          So loop length costs you something. On a 30 step loop it&apos;s thirty presses between visits to a step, and a press that came up empty isn&apos;t retried. If a defensive has to come around sooner, shorten the loop, move the step earlier or give it a per-step interval.
        </p>
      </GuideSection>

      <GuideSection title="What is different between the two addons">
        <p style={{ marginBottom: 14 }}>
          I haven&apos;t compared the two feature by feature, so this is what GRIP-EMS has, not what GSE lacks.
        </p>
        <p style={{ marginBottom: 14 }}>
          Keybinds are set inside GRIP-EMS per spec and switch when you do. It has Sequential, Priority, Reverse Priority and Random step functions, a Repair tool that fixes stale spells after a patch, and a Tempo Advisor that recommends a click rate from how you play.
        </p>
      </GuideSection>

      <GuideSection title="Things that trip up switchers specifically">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {[
            {
              title: 'Looking for the action bar button',
              desc: "The keybind is how you run a sequence: open it in the editor, go to the Keybind tab and press a key. Every sequence also gets a macro named GEMS: plus its name, which you can drag to a bar. Since v2.4.30 that macro casts from the bar, but lines like /castsequence, /startattack, /targetenemy and /run only run from the key set in EMS, so bind a key first.",
            },
            {
              title: 'Keybind set but nothing fires',
              desc: "Update GRIP-EMS first. Then run /gems health (v2.4.29 and later), which lists keys that run something else or nothing and says what to do about each.",
            },
            {
              title: 'An opener that keeps repeating',
              desc: "A Sequential sequence loops, so an opener at step 1 comes round every pass. Guard it with something like [nocombat], or turn on Reset on Combat End so each pull starts at step 1.",
            },
            {
              title: 'Reverse Priority for finisher steps',
              desc: "In GRIP-EMS Reverse Priority gives the last step most of the presses and the front very few, which is rarely what a finisher rotation wants. Rebuild it as Sequential, or use Priority with your most-pressed spells at the front. If you imported a GSE Reverse Priority loop before v2.4.25, import it again.",
            },
            {
              title: 'Spell names after a patch',
              desc: "Patches rename spells and steps quietly stop working. Run /gems validate after a patch that touches your spec, then /gems repairall.",
            },
            {
              title: 'IF blocks whose condition is Lua',
              desc: "These import since v2.4.28, but the Lua won't run until you allow it. After importing, a window shows you all the code it brought: read it, because it's someone else's code running inside your game. Allow This Code turns it on and Not Now leaves it off.",
            },
          ].map(item => (
            <div key={item.title} style={{ padding: '14px 16px', background: 'var(--bg-primary)', border: '0.5px solid var(--border)', borderRadius: 'var(--radius-md)' }}>
              <div style={{ fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6 }}>{item.title}</div>
              <div style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', lineHeight: 1.65 }}>{item.desc}</div>
            </div>
          ))}
        </div>
      </GuideSection>

      <GuideSection title="When it does something odd, start here">
        <p style={{ marginBottom: 14 }}>
          Find the symptom that matches. Most of these come from public reports and not our own testing.
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 14 }}>
          {[
            {
              title: 'You pressed the key and nothing happened',
              desc: "Check the Keybind tab shows the key you think you set. Then turn GSE off or clear its binding for that key, /reload and try again. Still nothing? Bind a plain letter for one test to see whether it's the sequence or the key.",
            },
            {
              title: 'The key makes your character yell the macro name and cast nothing',
              desc: "Look in every step for a stray space or line break in front of a spell, which turns the line into chat. If you can't find one, delete the sequence and import the original string again.",
            },
            {
              title: 'The import window says it worked and the sequence isn\'t there, or it refuses the string',
              desc: "Make sure you copied the whole string. Sealed exports from gse.tools need v2.4.28 or later. Sequences that came from that website are left out of GSE's in-game export, so use Migrate or the saved-file route for them.",
            },
            {
              title: 'Some steps do nothing after the first import',
              desc: "Run /gems repairall and read the report first. It flags long steps, stale spells and format differences, and fixes most of them. Don't swap in a spell ID after /cast, a bare number there does nothing.",
            },
            {
              title: 'You are playing on a client that is not in English',
              desc: "Spell names are what break. An imported sequence should show up in your language, and if it doesn't, run /gems repairall and tell us which one it was.",
            },
          ].map(item => (
            <div key={item.title} style={{ padding: '14px 16px', background: 'var(--bg-primary)', border: '0.5px solid var(--border)', borderRadius: 'var(--radius-md)' }}>
              <div style={{ fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6 }}>{item.title}</div>
              <div style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', lineHeight: 1.65 }}>{item.desc}</div>
            </div>
          ))}
        </div>
        <GuideInfoBox>
          Still stuck after that? The GRIP-EMS Discord at <a href="https://discord.gg/temptingus" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)', textDecoration: 'none' }}>discord.gg/temptingus</a> is where the developer answers, or use the subreddit at <a href="https://www.reddit.com/r/GRIPEMS/" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)', textDecoration: 'none' }}>r/GRIPEMS</a> if you don&apos;t use Discord. Include your version from /gems status and what you did.
        </GuideInfoBox>
      </GuideSection>

      <GuideSection title="You do not have to choose permanently">
        <p style={{ marginBottom: 12 }}>
          You can run both addons at once, so move one spec across first and keep GSE for the rest until you&apos;ve decided.
        </p>
        <p>
          After moving a sequence, test it again, because the timing can change with the step count or click rate.
        </p>
      </GuideSection>

      <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 16, borderTop: '0.5px solid var(--border)' }}>
        <Link href="/guide/building-sequences" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 'var(--text-sm)', color: 'var(--text-tertiary)', textDecoration: 'none' }}>
          <ArrowLeft size={14} /> Building sequences
        </Link>
        <Link href="/guide/validating" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 'var(--text-sm)', color: 'var(--accent)', textDecoration: 'none', fontWeight: 500 }}>
          Next: Validating your work <ArrowRight size={14} />
        </Link>
      </div>
    </div>
  )
}
