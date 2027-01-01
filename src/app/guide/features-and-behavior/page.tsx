import Link from 'next/link'
import type { Metadata } from 'next'
import GuideHeader from '@/components/guide/GuideHeader'
import GuideSection from '@/components/guide/GuideSection'
import GuideCallout from '@/components/guide/GuideCallout'
import GuideImage from '@/components/guide/GuideImage'
import { guideCodeStyle, GuideCommand } from '@/components/guide/GuideCode'

export const metadata: Metadata = {
  title: 'Features and Behavior | GRIP-EMS Guide',
  description: 'Reference for the rest of what GRIP-EMS does: Pause, reset conditions, skyriding, context versions and per-loadout keybinds, keybind recovery, Interleave, the plugin API, imports, the display layer, and sharing sequences.',
  alternates: {
    canonical: 'https://lazygrip.net/guide/features-and-behavior',
  },
  openGraph: {
    title: 'Features and Behavior | GRIP-EMS Guide',
    description: 'Reference for the rest of what GRIP-EMS does: Pause, reset conditions, skyriding, context versions and per-loadout keybinds, keybind recovery, Interleave, the plugin API, imports, the display layer, and sharing sequences.',
    url: 'https://lazygrip.net/guide/features-and-behavior',
    siteName: 'LazyGrip.net',
    type: 'website',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'LazyGrip.net — GRIP-EMS sequences for World of Warcraft' }],
  },
}

const code = guideCodeStyle

