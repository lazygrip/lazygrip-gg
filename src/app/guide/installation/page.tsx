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
  description: 'How to install GRIP-EMS, bind your first sequence and fix the problems new users hit most.',
  alternates: {
    canonical: 'https://lazygrip.net/guide/installation',
  },
  openGraph: {
    title: 'Installation | GRIP-EMS Guide',
    description: 'How to install GRIP-EMS, bind your first sequence and fix the problems new users hit most.',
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
            Installing GRIP-EMS takes about two minutes. After that there&apos;s one setting worth a look and a key to bind, and you&apos;re casting. The full settings breakdown is on the <Link href="/guide/settings" style={{ color: 'var(--accent)', textDecoration: 'none', fontWeight: 500 }}>Settings</Link> page.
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
        <Step number={1} label="Leave Key Down Casting how you have it">
          <p style={{ marginBottom: 8 }}>GRIP-EMS v2.4.31 stopped forcing this setting on at login, and its release notes say sequences run with it on or off, so there&apos;s nothing to change.</p>
          <GuideCallout>Running something older than 2.3.14? Update through your addon manager first, because on those versions this setting is the usual reason a keypress does nothing.</GuideCallout>
        </Step>

        <Step number={2} label="Verify your SpellQueueWindow">
          <p>The Spell Queue Window is how early, in milliseconds, WoW will accept your next cast before the global cooldown ends. The default of 400 is fine to start with, the CVar Health tab flags it if it looks off, and the <Link href="/guide/settings" style={{ color: 'var(--accent)', textDecoration: 'none' }}>Settings</Link> page covers tuning it.</p>
          <GuideImage
            src="/guide/cvar-health-tab.png"
            alt="The CVar Health tab in GRIP-EMS settings, showing Macro Sequencing rows"
            caption="CVar Health, open on the Macro Sequencing row group. Green means correctly set; a Fix button appears next to anything that isn't."
          />
        </Step>
      </GuideSection>

      <GuideSection title="What you will not see and why" layout="stack">
        <p style={{ fontSize: 'var(--text-base)', color: 'var(--text-secondary)', lineHeight: 1.7 }}>
          GRIP-EMS binds a key straight to the sequence, so you don&apos;t need a button on your bars. It also makes a macro for each sequence, named GEMS: plus the sequence name, which you can drag from <GuideCommand>/macro</GuideCommand> onto a bar if you want something to click. Either way a sequence moves one step per press, so you keep pressing. Since v2.4.30 the macro on a bar casts too, though lines like /castsequence, /startattack, /targetenemy and /run still need the key you set in EMS (that&apos;s from the release notes, we haven&apos;t tried it), so bind a key first.
        </p>
      </GuideSection>

      <GuideSection title="Ready sequences" layout="stack">
        <p style={{ fontSize: 'var(--text-base)', color: 'var(--text-secondary)', lineHeight: 1.7 }}>
          If you&apos;d rather not start from a blank list, GRIP-EMS comes with ready sequences from v2.7.0, for most specs on Retail and WoW Forever but not all of them. An empty sequence list has a <strong>Ready sequences</strong> button and so does the import window, <strong>Add</strong> puts one in your list (Undo Last Import takes it back out), <strong>Talents</strong> gives you the talent string it was made for and you bind the key yourself. They&apos;ve only been tried in a simulator, and if you added a Feral Druid or Shadow Priest one on Retail, or a Balance Druid or Protection Warrior one on Forever, before v2.8.0, click Add again. The same goes for an Enhancement Shaman or Subtlety Rogue one on Retail added before v2.8.1.
        </p>
      </GuideSection>

      <GuideSection title="Binding a key" layout="stack">
        <p style={{ fontSize: 'var(--text-base)', color: 'var(--text-secondary)', lineHeight: 1.7 }}>
          To bind a key to a sequence, open the sequence in the GRIP-EMS editor, go to the Keybind tab and assign a key. Binds are stored per spec, and since v2.4.22 a sequence can have more than one, say a mouse button and a keyboard key. From chat it&apos;s <GuideCommand>/gems bind &lt;sequence&gt; &lt;key&gt; --add</GuideCommand> to add a key and <GuideCommand>/gems unbind &lt;sequence&gt; &lt;key&gt;</GuideCommand> to remove one.
        </p>
        <GuideImage
          src="/guide/keybind-tab-bound.png"
          alt="The Keybind tab in the GRIP-EMS editor with a key bound to a sequence"
          caption="The Keybind tab with a key already bound. This is where a sequence gets its key, and there is no separate WoW keybind menu entry to hunt for."
        />
        <p style={{ fontSize: 'var(--text-base)', color: 'var(--text-secondary)', lineHeight: 1.7, marginTop: 12 }}>
          If you&apos;d rather put a sequence straight onto an action bar slot, Daxomault&apos;s <a href="https://www.curseforge.com/wow/addons/grip-ems-actionbutton-override" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)', textDecoration: 'none', fontWeight: 500 }}>GRIP-EMS Actionbutton Override</a> plugin does that, by right-click menu or by dragging from the sequence list. It&apos;s optional. On WoW Forever, drag the sequence onto a visible button with override editing switched on, and do it out of combat.
        </p>
      </GuideSection>

      <GuideSection title="Quick sanity check" layout="stack">
        <p style={{ fontSize: 'var(--text-base)', color: 'var(--text-secondary)', lineHeight: 1.7, marginBottom: 16 }}>Before moving on, confirm these four things are true:</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {[
            'You\'re on the newest version of GRIP-EMS',
            'You have at least one sequence imported or created',
            'That sequence has a keybind assigned in the Keybind tab',
            'You are in your spec\'s required form, if it has one, when testing',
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
          solution="It's almost always out of date and not broken, because the game won't load an addon that doesn't name the current patch unless you tell it to. Update through your addon manager and log in again. If it still isn't listed, check that the folder is named GRIP-EMS and sits directly inside World of Warcraft\_retail_\Interface\AddOns (_forever_ on WoW Forever)."
        />
        <TroubleshootItem
          problem="Keybind is set but nothing fires"
          solution="Update GRIP-EMS first. Then check that you have a target and that the key is assigned on the sequence's Keybind tab, not only in WoW's keybind menu. Run /gems keys to see whether another addon is eating the key, or /gems health (v2.4.29 and later) for a list of what stops a sequence running and how to fix it."
        />
        <TroubleshootItem
          problem="Key still shows correctly in /gems but pressing it does nothing after a loading screen"
          solution="This was a bug up to v2.4.0 and it's fixed, so update. If you're current and still see it, run /gems keys to check for a conflict."
        />
        <TroubleshootItem
          problem="A sequence on my action bar goes back to step 1 on every press"
          solution="Untick Left Click in the sequence's reset settings. A bar passes your key press to the GEMS: macro as a left click, so with Left Click set to reset it starts over every time. A key bound on the Keybind tab isn't affected."
        />
        <TroubleshootItem
          problem="I put the GEMS: macro on my action bar and clicking it casts nothing"
          solution="Update to v2.4.30 or later and log in again so your macros get their new text. Before that the macro moved the sequence along without casting. Lines such as /castsequence, /startattack, /targetenemy, /run and a cast at your cursor still only work from the key you set in EMS, and the Steps tab, the Repair window and /gems health point them out."
        />
        <TroubleshootItem
          problem="A spell in an imported sequence turned into a different one after a login"
          solution="Update to v2.5.1 or later. Older versions could rename a talent spell at login (Barbed Shot into Steady Shot, for one), and the names come back at your next login with that talent picked. If you saved the step while it was renamed, type the spell in once more."
        />
        <TroubleshootItem
          problem="Sequence fires once then stops"
          solution="GRIP-EMS advances one step for each keypress it receives, so one press fires one step and then waits for your next press. Press the key again for every step you want to fire."
        />
        <TroubleshootItem
          problem="Sequence is greyed out, or its key stops working until you mount or reload"
          solution="This was a bug and it's fixed, so update. Clicking the greyed-out row in the editor wakes it up straight away."
        />
        <TroubleshootItem
          problem="Sequence key dies after skyriding or leaving a vehicle"
          solution="Update GRIP-EMS, the keybind is restored after skyriding, vehicles and possession. Pressing your sequence key while skyriding with a target you can attack will dismount you and cast in one press."
        />
        <TroubleshootItem
          problem="Sequence key fires mid-air or vehicle keys are dead on first flight of the session"
          solution="This was a bug on the first flight of a session and it's fixed, so update. If you're current and still see it, report it in the Discord with your GRIP-EMS version and how often it happens."
        />
        <TroubleshootItem
          problem="Another addon keeps stealing my sequence keybinds"
          solution="Some addons override-bind the same keys GRIP-EMS uses, and whoever loads last wins. Run /gems keys, or click Check Conflicts on the Keybind tab, and GRIP-EMS checks every key your sequences use, including vehicle and pet battle slots, against your saved bindings and names the addon behind a conflicting binding where it can. It clears two known kinds of conflict for you directly; Undo backs out the last change if something else grabs the key again afterward. GRIP-EMS does not fight for the bind otherwise, it just tells you who took it."
        />
        <TroubleshootItem
          problem="Sequence says a spell cannot be found, but it works fine once I am in the right form or proc"
          solution="That's expected. Some spells only exist in a certain form or proc (Void Volley during Voidform, for one), so GRIP-EMS can't find them outside it. If the step works once you're in that state there's nothing to fix."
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
            { cmd: '/gems health', desc: 'Lists what is stopping your sequences from running and what to do about each (v2.4.29 and later)' },
            { cmd: '/gems refused', desc: 'Shows the casts the game refused in your last fights and why (v2.5.0 and later)' },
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
