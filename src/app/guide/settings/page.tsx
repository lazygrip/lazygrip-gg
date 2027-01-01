import Link from 'next/link'
import CopyButton from '@/components/ui/CopyButton'
import type { Metadata } from 'next'
import GuideHeader from '@/components/guide/GuideHeader'
import GuideSection from '@/components/guide/GuideSection'
import GuideCallout from '@/components/guide/GuideCallout'
import GuideImage from '@/components/guide/GuideImage'
import { guideCodeStyle, GuideCommand } from '@/components/guide/GuideCode'

export const metadata: Metadata = {
  title: 'Settings | GRIP-EMS Guide',
  description: 'The GRIP-EMS settings that actually determine whether your sequences run smoothly. SQW, Key Down Casting, Hold While Channeling, click rate, Auto-adjust, the Dynamic SQW Optimiser, the Tempo Advisor, and how they all connect.',
  alternates: {
    canonical: 'https://lazygrip.net/guide/settings',
  },
  openGraph: {
    title: 'Settings | GRIP-EMS Guide',
    description: 'The GRIP-EMS settings that actually determine whether your sequences run smoothly. SQW, Key Down Casting, Hold While Channeling, click rate, Auto-adjust, the Dynamic SQW Optimiser, the Tempo Advisor, and how they all connect.',
    url: 'https://lazygrip.net/guide/settings',
    siteName: 'LazyGrip.net',
    type: 'website',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'LazyGrip.net — GRIP-EMS sequences for World of Warcraft' }],
  },
}

const code = guideCodeStyle

