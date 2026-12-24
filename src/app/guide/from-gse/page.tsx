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
          This is probably what you came here for first. GRIP-EMS imports GSE sequences automatically and the process takes about two minutes. Import reliability has improved significantly in recent releases, so if you tried this previously and had issues, it is worth trying again.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
          {[
            {
              title: 'Option 1: In-game migration (recommended)',
              desc: 'If GSE is still installed and enabled alongside GRIP-EMS (if you have it disabled, enable it and /reload first), open the editor with /gems and click Migrate in the sequence list. GRIP-EMS detects your GSE sequences and transfers everything automatically, including steps, variables, metadata, and multi-version data. A report in chat tells you what came across and what, if anything, needed attention.',
            },
            {
              title: 'Option 2: Clipboard import',
              desc: 'Export a sequence from GSE to your clipboard, then run /gems import in GRIP-EMS and paste the string. GRIP-EMS auto-detects the format, shows you a preview with the metadata, colour-codes any name conflicts, and lets you skip, replace or rename each one before importing.',
            },
            {
              title: 'Option 3: Convert it on LazyGrip first',
              desc: 'Paste the GSE export into the Convert tool in the Workshop and you get a GRIP-EMS string back, with a short report of what came across and the original author kept on the sequence. No account is needed and nothing you paste is saved. Then run /gems import in game and paste the result.',
            },
          ].map(opt => (
            <div key={opt.title} style={{ padding: '14px 16px', background: 'var(--bg-primary)', border: '0.5px solid var(--border)', borderRadius: 'var(--radius-md)' }}>
              <div style={{ fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6 }}>{opt.title}</div>
              <div style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', lineHeight: 1.65 }}>{opt.desc}</div>
            </div>
          ))}
        </div>

        <p>
          After importing, run <GuideCommand>/gems repairall</GuideCommand> to scan every transferred sequence across 11 diagnostic categories. Most issues from format differences get flagged and fixed automatically. This takes about thirty seconds and saves you from discovering problems mid-pull.
        </p>
        <p style={{ marginTop: 14, marginBottom: 14 }}>
          v2.4.25 (December 4, 2026) fixed some things a switcher can run straight into. A Reverse Priority Loop imported from GSE&apos;s format now plays in its own order, where it used to play its steps once each from first to last (the fix is in how the import builds it, so we&apos;d import that one again), and a Priority Loop sitting inside a Priority version now expands once instead of twice, which takes a six step Loop from 231 entries to 21, including on imports whose steps arrive already expanded. Macro text you paste into the import window also keeps its conditions and <GuideCommand>/use</GuideCommand> lines now, and the window has an Add as version button for bringing a sequence in as versions of one you already own. That&apos;s from Sataana&apos;s <Link href="/guide/ems-changelog/2.4.25" style={{ color: 'var(--accent)', textDecoration: 'none' }}>release notes</Link> and we haven&apos;t tried it in game.
        </p>
        <GuideInfoBox>
          Some sequences from GSE overshoot WoW&apos;s 255-character step limit. The Repair module flags any step over 255 characters and the fix is to split the oversized step into two shorter steps carrying the same spells. If repair comes back with character limit violations do not be alarmed, it is fixable in a few minutes.
        </GuideInfoBox>
        <GuideInfoBox>
          Sequences shared in English by another player import and translate to your client language automatically. Spell names stored as IDs under the hood re-render in your locale on import, so a sequence built on an English client works for German or French players without any manual editing.
        </GuideInfoBox>
      </GuideSection>

      <GuideSection title="How advancement actually works">
        <p style={{ marginBottom: 14 }}>
          GRIP-EMS advances one step per keypress and does not wait for a cast to land. What can make a press do nothing is the macro line on the step. If a /cast names a spell that uses the global cooldown and is still on cooldown, the cast lines under it don&apos;t fire, so the press comes up empty and the step advances anyway. A /castsequence parked on an entry like that behaves the same, while a spell that&apos;s off the global cooldown doesn&apos;t block the lines under it. That is the WoW macro engine reading your text, so it is not specific to GRIP-EMS. Conditional lines are different: a conditional that does not apply is skipped and the next line still runs.
        </p>
        <p style={{ marginBottom: 14 }}>
          The practical consequence is that loop length is a real cost. In a flat sequential loop every step gets one visit per pass, so a 30 step loop means thirty presses between visits to any single step. A press that came up empty is not retried, and that step is spent until the loop comes back around. If a defensive needs to come around faster than that, shorten the loop, move the step earlier, or give it a per-step interval.
        </p>
        <p>
          Advancement being deterministic is what makes a sequence readable. One press is one step, so a step position means something and you can reason about the rotation by reading it top to bottom. It is also what makes log comparison useful. Two runs of the same sequence at the same click rate walk the same steps in the same order, so a difference in the numbers points at the sequence or the pull rather than at the engine.
        </p>
      </GuideSection>

      <GuideSection title="What is different between the two addons">
        <p style={{ marginBottom: 14 }}>
          I have not compared GSE and GRIP-EMS feature by feature, so this is a list of what GRIP-EMS has built in, not a claim about what GSE lacks. Check what your version of GSE offers before you treat any of it as a reason to switch.
        </p>
        <p style={{ marginBottom: 14 }}>
          Keybinds are assigned inside GRIP-EMS per spec and switch when you change spec. GRIP-EMS imports GSE strings with /gems import, which also reads its own !EMS1! format. The step functions are Sequential, Priority, Reverse Priority (shown as Rev. Priority in the editor) and Random. A built-in scanner validates spells and translates them after a patch, and the Repair module fixes stale spells in one click. The Tempo Advisor learns from your actual play and recommends a click rate per sequence, with a live Faster, Slower overlay. Spell IDs are stored internally, so a shared sequence renders in the recipient&apos;s language.
        </p>
      </GuideSection>

      <GuideSection title="Things that trip up switchers specifically">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {[
            {
              title: 'Looking for the action bar button',
              desc: "In GRIP-EMS the keybind is the main way to run a sequence, and you assign it inside the addon. Open the sequence editor, go to the Keybind tab, and press the key you want. GRIP-EMS also gives every sequence a character macro named GEMS: followed by the sequence name, which clicks the sequence button. You will find it in /macro, and you can drag it to an action bar if you want a button, but you do not need it for the keybind to work.",
            },
            {
              title: 'Keybind set but nothing fires',
              desc: "GRIP-EMS runs a step on key-down, so WoW's key-down casting setting has to be on; /gems status shows whether it is. As of GRIP-EMS v2.3.14 this is handled for you, so update through your addon manager first. If you are still on an older version, run /gems settings, go to the Cvar Health tab, and click Fix if anything is not green. This used to be the most common reason a switcher imported a sequence, pressed the keybind, and got nothing; on 2.3.14 and later it should not come up at all.",
            },
            {
              title: 'An opener that keeps repeating',
              desc: "In GRIP-EMS a Sequential sequence goes back to step 1 after its last step, so an opener at step 1 comes round again on every pass. Guard the opener lines with conditionals such as [nocombat] or [noform:1] so they do nothing when they are not needed, or turn on Reset on Combat End so each pull starts again at step 1. If you are porting a sequence whose opener was meant to run once, check this first.",
            },
            {
              title: 'Reverse Priority for finisher steps',
              desc: "Reverse Priority is a common pattern for DPS rotations that want finisher spells to fire when available. In GRIP-EMS it weights the loop toward the tail, so the last step gets most of the presses and the front of the loop gets very few. That is rarely what a finisher rotation wants. If you are porting a sequence that used Reverse Priority for finishers, rebuild it as Sequential with the finisher placed where you want it in the loop, or use Priority and put the spells that should get the most presses at the front.",
            },
            {
              title: 'Spell names after a patch',
              desc: "Blizzard renames and reshuffles spells with some patches, and sequences that were working silently stop working because a spell name no longer matches. GRIP-EMS scans for this automatically and flags broken steps with a red indicator in the editor. Run /gems validate after any patch that touches your spec and /gems repairall to fix what it finds. Most stale spells are resolved automatically without any manual editing.",
            },
            {
              title: 'IF blocks whose condition is Lua',
              desc: "An IF block in GRIP-EMS takes a macro conditional such as [combat] or [mod:shift] and compiles it straight onto the macro line, and it does not run Lua, so a GSE sequence whose IF condition is written as a Lua function is not something EMS understands. On December 5 a player on WoW Forever with v2.4.25 posted a sequence like that in the bug reports forum of the GRIP-EMS Discord, and EMS pasted the Lua text into the macro lines instead of turning it away, which gave 18 errors at login saying the function keyword is not permitted. The GRIP bot that answers reports said EMS should have rejected the text, Sataana added that a sequence migrated from GSE ought to be supported, and the workaround in the thread was to take that line out of the sequence. CurseForge's newest files are v2.4.27 and v2.4.26, both dated December 15, as of December 19, and the forum card for that thread showed no newer activity when we looked, so we don't know of a fix, and we read the thread without reproducing it ourselves. If a migrated sequence has an IF condition that looks like code and not like a macro conditional, deal with it before you bind the sequence.",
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
          Most of what goes wrong for a switcher comes down to a handful of symptoms, and the same few checks sort out the bulk of them, so find the one that matches what you&apos;re seeing and work down it in order. Most of these come from reports we read in public threads and Discord help channels and not from testing in game, so where a fix is a check to rule something out and not a confirmed cure we say so.
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 14 }}>
          {[
            {
              title: 'You pressed the key and nothing happened',
              desc: "Run /gems status first, because it shows whether the key-down setting is on, and then open the sequence editor and check the Keybind tab shows the key you think you set. Next, find out whether GSE is still enabled and still has something sitting on that same key, since two addons fighting over one key is the first thing to rule out when a switcher says it worked in GSE and does nothing now (we haven't reproduced that ourselves, and it is the likeliest explanation of a few reports we read, not a proven one). Turn GSE off or clear its binding for that key, /reload, and try again. If it still does nothing, bind the sequence to a plain letter key for one test, because that tells you whether the problem is the sequence or the key, and one switcher reported a sequence that wouldn't fire on numpad plus and minus (nobody pinned down why).",
            },
            {
              title: 'The key makes your character yell the macro name and cast nothing',
              desc: "A House of Macros author looked at a report of exactly this on a Fury Warrior sequence in June and said the only time he'd seen it was a stray space or a hit of the Enter key in front of a spell inside a step, which turns the line into chat text instead of a cast. That thread did not end with a confirmed cause, so treat it as the first thing to look for and not a diagnosis. Open the sequence, look at every step for a blank space before a spell name, and if you can't spot it, delete the sequence and import it again from the original string, which was the fix he suggested.",
            },
            {
              title: 'The import window says it worked and the sequence isn\'t there, or it refuses the string',
              desc: "Check that you copied the whole string, because a paste that got cut off is a known way to get a refused import in GSE (it answers an incomplete string with an unable to be imported message), and we'd rule it out here before anything else. If the string came from the gse.tools website, know that the site wraps its exports in a sealed format that GSE itself only reads and never writes, and we haven't tested whether /gems import or the Convert tool reads that wrapper. The sure way round it is to export the sequence from inside the game with GSE and paste that one instead.",
            },
            {
              title: 'Some steps do nothing after the first import',
              desc: "Run /gems repairall and read the report before you change anything by hand. It flags steps over 255 characters, stale spells and the format differences that come across from GSE, and most of it fixes itself. If a step that held a renamed spell is still dead after that, the spell name after a patch card above is where to look next. GSE users have reported a related wall where a spell that gets overridden by a talent compiles under the new name and the step goes quiet, and a spell ID in the step is the way around that kind of thing.",
            },
            {
              title: 'You are playing on a client that is not in English',
              desc: "Spell names are what break on a German, French or Chinese client, because a name written in English doesn't match what the game calls the spell. A rotation addon for WoW Forever had exactly this report in December, with an English-name rotation doing nothing on a German client. Spell IDs don't have that problem, and GRIP-EMS stores IDs, so a sequence you import from an English player should show up in your language, and if one doesn't, run /gems repairall and then tell us which one it was.",
            },
          ].map(item => (
            <div key={item.title} style={{ padding: '14px 16px', background: 'var(--bg-primary)', border: '0.5px solid var(--border)', borderRadius: 'var(--radius-md)' }}>
              <div style={{ fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6 }}>{item.title}</div>
              <div style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', lineHeight: 1.65 }}>{item.desc}</div>
            </div>
          ))}
        </div>
        <GuideInfoBox>
          Still stuck after that? The GRIP-EMS Discord at <a href="https://discord.gg/temptingus" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)', textDecoration: 'none' }}>discord.gg/temptingus</a> is where the developer answers, and if you can&apos;t or won&apos;t use Discord, the community subreddit at <a href="https://www.reddit.com/r/GRIPEMS/" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)', textDecoration: 'none' }}>r/GRIPEMS</a> is the other place to post. Put your GRIP-EMS version from /gems status and the exact steps you took in the post, because that saves everybody a round of questions.
        </GuideInfoBox>
      </GuideSection>

      <GuideSection title="You do not have to choose permanently">
        <p style={{ marginBottom: 12 }}>
          Both addons can be installed at the same time and the sequence formats do not cross-contaminate. A reasonable approach is to move one spec across first, the one whose sequence you edit and tune the most, and keep your existing GSE sequences for everything else until you have decided the tooling is worth the move for those specs too.
        </p>
        <p>
          You can move a sequence across with the <Link href="/workshop/convert" style={{ color: 'var(--accent)', textDecoration: 'none' }}>Convert tool</Link> in the Workshop, or by pasting the GSE export straight into /gems import, and the underlying macro logic is the same either way since both addons use WoW&apos;s standard macro conditional syntax. Step spacing and timing can still shift once the step count or the click rate changes, so plan on a validation pass after porting rather than assuming the numbers will be identical.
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
