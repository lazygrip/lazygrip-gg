import Link from 'next/link'
import CopyButton from '@/components/ui/CopyButton'
import type { Metadata } from 'next'
import GuideHeader from '@/components/guide/GuideHeader'
import GuideSection from '@/components/guide/GuideSection'
import GuideCallout from '@/components/guide/GuideCallout'
import GuideImage from '@/components/guide/GuideImage'
import { guideCodeStyle, GuideCommand } from '@/components/guide/GuideCode'

export const metadata: Metadata = {
  title: 'Installation | GRIP-EMS Guide',
  description: 'How to install GRIP-EMS correctly, including the three post-install steps that most guides skip and that cause most new user problems.',
  alternates: {
    canonical: 'https://lazygrip.net/guide/installation',
  },
  openGraph: {
    title: 'Installation | GRIP-EMS Guide',
    description: 'How to install GRIP-EMS correctly, including the three post-install steps that most guides skip and that cause most new user problems.',
    url: 'https://lazygrip.net/guide/installation',
    siteName: 'LazyGrip.net',
    type: 'website',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'LazyGrip.net — GRIP-EMS sequences for World of Warcraft' }],
  },
}

export default function InstallationPage() {
  return (
    <div style={{ maxWidth: 720 }}>
      <GuideHeader
        crumbLabel="Installation"
        title="Installation"
        description={
          <>
            Installing GRIP-EMS takes about two minutes. The part most guides skip is what comes after. Since v2.4.31 GRIP-EMS no longer forces any WoW setting on for you and a sequence runs with Key Down Casting either way, so what is left is tuning, namely your Spell Queue Window. This page covers the install steps and the checks that matter. The full settings breakdown is on the <Link href="/guide/settings" style={{ color: 'var(--accent)', textDecoration: 'none', fontWeight: 500 }}>Settings</Link> page.
          </>
        }
      />

      <GuideSection title="Step 1: Download and enable" layout="stack">
        <Step number={1} label="Download from CurseForge, Wago, or WoWInterface">
          <p>GRIP-EMS is free on all three platforms. Use whichever addon manager you already have.</p>
          <div style={{ display: 'flex', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
            {[
              { label: 'CurseForge', href: 'https://www.curseforge.com/wow/addons/grip-enhanced-macro-sequencer' },
              { label: 'Wago', href: 'https://addons.wago.io/addons/qGZODqNd' },
              { label: 'WoWInterface', href: 'https://www.wowinterface.com/downloads/info27081' },
            ].map(link => (
              <a key={link.label} href={link.href} target="_blank" rel="noopener noreferrer" style={{
                fontSize: 'var(--text-sm)', fontWeight: 500, color: 'var(--accent)',
                border: '0.5px solid var(--accent)', borderRadius: 'var(--radius-md)',
                padding: '6px 14px', textDecoration: 'none',
                background: 'var(--accent-subtle)',
              }}>
                {link.label}
              </a>
            ))}
          </div>
        </Step>

        <Step number={2} label="Enable the addon in-game">
          <p>At the character select screen, click <strong>AddOns</strong> in the bottom left corner and make sure GRIP-EMS is checked. Log into your character.</p>
          <p style={{ marginTop: 8 }}>If you do not see GRIP-EMS in the list, your addon manager did not install it correctly. Try a manual download and drop both folders, <code style={guideCodeStyle}>GRIP-EMS</code> and <code style={guideCodeStyle}>GRIP-EMS_LocaleNames</code>, into your <code style={guideCodeStyle}>World of Warcraft\_retail_\Interface\AddOns</code> directory (on WoW Forever the same folder sits under <code style={guideCodeStyle}>_forever_</code> in place of <code style={guideCodeStyle}>_retail_</code>). The second one is a load-on-demand bundle of spell names that only loads when a sequence needs it, so leave it enabled. If it was working before a game patch and has vanished since, it is almost certainly out of date and not broken, so see the first item under troubleshooting below.</p>
        </Step>
      </GuideSection>

      <GuideSection title="Step 2: The settings you should still check" layout="stack">
        <p style={{ fontSize: 'var(--text-base)', color: 'var(--text-secondary)', lineHeight: 1.7, marginBottom: 20 }}>
          GRIP-EMS no longer forces Key Down Casting on at login (v2.3.14 through v2.4.30 did, and v2.4.31 stopped), and its release notes say sequences run with that setting on or off, so that part of setup is no longer something you need to touch. One thing still matters for sequences to feel right, and it is not set to an ideal value by default.
        </p>

        <Step number={1} label="Key Down Casting is left as you have it">
          <p>Up to v2.4.30, GRIP-EMS ran a step on the <strong>key-down</strong> event and needed WoW's key-down casting setting switched on, so it forced the setting on for you at every login. v2.4.31 stopped doing that, and its release notes say sequence keys, the macro on an action bar and the Run button work with the setting on and with it off.</p>
          <p style={{ marginTop: 8 }}>The value you have now stays, there is nothing to fix here, and <GuideCommand>/gems status</GuideCommand> no longer lists the setting (a CVar profile that names <code style={guideCodeStyle}>ActionButtonUseKeyDown</code> can still write it). We have not pressed a sequence in the game with the setting off ourselves, so that part is from the release notes.</p>
          <GuideCallout>Running an older version than 2.3.14? Update through your addon manager first. On anything older, open <GuideCommand>/gems settings</GuideCommand>, go to the CVar Health tab, and click Fix if the row is not green. That is the single most common reason a pre-2.3.14 install does nothing on keypress, and v2.3.14 through v2.4.30 handled it for you at login.</GuideCallout>
        </Step>

        <Step number={2} label="Verify your SpellQueueWindow">
          <p>The SpellQueueWindow controls how many milliseconds before a GCD ends WoW will accept your next cast input. The CVar Health tab shows your current value and flags it if it looks off. The default of 400ms is fine to leave alone for now, and the Dynamic SQW Optimiser that can manage it for you from your own latency is off until you switch it on. The full explanation of what SQW does, why it matters, and how to tune it for your connection is on the <Link href="/guide/settings" style={{ color: 'var(--accent)', textDecoration: 'none', fontWeight: 500 }}>Settings</Link> page.</p>
          <GuideImage
            src="/guide/cvar-health-tab.png"
            alt="The CVar Health tab in GRIP-EMS settings, showing Macro Sequencing rows"
            caption="CVar Health, open on the Macro Sequencing row group. Green means correctly set; a Fix button appears next to anything that isn't."
          />
        </Step>
      </GuideSection>

      <GuideSection title="What you will not see and why" layout="stack">
        <p style={{ fontSize: 'var(--text-base)', color: 'var(--text-secondary)', lineHeight: 1.7 }}>
          GRIP-EMS does not need a button on your bar to run a sequence. It binds a key directly to the sequence inside the addon, and that is how most players use it. It does still make a macro for you, though: every sequence gets a character macro named GEMS: followed by the sequence name, which you can find in your /macro list and drag to an action bar if you want something clickable. A button does not appear on your bars by itself, and that is expected behavior and not a bug. A sequence only moves when you press its key or a bar button, one step per press, so bind it first and then press that key over and over, and a newcomer reported on December 6 that clicking the GEMS: macro from the Blizzard macro window did nothing and that the sequence worked once it was on a key, and v2.4.29 (December 25, 2026) explains why: the game does not let a macro press a button that runs macro text of its own, so the GEMS: macro on a bar moved the sequence to its next step and cast nothing, and the key you set in EMS was what cast. v2.4.30, released the same day, changes that by reading the spells and items out of the step and handing them to the bar button itself, so a click on it or the key of that bar button now casts the current step and moves on, with lines such as /castsequence, /startattack, /targetenemy and /run still needing the key you set in EMS. That is from the release notes and we have not tried it in game, so bind a key first either way.
        </p>
        <p style={{ fontSize: 'var(--text-base)', color: 'var(--text-secondary)', lineHeight: 1.7, marginTop: 12 }}>
          To bind a key to a sequence, open the sequence in the GRIP-EMS editor, go to the Keybind tab, and assign a key there. The bind is stored per spec, so each spec keeps its own keys and they switch when you do. As of v2.4.22 a sequence can carry more than one key, so you can put it on a mouse button and a keyboard key at once: the tab lists every key with a button to remove it, Add Key binds another, and every key presses the same sequence button, so the steps advance in one order whichever key you hit. From chat, <GuideCommand>/gems bind &lt;sequence&gt; &lt;key&gt; --add</GuideCommand> adds a key and <GuideCommand>/gems unbind &lt;sequence&gt; &lt;key&gt;</GuideCommand> removes one.
        </p>
        <GuideImage
          src="/guide/keybind-tab-bound.png"
          alt="The Keybind tab in the GRIP-EMS editor with a key bound to a sequence"
          caption="The Keybind tab with a key already bound. This is where a sequence gets its key, and there is no separate WoW keybind menu entry to hunt for."
        />
        <p style={{ fontSize: 'var(--text-base)', color: 'var(--text-secondary)', lineHeight: 1.7, marginTop: 12 }}>
          If you want to put sequences on your action bars more directly than dragging the GEMS: macro, there is an optional plugin for that. Daxomault's <a href="https://www.curseforge.com/wow/addons/grip-ems-actionbutton-override" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)', textDecoration: 'none', fontWeight: 500 }}>GRIP-EMS Actionbutton Override</a> plugin needs GRIP-EMS v2.3.19 or newer and lets you assign a sequence straight to an action bar slot, from a right-click menu or by dragging it from the sequence list. It is not required, and the keybind approach above is still the default and the one most players use, and v2.4.30 (December 25, 2026) now lets the GEMS: macro itself cast from a bar, which covers part of what the plugin was for, though we have not compared the two. Its CurseForge page lists WoW Forever 1.60.1 as supported next to Retail, and on Forever the right-click picker can fail to open, which is what a Forever player ran into on November 13 when dragging a sequence got the message that the client cannot safely intercept action bar clicks. Its version 1.0.84, uploaded November 14, restored dragging on Forever for exactly that case (the notes say it was tested on Forever), so on Forever you drop the sequence directly onto a visible action button with override editing switched on and you do it out of combat, since the page says assignments can only be changed out of combat. Its newest files are 1.0.86 from December 14 and 1.0.90 from December 17, both listed for 12.1.7, and the 1.0.90 notes say it was checked live in Retail 12.1.7 with GRIP-EMS 2.4.27, that Retail mouse casting no longer needs a specific GRIP-EMS version, that Bartender4 support was added for mouse clicks and for Retail bars 13 to 15, and that WoW Forever keeps the earlier mouse route. The 1.0.84 notes said it was last checked against GRIP-EMS v2.4.23, so the 1.0.90 notes are the first we have seen that check it against v2.4.27 (on Retail, not Forever), we don&apos;t know whether the v2.3.19 minimum above still applies since the notes only say Retail mouse casting no longer needs a specific version, and we haven&apos;t run it ourselves.
        </p>
      </GuideSection>

      <GuideSection title="Quick sanity check" layout="stack">
        <p style={{ fontSize: 'var(--text-base)', color: 'var(--text-secondary)', lineHeight: 1.7, marginBottom: 16 }}>Before moving on, confirm these four things are true:</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {[
            'On v2.4.31 or later, nothing needed (the release notes say sequences run with the setting on or off); before v2.3.14, Cvar Health tab shows green with no Fix button visible',
            'You have at least one sequence imported or created',
            'That sequence has a keybind assigned in the Keybind tab',
            'You are in Bear Form or your spec\'s required form when testing',
          ].map((item, i) => (
            <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
              <span style={{ color: 'var(--accent)', fontWeight: 700, flexShrink: 0 }}>✓</span>
              <span>{item}</span>
            </div>
          ))}
        </div>
      </GuideSection>

      <GuideSection title="Troubleshooting common problems" layout="stack">
        <TroubleshootItem
          problem="GRIP-EMS is gone from my AddOns list after a game patch"
          solution="Almost always this is a version problem and not a broken install. Unless you have told the game to load out-of-date AddOns, an addon that does not name the current patch simply does not load, and v2.4.20 named 12.1.0 and nothing newer, which meant it never loaded on 12.1.5. Update to v2.4.24 or later through your addon manager (v2.4.20-hotfix was the first to name 12.1.5, interface 120105, and v2.4.24 names 12.1.7 as well), then log in again. The same thing can happen on any patch day until the author adds the new patch number, and 12.1.7 is the current example: through v2.4.23 the newest retail number in the addon was 120105, so those versions would show as out of date on 12.1.7, and v2.4.24 (released November 28) is the first to add 120107. When GRIP-EMS is missing after a patch, check for an update before you reinstall or reset anything. If you are already on v2.4.24 and it still does not show up, make sure the folder sits directly inside World of Warcraft\_retail_\Interface\AddOns (or _forever_ in place of _retail_ if you play WoW Forever) and is named GRIP-EMS."
        />
        <TroubleshootItem
          problem="Keybind is set but nothing fires"
          solution="First, update GRIP-EMS through your addon manager. As of v2.4.31, Key Down Casting is left as you have it and, according to the release notes, sequence keys work with it on or off, so it is not a first suspect any more. Versions v2.3.14 through v2.4.30 forced it on at login, and if you are on something older, run /gems settings, go to the Cvar Health tab, and click Fix if the row is not green; this solves the majority of pre-2.3.14 keybind problems. On 2.3.14 or later, if the sequence still does not fire, check that you have a target selected and that the sequence has a keybind assigned in the Keybind tab inside the editor, not just in WoW's default keybind menu. Run /gems keys to check whether another addon or click binding is quietly eating the key before GRIP-EMS ever sees it. Since v2.4.29 you can also open /gems health, a page that lists keys that run something else or nothing, along with the other things that stop a sequence from running, and says what to do about each (from the release notes, not something we have used yet)."
        />
        <TroubleshootItem
          problem="Key still shows correctly in /gems but pressing it does nothing after a loading screen"
          solution="This was a known bug through v2.4.0: GRIP-EMS re-applies sequence keybinds at runtime rather than parking them in WoW's own binding list, so a loading screen could silently drop the live binding while /gems still listed it as bound. Fixed in v2.4.1. Update GRIP-EMS through your addon manager. If you are already current and still see this, it is not the same bug; run /gems keys to check for a genuine conflict instead."
        />
        <TroubleshootItem
          problem="A sequence on my action bar goes back to step 1 on every press"
          solution="Check whether Left Click is ticked as a reset modifier on that sequence. The GEMS: macro only ever sends a left click, and the default action bars pass a key press to a macro as a left click, so with Left Click set to reset, a macro on an action bar key goes back to step 1 on every press. Untick Left Click in the sequence's reset settings and it advances normally. Your keybind alone does not count as a click, so a sequence run from its Keybind tab key is not affected. This is how v2.4.21 handles it, so update through your addon manager first if you are on an older version. From v2.4.30 a press of the macro on a bar with Left Click set to reset casts the first step each time, where before it moved on and cast nothing, so it keeps replaying step 1 and no longer does nothing."
        />
        <TroubleshootItem
          problem="I put the GEMS: macro on my action bar and clicking it casts nothing"
          solution="Through v2.4.29 that was how the macro worked, because the game does not let a macro press a button that runs macro text of its own, so the macro on a bar moved the sequence to its next step and cast nothing, and only the key you set in EMS cast. v2.4.30 (December 25, 2026) changed it so that a click on the bar button, or the key of that bar button, casts the current step and moves on, so update through your addon manager and log in again, because your macros get their new text at your next login. Lines such as /castsequence, /startattack, /targetenemy, /run and a cast at your cursor can only run from the key you set in EMS, and behind a line like that the bar casts nothing more of that step, which the Steps tab, the Repair window and /gems health all point out. We have read this in the release notes and have not tried it in game."
        />
        <TroubleshootItem
          problem="Sequence fires once then stops"
          solution="GRIP-EMS advances one step for each keypress it receives, so one press fires one step and then waits for your next press. Press the key again for every step you want to fire."
        />
        <TroubleshootItem
          problem="Sequence shows greyed out after a /reload in arena or M+"
          solution="This was a known bug where the addon waited on a match flag that never cleared mid-fight, leaving sequences inactive until the match ended. Update GRIP-EMS through your addon manager. Clicking a greyed-out sequence row in the editor also re-activates it on the spot."
        />
        <TroubleshootItem
          problem="Sequence key stops working randomly while grinding, mount and dismount fixes it"
          solution="This was a bug where the addon waited on a match-privacy flag that never cleared outside of arena or Mythic+ specifically, which could leave a sequence marked dormant longer than it should have been in some overland situations. Update GRIP-EMS through your addon manager. Clicking the greyed-out sequence row in the editor re-activates it immediately without needing to relog."
        />
        <TroubleshootItem
          problem="Sequence key dies after skyriding or leaving a vehicle"
          solution="The keybind suspend-and-restore runs inside the secure engine and survives skyriding, vehicle exits, and possession. If you are hitting this, update GRIP-EMS through your addon manager. You can also press your sequence key while skyriding with an attackable target and it will dismount and cast that press's step in a single press."
        />
        <TroubleshootItem
          problem="Sequence key fires mid-air or vehicle keys are dead on first flight of the session"
          solution="This was a real first-takeoff bug: ground binds could stay live mid-air, or vehicle keys never woke up at all, on the first flight of a session specifically. It is fixed. An out-of-combat watchdog now heals the swap the moment you take off and restores it on landing, so the first flight of a session behaves the same as every other one. If you are current and still hitting this, it is not the same bug; report it in the Discord with your GRIP-EMS version and whether it happens on every login or only occasionally."
        />
        <TroubleshootItem
          problem="Another addon keeps stealing my sequence keybinds"
          solution="Some addons override-bind the same keys GRIP-EMS uses, and whoever loads last wins. Run /gems keys, or click Check Conflicts on the Keybind tab, and GRIP-EMS checks every key your sequences use, including vehicle and pet battle slots, against your saved bindings and names the addon behind a conflicting binding where it can. It clears two known kinds of conflict for you directly; Undo backs out the last change if something else grabs the key again afterward. GRIP-EMS does not fight for the bind otherwise, it just tells you who took it."
        />
        <TroubleshootItem
          problem="Sequence says a spell cannot be found, but it works fine once I am in the right form or proc"
          solution="This is expected behavior, not a bug. GRIP-EMS looks a step's spell up by name, and a spell that only exists in a particular state can come back as not found outside that state. Some spells only exist, or only become the correct version, in a specific state, such as Void Volley replacing Voidform only while a Shadow Priest is in Voidform, or a spec-specific proc swapping what a button actually casts. Outside that state the addon reports it cannot find the spell, then the step behaves normally the moment you are actually in the state where the spell exists. If the step is working in practice once the condition is met, there is nothing to fix."
        />
      </GuideSection>

      <GuideSection title="Commands worth knowing" layout="stack">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {[
            { cmd: '/gems', desc: 'Opens the GRIP-EMS sequence editor' },
            { cmd: '/gems help', desc: 'Lists every command (as of v2.4.22 it has a line for all of them)' },
            { cmd: '/gems settings', desc: 'Opens settings including Cvar Health' },
            { cmd: '/gems binds', desc: 'Shows all currently bound sequences for your active spec' },
            { cmd: '/gems keys', desc: 'Checks every sequence, vehicle, and pet battle key against your saved bindings and names conflicts' },
            { cmd: '/gems debug', desc: 'Turns debug output to chat on or off, useful when something is not firing' },
            { cmd: '/gems debugwindow', desc: 'Opens the debug window with additional diagnostic information' },
            { cmd: '/gems validate', desc: 'Runs spell validation across all your sequences and reports stale spells' },
            { cmd: '/gems revalidate', desc: 'Re-tags every sequence with current spell IDs, useful after a patch or respec' },
          ].map(item => (
            <div key={item.cmd} style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 16px', alignItems: 'baseline', fontSize: 'var(--text-sm)' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0, maxWidth: '100%' }}>
                <code style={{
                  fontFamily: 'var(--font-mono)', fontSize: 'var(--text-xs)',
                  color: 'var(--accent)', background: 'var(--accent-subtle)',
                  padding: '2px 8px', borderRadius: 'var(--radius-sm)',
                  overflowWrap: 'anywhere',
                }}>
                  {item.cmd}
                </code>
                <CopyButton text={item.cmd} label={`Copy ${item.cmd}`} size={12} />
              </span>
              <span style={{ color: 'var(--text-secondary)' }}>{item.desc}</span>
            </div>
          ))}
        </div>
      </GuideSection>

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 48, paddingTop: 24, borderTop: '0.5px solid var(--border)' }}>
        <Link href="/guide/settings" style={{
          fontSize: 'var(--text-sm)', color: 'var(--accent)', textDecoration: 'none', fontWeight: 500,
          display: 'flex', alignItems: 'center', gap: 6,
        }}>
          Next: Settings →
        </Link>
      </div>
    </div>
  )
}

function Step({ number, label, children }: { number: number; label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
      <div style={{
        width: 28, height: 28, borderRadius: '50%',
        background: 'var(--accent)', color: 'white',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 'var(--text-sm)', fontWeight: 700, flexShrink: 0, marginTop: 2,
      }}>
        {number}
      </div>
      <div style={{ flex: 1 }}>
        <p style={{ fontSize: 'var(--text-base)', fontWeight: 600, marginBottom: 8, color: 'var(--text-primary)' }}>{label}</p>
        <div style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', lineHeight: 1.7 }}>
          {children}
        </div>
      </div>
    </div>
  )
}

function TroubleshootItem({ problem, solution }: { problem: string; solution: string }) {
  return (
    <div style={{
      padding: '16px',
      background: 'var(--bg-primary)',
      border: '0.5px solid var(--border)',
      borderRadius: 'var(--radius-md)',
    }}>
      <p style={{ fontSize: 'var(--text-base)', fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6 }}>{problem}</p>
      <p style={{ fontSize: 'var(--text-base)', color: 'var(--text-secondary)', lineHeight: 1.7 }}>{solution}</p>
    </div>
  )
}