export default function SettingsPage() {
  return (
    <div style={{ maxWidth: 720 }}>
      <GuideHeader
        crumbLabel="Settings"
        title="Settings"
        description={
          <>
            <p style={{ marginBottom: 12 }}>
              GRIP-EMS runs one step of your sequence for every keypress, so how fast you press and how early WoW lets you queue the next spell matter more than you&apos;d think. This page covers those settings and why each one is there. <strong>ms</strong> means milliseconds (1000 is one second), and your latency is the World ms number in WoW&apos;s network display.
            </p>
          </>
        }
      />

      <GuideSection title="Key Down Casting">
        <p style={{ marginBottom: 12 }}>
          <code style={code}>ActionButtonUseKeyDown</code> decides whether abilities fire when you press a key or when you let go. Since v2.4.31 GRIP-EMS leaves it how you have it, and its release notes say sequences work with it on or off. We haven&apos;t tested it off ourselves.
        </p>
        <GuideCallout>
          On a version older than 2.3.14, run /gems settings out of combat, open CVar Health and click Fix if the row isn&apos;t green, or better, just update.
        </GuideCallout>
        <p style={{ marginBottom: 12 }}>
          Leave Hold to Cast (<code style={code}>ActionButtonUseKeyHeldSpell</code>) off. It&apos;s the recommended value, and turning it on can upset some macros.
        </p>
      </GuideSection>

      <GuideSection title="Hold While Channeling">
        <p style={{ marginBottom: 4, fontSize: 'var(--text-xs)', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>Added in v2.4.0 · Works on any channel as of v2.4.14 · Set per sequence version</p>
        <p style={{ marginBottom: 12 }}>
          This decides what happens when you press during a channel. Without it that press casts nothing and still uses up a step. With Hold cursor on, the sequence stays on the same step until the channel is done. Hold + release at max also ends an empowered spell like Fire Breath or Upheaval as soon as it hits full rank, so try it first for those.
        </p>
        <GuideCallout>
          Known issue, still listed in v2.8.0: on some clients Release at max ends the spell at the first rank, with nothing on screen to tell you. If your empowered casts end early, set that version back to Hold cursor.
        </GuideCallout>
        <p style={{ marginBottom: 12 }}>
          With this set you don&apos;t need to write <code style={code}>[channeling]</code> or <code style={code}>[nochanneling]</code> guards into your steps, which saves characters. <code style={code}>[combat]</code> still matters.
        </p>
      </GuideSection>

      <GuideSection title="Spell Queue Window">
        <p style={{ marginBottom: 4, fontSize: 'var(--text-xs)', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>Settings {'>'} CVar Health {'>'} Macro Sequencing</p>
        <p style={{ marginBottom: 12 }}>
          <code style={code}>SpellQueueWindow</code> is how early, in milliseconds before the global cooldown ends, WoW will take your next cast (you can also set it with <GuideCommand>/console SpellQueueWindow</GuideCommand>). Blizzard&apos;s default is 400, which is also the most it allows. The last press inside the window is the one that fires, and presses before it opens are ignored.
        </p>
        <div style={{
          marginTop: 16,
          padding: '14px 16px',
          background: 'var(--bg-primary)',
          border: '0.5px solid var(--border)',
          borderRadius: 'var(--radius-md)',
          fontSize: 'var(--text-sm)',
          color: 'var(--text-secondary)',
          lineHeight: 1.6,
        }}>
          <strong style={{ color: 'var(--text-primary)' }}>Example:</strong> GCD is 1.5s, SQW is 400ms. Queue window opens at 1100ms. You press at 1200ms and again at 1450ms. The 1450ms press is what fires.
        </div>
        <GuideCallout>
          Don&apos;t set it lower than your latency, or your press can reach the server too late and you get dead global cooldowns. If you&apos;re not sure, turn on the optimiser below.
        </GuideCallout>
      </GuideSection>

      <GuideSection title="Dynamic SQW Optimiser">
        <p style={{ marginBottom: 4, fontSize: 'var(--text-xs)', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>Settings {'>'} CVar Health</p>
        <p style={{ marginBottom: 12 }}>
          It&apos;s off until you tick it in CVar Health or type <GuideCommand>/gems sqw on</GuideCommand>. Once on, it watches your latency and sets the window to your latency plus a Safety Buffer (50 to 200, default 100), inside the 50 to 400 range. Go higher on a shaky connection and lower on a steady one. While it runs, the manual slider is locked.
        </p>
        <p style={{ marginBottom: 12 }}>
          It also shows a recommended click rate (global cooldown, minus the queue window, plus latency). That&apos;s a rough guide that knows nothing about your sequence, so for a per-sequence number use the Tempo Advisor below.
        </p>
        <GuideImage
          src="/guide/sqw-optimiser.png"
          alt="The Dynamic SQW Optimiser panel showing the Safety Buffer slider and managed SQW value"
          caption="The Optimiser managing SQW automatically. The slider locks and shows &quot;Managed by SQW Optimiser&quot; while it's running."
        />
      </GuideSection>

      <GuideSection title="Finding your way around CVar Health">
        <p style={{ marginBottom: 4, fontSize: 'var(--text-xs)', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>Settings {'>'} CVar Health</p>
        <p style={{ marginBottom: 12 }}>
          CVar Health lists a few hundred game settings in sections, with a health score out of 100 and a list of what&apos;s costing you points. Green is good, yellow could be better, red is critical and grey is just information, and if something changes a setting between sessions a banner tells you what likely did it. Use the search box or the show only issues filter instead of scrolling.
        </p>
        <p style={{ marginBottom: 12 }}>
          Fix All Critical repairs the red rows (and ticks them for Auto-Fix, if you ever turn that on), Reset All puts Blizzard&apos;s defaults back, and Pin My Choice stops EMS touching a row. Auto-Fix CVars on Login is off until you turn it on. Do all of this out of combat, because WoW locks some of these settings in a fight.
        </p>
      </GuideSection>

      <GuideSection title="The Delve CVar profile">
        <p style={{ marginBottom: 4, fontSize: 'var(--text-xs)', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>Automatic as of v2.3.12</p>
        <p style={{ marginBottom: 12 }}>
          Delves have their own built-in profile, which turns on enemy minion nameplates, stretches nameplate range to 41 yards and widens soft targeting as soon as you enter one.
        </p>
        <GuideCallout>
          If you mapped your own profile to Delves, yours still wins. To get the built-in one, set DelvesLow and DelvesHigh back to it in the Profile Map Editor.
        </GuideCallout>
      </GuideSection>

      <GuideSection title="Click Rate">
        <p style={{ marginBottom: 4, fontSize: 'var(--text-xs)', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>Settings {'>'} General</p>
        <p style={{ marginBottom: 12 }}>
          This is how fast you&apos;re pressing, in milliseconds. It doesn&apos;t limit your presses, it&apos;s the number EMS uses to time pauses and give advice. The default is 250 and the slider runs from 100 to 1000.
        </p>
        <p style={{ marginBottom: 12 }}>
          <strong>Per-Character Click Rate</strong> overrides it for one character, goes as low as 10, and 0 means use the global one.
        </p>
        <GuideCallout>
          Pressing faster than your spells can land doesn&apos;t speed up your rotation. At 80ms with a 1.4 second global cooldown you press about 17 times per cooldown and run 17 steps before one spell lands.
        </GuideCallout>
      </GuideSection>

      <GuideSection title="Auto-adjust click rate per sequence">
        <p style={{ marginBottom: 4, fontSize: 'var(--text-xs)', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>Settings {'>'} Faster, Slower</p>
        <p style={{ marginBottom: 12 }}>
          On by default. While a sequence is active, the Tempo Advisor&apos;s number for it replaces both click rate settings, and the slider label changes to Auto. If your Per-Character Click Rate never seems to do anything, this is why, so turn it off.
        </p>
      </GuideSection>

      <GuideSection title="Health Check">
        <p style={{ marginBottom: 4, fontSize: 'var(--text-xs)', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>/gems health</p>
        <p style={{ marginBottom: 12 }}>
          <GuideCommand>/gems health</GuideCommand> (v2.4.29 and later) lists what&apos;s stopping your sequences from running and what to do about each, things like dead keys, steps the game refuses in combat and settings that matter. It only checks out of combat.
        </p>
        <p style={{ marginBottom: 12 }}>
          From v2.5.0 it also opens Refused Casts (<GuideCommand>/gems refused</GuideCommand>), which shows what the game turned down in your last 10 fights and why. That list clears when you log out or reload.
        </p>
        <p style={{ marginBottom: 12 }}>
          From v2.8.0 EMS also tells you in chat after a fight when your presses went round the whole sequence between casts, so the same few steps met every cast and the rest sat waiting. It takes a round of ten presses or more, Refused Casts shows it per fight, and you can turn the chat line off in the settings below the warning about talents.
        </p>
        <p style={{ marginBottom: 12 }}>
          Since v2.4.31 it&apos;s also worth knowing that the game hides most auras from addons in combat, so a HasBuff or HasDebuff check can read no while the buff is up. If a conditional buff step never fires in a fight, check that first. The Variables tab warns you about it.
        </p>
        <p style={{ marginBottom: 12 }}>
          Copy Report gives you one block of text for a bug report with names swapped out. Read it once before you post it.
        </p>
      </GuideSection>

      <GuideSection title="Keybind Conflicts">
        <p style={{ marginBottom: 4, fontSize: 'var(--text-xs)', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>Added in v2.4.0 · /gems keys or the Keybind tab</p>
        <p style={{ marginBottom: 12 }}>
          <GuideCommand>/gems keys</GuideCommand>, or Check Conflicts on the Keybind tab, checks every key your sequences use against your other bindings and names the addon that took one where it can. It&apos;s the first thing to run when a key works on one character and not another.
        </p>
        <p style={{ marginBottom: 12 }}>
          Read before you press Fix on a cast redirect: it sets Self Cast, Focus Cast or Mouseover Cast to None, which turns off that branch in every sequence, and on every character sharing account-wide bindings. It asks before changing anything.
        </p>
        <GuideImage
          src="/guide/keybind-conflicts.png"
          alt="The keybind conflict checker listing a key and what owns it"
          caption="Check Conflicts run against a sequence's key. It names whatever else has claimed the bind, including the modifier combinations."
        />
        <GuideCallout>
          If a fix doesn&apos;t stick, run it again and use Undo.
        </GuideCallout>
      </GuideSection>

      <GuideSection title="Tempo Advisor">
        <p style={{ marginBottom: 4, fontSize: 'var(--text-xs)', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>Settings {'>'} Faster, Slower</p>
        <p style={{ marginBottom: 12 }}>
          The optimiser above tunes a WoW setting from your latency. The Tempo Advisor looks at your sequence and how you play it and recommends a click rate for that sequence. It starts with an estimate when you save (marked Estimated), and after 30 logged samples blends in your real play (marked Calibrated).
        </p>
        <p style={{ marginBottom: 12 }}>
          The Faster, Slower page has Auto-adjust, a movable overlay showing your pace against the recommendation, a clicks per second line and mismatch alerts (off by default).
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 16 }}>
          {[
            { cmd: '/gems fs', desc: 'Show the Tempo Advisor readout for your current sequence' },
            { cmd: '/gems fs <sequence name>', desc: 'Show the readout for a specific sequence' },
            { cmd: '/gems fs overlay', desc: 'Show or hide the Faster, Slower overlay' },
            { cmd: '/gems fs lock', desc: 'Lock or unlock the overlay so it cannot be dragged' },
            { cmd: '/gems fs alert', desc: 'Turn mismatch alerts on or off' },
            { cmd: '/gems fs reset', desc: 'Clear the off-GCD classifications EMS has learned and re-run the analysis on your loaded sequences' },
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

        <GuideImage
          src="/guide/tempo-advisor.png"
          alt="Tempo Advisor chat output recommending a click rate for the current sequence"
          caption="A Tempo Advisor readout in chat, showing the recommended click rate for the sequence actually being played."
        />
        <GuideCallout>
          A big rework of a sequence doesn&apos;t clear what the Advisor already learned, and /gems fs reset doesn&apos;t either, so give the new version some real pulls before you trust Calibrated.
        </GuideCallout>
      </GuideSection>

      <GuideSection title="Spell Cache Viewer">
        <p style={{ marginBottom: 4, fontSize: 'var(--text-xs)', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>/gems spellcache</p>
        <p style={{ marginBottom: 12 }}>
          <GuideCommand>/gems spellcache</GuideCommand> shows what spell ID and icon EMS has for a name. Look here when an icon is missing or the Tempo Advisor calls a spell unknown, which usually means a patch renamed it. <GuideCommand>/gems revalidate</GuideCommand> re-tags every sequence.
        </p>
        <GuideImage
          src="/guide/spell-cache-viewer.png"
          alt="The Spell Cache Viewer listing spell names, icons, and spell IDs"
          caption="The Spell Cache Viewer. It's a lookup of name-to-icon-and-ID, not a tooltip, so there's no cast time, cooldown, or spell school breakdown here."
        />
      </GuideSection>

      <GuideSection title="Trackers, freeze and other switches">
        <p style={{ marginBottom: 12 }}>
          The <strong>Tracker HUD</strong> shows an icon for each sequence on screen, always, only in combat, only while you have a target or never, and <GuideCommand>/gems tracker</GuideCommand> turns it on and off. The <strong>Floating Menu</strong> is a small button you can put on screen for quick access. Both can be resized and locked in place.
        </p>
        <p style={{ marginBottom: 12 }}>
          <strong>Hold to Freeze</strong> pauses the active sequence on its current step for as long as you hold the modifier you pick, and it carries on from there when you let go.
        </p>
        <p>
          <strong>Auto-refresh macro-reference steps</strong> under General updates a step built from one of your macros after you edit the macro. It&apos;s off by default.
        </p>
      </GuideSection>

      <GuideSection title="Accessibility">
        <p style={{ marginBottom: 12 }}>
          <strong>Turn on Accessibility Mode</strong> does it all in one step: a simpler editor, speech, high contrast colours, less motion, sound cues, a ring around your cursor and bigger text and click areas. Each of those also has its own setting under Accessibility, along with colour vision correction, a flicker safe mode and an easier to read font for Latin alphabets (Atkinson Hyperlegible).
        </p>
        <p>
          EMS can also say out loud when a sequence stops or is held, when another version takes over and when a key runs no sequence. Those three are off until you turn them on, and they&apos;re silent while the game&apos;s Dialog sound is off. For a screen reader, EMS can write what it announces to a chat window only you see.
        </p>
      </GuideSection>

      <GuideSection title="How these settings connect">
        <p style={{ marginBottom: 12 }}>
          Each press runs one step, the global cooldown caps how fast spells land, the queue window decides when your next press counts, and the Tempo Advisor tells you the pace that suits the sequence.
        </p>
      </GuideSection>

      <GuideSection title="It is mostly preference">
        <p style={{ marginBottom: 12 }}>
          A sequence that runs great for the person who built it can run badly for you, because gear, latency, movement and the fight all change how it feels. Change one thing at a time, test it and keep what works.
        </p>
      </GuideSection>

      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 48, paddingTop: 24, borderTop: '0.5px solid var(--border)' }}>
        <Link href="/guide/installation" style={{ fontSize: 'var(--text-sm)', color: 'var(--accent)', textDecoration: 'none', fontWeight: 500 }}>
          Back: Installation
        </Link>
        <Link href="/guide/how-it-works" style={{ fontSize: 'var(--text-sm)', color: 'var(--accent)', textDecoration: 'none', fontWeight: 500 }}>
          Next: How it works
        </Link>
      </div>
    </div>
  )
}