export default function FeaturesAndBehaviorPage() {
  return (
    <div style={{ maxWidth: 720 }}>
      <GuideHeader
        crumbLabel="Features and behavior"
        title="Features and behavior"
        description="Everything else GRIP-EMS does, one short section each. Look up the one you need."
      />

      <GuideSection title="The Pause step">
        <p style={{ marginBottom: 12 }}>
          A Pause holds the sequence on purpose. Every press during it casts nothing, which is how you stop one spell from clipping another or leave room for a proc. Try a one click pause first.
        </p>
        <p style={{ marginBottom: 12 }}>
          You can set its length in clicks, milliseconds or global cooldowns. Timed pauses are worked out from your Click Rate, so they&apos;re only as accurate as that number is close to how fast you really press. A timed pause really waits since v2.4.28, so if an old sequence suddenly feels slow, set that pause to one click. To stop a press in the middle of a channel from using up a step, use Hold While Channeling on the <Link href="/guide/settings" style={{ color: 'var(--accent)', textDecoration: 'none', fontWeight: 500 }}>Settings</Link> page instead.
        </p>
        <p style={{ marginBottom: 12 }}>
          Hold to Freeze is the manual version. Turn it on under <GuideCommand>/gems settings</GuideCommand>, pick Shift, Control or Alt, and while you hold that key your presses cast nothing and stay on the same step, including any lines you wrote for that key. It&apos;s off by default.
        </p>
      </GuideSection>

      <GuideSection title="Reset conditions">
        <p style={{ marginBottom: 12 }}>
          These send the sequence back to step 1, and you can combine them.
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, margin: '12px 0' }}>
          {[
            { label: 'Reset on Combat End', desc: 'When you leave combat. Most tank and DPS sequences want this, so the opener fires on every pull.' },
            { label: 'Reset on Target Change', desc: 'When your target changes, but only out of combat.' },
            { label: 'Spec Change', desc: 'When you change spec.' },
            { label: 'Equipment Change', desc: 'When you swap gear, out of combat.' },
            { label: 'Timer (sec)', desc: 'After that many seconds without a press.' },
          ].map(r => (
            <div key={r.label} style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 16px', fontSize: 'var(--text-sm)' }}>
              <span style={{ fontWeight: 600, minWidth: 160 }}>{r.label}</span>
              <span style={{ flex: 1, minWidth: 220, color: 'var(--text-secondary)' }}>{r.desc}</span>
            </div>
          ))}
        </div>
        <GuideImage
          src="/guide/reset-conditions-panel.png"
          alt="The reset conditions panel in the GRIP-EMS editor with combat and target reset options"
          caption="The reset conditions panel. These can be combined, and most tank and DPS sequences run with Reset on Combat End enabled."
        />
        <GuideCallout>
          Reset on target does nothing in the middle of a fight, so switching mobs mid pull won&apos;t replay your opener.
        </GuideCallout>
        <p style={{ marginBottom: 12 }}>
          A reset modifier is separate: hold it while you press the key and the sequence starts over. Watch Left Click in particular, because a macro on an action bar key sends a left click, so a sequence on a bar with Left Click set to reset goes back to step 1 on every press. A timer that runs out mid fight resets after the fight. Right click, middle click and the side buttons only reset when a macro line of your own clicks the sequence with that button, and a Shift, Ctrl or Alt variant ignores a reset on its own key.
        </p>
      </GuideSection>

      <GuideSection title="Step toggle keys">
        <p style={{ marginBottom: 12 }}>
          You can give a single step its own on and off key. Right click the step in the editor, choose Set Toggle Key and press the key you want, or use <GuideCommand>/gems stepkey</GuideCommand>. It only works out of combat, and a key that&apos;s already bound is refused.
        </p>
      </GuideSection>

      <GuideSection title="Skyriding and mount behavior">
        <p style={{ marginBottom: 12 }}>
          With an attackable target, one press dismounts you and casts that step. Without one, the key goes to your skyriding bar as usual. You need Auto Dismount in Flight turned on in WoW&apos;s settings, and Druids need Auto Unshift as well.
        </p>
      </GuideSection>

      <GuideSection title="Context switching and multi-version sequences">
        <p style={{ marginBottom: 12 }}>
          One sequence can hold several versions, say one for raid and one for Mythic+, and EMS switches to the right one when you zone in. Add a second version with the small + next to the version number and the Conditions tab appears, where you tick what each version is for.
        </p>
        <GuideImage
          src="/guide/context-tab-tiers.png"
          alt="The Conditions tab on a sequence version, with content-type checkboxes for raids, dungeons, and Mythic+ tiers"
          caption="The Conditions tab, which only shows content once a sequence has a second version, so add one from the small + next to &quot;Version N of N&quot; to unlock it."
        />
        <p style={{ marginBottom: 12 }}>
          Versions can also follow your spec or saved talent build. The first of these that applies wins: a version you&apos;ve pinned, then talent build, then spec, then level, then your context ticks, then the default. Pinning is how you force one, say for testing, and it holds until you unpin it.
        </p>
        <p style={{ marginBottom: 12 }}>
          Levels came in with v2.5.0. Under Version per level on the Conditions tab, each row says from which level a version runs, and the highest row you&apos;ve reached counts. A row can also wait until you know a spell. If someone imports your sequence on an older EMS, the level rows are left out.
        </p>
        <p style={{ marginBottom: 12 }}>
          Per-loadout keybinds (Settings, General) are a different thing. They decide which keys fire a sequence for each talent loadout, where versions decide what the sequence does. The slash form is <GuideCommand>/gems bind &lt;sequence&gt; &lt;key&gt; --loadout &lt;name or id&gt;</GuideCommand>.
        </p>
        <p style={{ marginBottom: 12 }}>
          Since v2.5.0 one key can also run a different sequence in each form. Click Other sequence in a form... on the Keybind tab, then pick the key, the form and the sequence. The key changes when you shift, in combat too.
        </p>
      </GuideSection>

      <GuideSection title="Keybind recovery">
        <p style={{ marginBottom: 12 }}>
          If your sequence keys stop working and you&apos;re not in a vehicle, pet battle or cutscene, run <GuideCommand>/gems binds restore</GuideCommand> first. EMS saves your binds every time you load in, and it warns you when some go missing.
        </p>
      </GuideSection>

      <GuideSection title="Per-step Disable and the sequence tracker">
        <p style={{ marginBottom: 12 }}>
          You can disable a step in the editor without deleting it, which is handy for testing. A disabled sequence also disappears from the tracker and your action bar.
        </p>
      </GuideSection>

      <GuideSection title="Viewing sequences from other characters">
        <p style={{ marginBottom: 12 }}>
          Sequences are saved per character, so a new alt starts with an empty list and that&apos;s normal. Tick Other characters in the sequence list to see what your other characters have. It&apos;s read only, but copy to character will deliver a sequence the next time you log into that one. Each character shows up after you&apos;ve logged into it once.
        </p>
      </GuideSection>

      <GuideSection title="Interleave / Weave">
        <p style={{ marginBottom: 12 }}>
          Interleave drops an action in every N steps for you, so you don&apos;t have to place it by hand. It suits maintenance buffs, trinkets and cooldowns. The interval runs from 1 to 50 and starts at 2, and inside a Loop it counts that loop&apos;s steps only.
        </p>
        <GuideImage
          src="/guide/interleave-node.png"
          alt="An Interleave action node in a sequence's step list, set to fire every 3 steps"
          caption="A real Interleave node, Red Moon set to Every: 3, woven into the loop without being manually placed at every third step."
        />
        <GuideCallout>
          If it never fires, check that the interval isn&apos;t longer than the block it sits in (EMS warns you). There&apos;s also a cap of 200 interleaved copies per sequence, and past it you quietly get fewer than you asked for.
        </GuideCallout>
      </GuideSection>

      <GuideSection title="Plugin support">
        <p style={{ marginBottom: 12 }}>
          Other addons can add to GRIP-EMS through its plugin API, things like new export formats or sequences on action buttons. If you don&apos;t run a plugin, nothing changes. If you want to write one, start with the <a href="https://jesperlive.github.io/GRIP-EMS-PluginAPI/" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)', textDecoration: 'none', fontWeight: 500 }}>plugin API docs</a>, and if an AI is helping you, paste in their AI context pack first so it doesn&apos;t invent methods.
        </p>
      </GuideSection>

      <GuideSection title="Importing sequences and macro name collisions">
        <p style={{ marginBottom: 12 }}>
          Paste a string into the import window or <GuideCommand>/gems import</GuideCommand>. One paste can hold several strings, and any macros they need are listed and made for you. A macro you wrote yourself isn&apos;t overwritten, so if one is skipped because the names match, rename one and import again. Add as version brings an import in as a version of one of your own sequences, and importing something again keeps the macros you edited unless you tick them. With Auto-Accept from Friends on, <GuideCommand>/gems accept</GuideCommand> opens something a friend sent that you already have.
        </p>
        <p style={{ marginBottom: 12 }}>
          Since v2.5.0 you can update a sequence you&apos;ve edited without losing your edits. Import the newer copy and a window lists every difference. Your own changes stay, the author&apos;s changes come in, and where you both changed the same thing you pick. The first update of a sequence you imported before v2.5.0 still opens the normal import window. If an import was a mistake, <GuideCommand>/gems import undo</GuideCommand> takes the last one back, out of combat.
        </p>
        <p style={{ marginBottom: 12 }}>
          Imported Lua code doesn&apos;t run until you&apos;ve seen it and allowed it. Moving over from GSE has its own page, <Link href="/guide/from-gse" style={{ color: 'var(--accent)', textDecoration: 'none', fontWeight: 500 }}>Coming from GSE</Link>.
        </p>
      </GuideSection>

      <GuideSection title="The visual display layer versus what actually executes">
        <p style={{ marginBottom: 12 }}>
          The editor preview and what actually runs aren&apos;t the same thing. The preview can leave out a line it doesn&apos;t recognize, but WoW still runs it, so a missing preview step isn&apos;t a broken one.
        </p>
        <p style={{ marginBottom: 12 }}>
          If you made sequences on a version older than v2.4.14, check any proc or talent swapped spells by hand, because older builds could save the wrong spell name.
        </p>
      </GuideSection>

      <GuideSection title="Discord messages in guild chat">
        <p>
          This one isn&apos;t about sequences, but from v2.6.0 EMS can sort the messages a linked Discord channel drops into your guild chat, leaving them as the guild has it, keeping them to one chat window or hiding them, with mute, highlight and alert words. From v2.8.1 mute and highlight follow the character that person last played, so pick anyone you muted earlier again. It&apos;s off until you turn it on under <strong>Discord in Guild Chat</strong> in the settings, and the release notes say it had only been tried with test messages.
        </p>
      </GuideSection>

      <GuideSection title="Sharing sequences and authorship">
        <p style={{ marginBottom: 12 }}>
          Besides export strings, <GuideCommand>/gems send &lt;name&gt; &lt;player&gt;</GuideCommand> sends a sequence straight to another player who runs EMS. Sharing is on by default, and the settings let you turn it off, accept automatically from friends or block somebody.
        </p>
        <p style={{ marginBottom: 12 }}>
          Check <strong>Authorship Privacy</strong> before you share. New sequences default to Public, and an export then carries your identity with your character&apos;s name and realm. Pseudonymous sends a name you choose instead (people can still tell two of your sequences share an author), and Private leaves your identity out.
        </p>
        <p style={{ marginBottom: 12 }}>
          If you send a sequence somebody else wrote, or run <GuideCommand>/gems export</GuideCommand> on it, EMS names the author and asks you to confirm. A sequence marked do not share stays that way in copies. Your own work goes out without a prompt. If a sequence with modifier variants shared before v2.4.29 reads Modified, its author needs to save and share it again.
        </p>
        <p style={{ marginBottom: 12 }}>
          An import that says Tampered has been changed since its author signed it, or uses something your older version of EMS doesn&apos;t understand, so update first. Before v2.5.2 an import, a login or a save could also swap a spell for another one with the same name, which made a sequence you hadn&apos;t touched read as changed, so import that one again. Up to v2.5.2 an untouched import could also read as modified simply because importing it counted as a change, which v2.6.0 fixed, and the copies you already have don&apos;t need importing again. Sequences built on LazyGrip show the author as unverified, because the site can&apos;t sign them.
        </p>
      </GuideSection>

      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 48, paddingTop: 24, borderTop: '0.5px solid var(--border)' }}>
        <Link href="/guide/how-it-works" style={{ fontSize: 'var(--text-sm)', color: 'var(--accent)', textDecoration: 'none', fontWeight: 500 }}>
          Back: How it works
        </Link>
        <Link href="/guide/building-sequences" style={{ fontSize: 'var(--text-sm)', color: 'var(--accent)', textDecoration: 'none', fontWeight: 500 }}>
          Next: Building sequences
        </Link>
      </div>
    </div>
  )
}
