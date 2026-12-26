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
              desc: "If GSE is still installed and enabled alongside GRIP-EMS (if you have it disabled, enable it and /reload first), open the editor with /gems and click Migrate in the sequence list, or type /gems migrate. Since v2.4.28 (December 25, 2026) it reads the data that current versions of GSE save, where v2.4.27 could only read what older versions had saved, so your sequences come over with the changes you made to them, along with your variables, your account macros and the macros of the character you are on. Current Class Only brings your own class, the general sequences and every variable, and All Classes brings the lot. It also brings your keys, taking the shared key profile of your class for each spec (or the character's own keys for a spec you opted out), keeps the keys of a talent loadout with that loadout, and fills the action bar slot where a button ran a sequence with the macro of that sequence, on the standard bars and on several bar addons. A key you already use in EMS stays yours, a slot that holds a spell, an item or a macro of your own stays as it is, and a report in chat names what came across and what stayed behind and why. EMS only fills the bars of the spec and loadout you are playing, so switch and migrate again for the others, and migrating again later leaves what came over before alone. A few settings can come along too (the click rate, the reset after combat, the reset and pause modifiers and the skyriding keys), unless you already changed that setting in EMS, and you can leave them out by clearing Take over my settings in the question the button asks. On WoW Forever the keys of the talent group you are using come over and the report names those of the other one. That is all from Sataana's v2.4.28 release notes and we haven't run it ourselves.",
            },
            {
              title: 'Option 2: The saved file on your PC (when the data is closed)',
              desc: "The v2.4.28 notes say that from WoW patch 12.2 on, the saved data of GSE can be closed to other addons, and when it is, the Migrate button and /gems migrate show you the steps in place of reading it, and /gems migrate shows them as well when GSE is no longer installed but the file it saved is still on your PC. The steps are to type /reload so WoW writes the newest data to the file, open griphub.dev/ems/convert in your browser, choose the file the page names, copy the one string it gives you, then run /gems import, paste it and click Preview. The notes say the page reads the file in your browser and sends nothing anywhere. 12.2 is still on test servers as we write this, so this road is the one to know about for later and not one we have been able to try.",
            },
            {
              title: 'Option 3: Clipboard import',
              desc: "Export a sequence from GSE to your clipboard, then run /gems import in GRIP-EMS and paste the string. GRIP-EMS auto-detects the format, shows you a preview with the metadata, colour-codes any name conflicts, and lets you skip, replace or rename each one before importing. Since v2.4.28 one paste can hold several strings, so you can paste a whole post with its notes and EMS finds every string in it (also one wrapped across lines) and shows them in one preview, listing any that fail by number with the reason. The same release opens the sealed strings that websites export, reads strings from before Midnight that do not start with an exclamation mark, imports a sequence pasted as a Lua table without ever running it, and adds a Packs button to the import window that lists the sequence packs that loaded with GSE. One catch from the release notes: the export inside GSE leaves out sequences that came from its website, and Migrate or the page in Option 2 reads those.",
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
          After importing, run <GuideCommand>/gems repairall</GuideCommand> to scan every transferred sequence across 11 diagnostic categories. Most issues from format differences get flagged and fixed automatically. This takes about thirty seconds and saves you from discovering problems mid-pull.
        </p>
        <p style={{ marginBottom: 12 }}>
          The newest GSE release we could read is 3.3.43, dated December 10, 2026 on its GitHub releases page, with 3.3.42 on December 3 and 3.3.41 and 3.3.40 before it (3.3.40 on November 23), and we read the page on December 25 through Chrome and not through its API, which is blocked for us. We read the first two sets of notes only in part, and the page does mention the sealed GSE strings that start with !GSE3!+ in a fix for Forever, which is the kind of string GRIP-EMS has opened since v2.4.28. We did not establish whether any GSE release has said anything about WoW 12.2 yet, so the question of whether GSE will close its saved data to other addons, which is what makes the Migrate button need the saved-file route above, is one we cannot answer from GSE&apos;s own side.
        </p>
        <p style={{ marginTop: 14, marginBottom: 14 }}>
          v2.4.28 (December 25, 2026) changed a handful of things you will notice once a GSE sequence is in. A Pause that was timed in milliseconds or in global cooldowns now waits that long, worked out from your haste and from the Click Rate setting (250 ms until you change it), where v2.4.27 turned it into one press, and a pause of one click, which waited for nothing in GSE, comes in turned off so that it does not slow the sequence down. A sequence that plays other sequences now plays their steps (v2.4.27 left them out), a Repeat block at the top no longer misses the first press, every spell number in a macro line becomes the name of its spell, and a step that holds a macro you do not have is named in the import, where v2.4.27 said nothing and your character yelled the macro name in chat when the step ran. A newer copy of a sequence you already have updates it, even if its author renamed it, adds the versions you do not have and keeps yours, and a long paste no longer freezes the game. That comes from Sataana&apos;s <Link href="/guide/ems-changelog/2.4.28" style={{ color: 'var(--accent)', textDecoration: 'none' }}>v2.4.28 notes</Link> and we have not tried any of it in game.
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
          GRIP-EMS advances one step per keypress and does not wait for a cast to land. What can make a press do nothing is the macro line on the step. If a /cast names a spell that uses the global cooldown and is still on cooldown, the cast lines under it don&apos;t fire, so the press comes up empty and the step advances anyway. A /castsequence parked on an entry like that behaves the same, while a spell that&apos;s off the global cooldown doesn&apos;t block the lines under it. That is the WoW macro engine reading your text, so it is not specific to GRIP-EMS. Conditional lines are different: a conditional that does not apply is skipped and the next line still runs. Since v2.4.28 EMS says so itself: its Repair window has a warning called Spell never casts, which names the version, the steps and both spells when a second spell on the global cooldown stands below a first one in the same step, and its help text says the game stops at the first one, ready or not. We have only watched the case where the first spell was ready: in our own test on WoW Forever on December 25, 2026, with Claw and then Rake in one macro, Claw cast on all 26 presses and Rake was refused every time with the message Not yet recovered, while Rake on its own cast without trouble. We have not tested what happens when the first spell is on cooldown. The macro checker in the Workshop notes the same pattern.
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
              desc: "In GRIP-EMS the keybind is the main way to run a sequence, and you assign it inside the addon. Open the sequence editor, go to the Keybind tab, and press the key you want. GRIP-EMS also gives every sequence a character macro named GEMS: followed by the sequence name, which you will find in /macro and can drag to an action bar. That macro was a source of confusion until v2.4.30 (December 25, 2026), because the game does not let a macro press a button that runs macro text of its own, so on a bar it moved the sequence to its next step and cast nothing. v2.4.30 fixes that by reading the spells and items out of the step, with their conditions and targets, and handing them to the bar button itself, so a click on it, or the key of that bar button, now casts the current step and moves on, up to five casts in one press, and with Shift, Ctrl or Alt held it plays that variant. What a bar button cannot do is run anything but spells and items, so lines like /castsequence, /startattack, /targetenemy, /run and a cast at your cursor only run when you press the key you set in EMS, and behind a line like that the bar casts nothing more of that step. The Steps tab marks the steps a bar press plays in part or not at all, and the Repair window and the Health Check name them. We have read this in the v2.4.30 notes and have not tried it in game, so if you want the sequence on a button, bind a key first and treat the bar as the second way in.",
            },
            {
              title: 'Keybind set but nothing fires',
              desc: "GRIP-EMS runs a step on key-down, so WoW's key-down casting setting has to be on; /gems status shows whether it is. As of GRIP-EMS v2.3.14 this is handled for you, so update through your addon manager first. If you are still on an older version, run /gems settings, go to the Cvar Health tab, and click Fix if anything is not green. This used to be the most common reason a switcher imported a sequence, pressed the keybind, and got nothing; on 2.3.14 and later it should not come up at all. Since v2.4.29 there is also a Health Check page, which you open with /gems health, that lists keys that run something else or nothing, along with the other things that stop a sequence from running, and says what to do about each one (that is from the release notes, and we have not used it yet).",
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
              desc: "A GSE sequence can carry an IF block whose condition is written as Lua and not as a macro conditional such as [combat] or [mod:shift]. On December 5 a player on WoW Forever with v2.4.25 posted a sequence like that in the bug reports forum of the GRIP-EMS Discord, and EMS pasted the Lua text into the macro lines instead of turning it away, which gave 18 errors at login saying the function keyword is not permitted, and Sataana said a sequence migrated from GSE ought to be supported. v2.4.28 (December 25) did that work: an If block now imports with both of its branches and its own Lua condition, EMS answers the condition out of combat and puts the steps of the chosen branch on your button, and it asks again when you log in or change zone and when your group, target, level, talents, spec, spells or PvP state change. v2.4.29 then repaired sequences that an older EMS had imported with Lua stuck in the brackets of a step, which no longer raise red errors at login, and until you allow the code the If plays its second branch. The part that matters for you is that imported Lua runs only after you have seen it and allowed it: after an import one window shows all the code it brought, Allow This Code lets it run, Not Now keeps it stored and turned off, and if the code changes later EMS stops running it and asks again. Read that window, because it is code written by someone else running inside your game. We have read the thread and the release notes and have not reproduced any of this ourselves.",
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
              desc: "Check that you copied the whole string, because a paste that got cut off is a known way to get a refused import, and since v2.4.28 EMS says in your language that a string is damaged or cut short and asks you to copy it again, so read what the window tells you before anything else. If the string came from the gse.tools website, know that the site wraps its exports in a sealed format, that v2.4.27 refused it, and that v2.4.28 is described as opening it, on its own or inside a collection, though we haven't tried one ourselves. The in-game export of GSE leaves out sequences that came from that website, so if one is missing from an export you made, Migrate (Option 1 above) or the page in Option 2 is the way to get it. If a paste holds several strings and one of them failed, the preview lists it by its number with the reason.",
            },
            {
              title: 'Some steps do nothing after the first import',
              desc: "Run /gems repairall and read the report before you change anything by hand. It flags steps over 255 characters, stale spells and the format differences that come across from GSE, and most of it fixes itself. If a step that held a renamed spell is still dead after that, the spell name after a patch card above is where to look next. GSE users have reported a related wall where a spell that gets overridden by a talent compiles under the new name and the step goes quiet. A spell ID after /cast is not the way round it, because a bare number there does nothing in the game (in our test on WoW Forever on December 25, a macro with Claw's ID after /cast did nothing while the name swung every time, and the Workshop macro checker now warns about it), and v2.4.28 turns the spell numbers it finds in a macro line into names on import for that reason.",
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
