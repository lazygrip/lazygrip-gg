import Link from 'next/link'
import type { Metadata } from 'next'
import GuideHeader from '@/components/guide/GuideHeader'
import GuideSection from '@/components/guide/GuideSection'
import GuideCallout from '@/components/guide/GuideCallout'
import GuideImage from '@/components/guide/GuideImage'
import { guideCodeStyle, GuideCommand } from '@/components/guide/GuideCode'

export const metadata: Metadata = {
  title: 'How GRIP-EMS Works | GRIP-EMS Guide',
  description: 'The core mental model behind GRIP-EMS: the secure execution environment, how the step engine advances, proc-gated abilities, step functions, and modifiers.',
  alternates: {
    canonical: 'https://lazygrip.net/guide/how-it-works',
  },
  openGraph: {
    title: 'How GRIP-EMS Works | GRIP-EMS Guide',
    description: 'The core mental model behind GRIP-EMS: the secure execution environment, how the step engine advances, proc-gated abilities, step functions, and modifiers.',
    url: 'https://lazygrip.net/guide/how-it-works',
    siteName: 'LazyGrip.net',
    type: 'website',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'LazyGrip.net — GRIP-EMS sequences for World of Warcraft' }],
  },
}

const code = guideCodeStyle

export default function HowItWorksPage() {
  return (
    <div style={{ maxWidth: 720 }}>
      <GuideHeader
        crumbLabel="How it works"
        title="How GRIP-EMS works"
        description="Before you build a sequence, you need the right mental model. Three things in particular will save you hours of confusion: what WoW's secure execution environment actually restricts, how GRIP-EMS advances through steps, and what WoW does with the macro line on a step once the addon hands it over."
      />

      <GuideSection title="The secure execution environment">
        <p>WoW runs combat-related addon code in a restricted sandbox, the secure execution environment, so that addons can&apos;t make decisions for you, like casting when your health drops below 40% or when the boss casts something. A lot of the game&apos;s Lua simply isn&apos;t available inside a step.</p>
        <p style={{ marginTop: 12 }}>That catches people who come from programming and try to write logic into a step, with <code style={code}>UnitPower(&quot;player&quot;)</code> for combo points or <code style={code}>GetTime()</code> for timing. Both return nil there and the sequence crashes.</p>
        <p style={{ marginTop: 12 }}>What you can use is the standard macro conditionals, things like <code style={code}>[combat]</code>, <code style={code}>[mod:shift]</code>, <code style={code}>[known:SpellName]</code>, <code style={code}>[noform:1]</code> and <code style={code}>[nochanneling]</code>, which the macro engine reads itself.</p>
        <p style={{ marginTop: 12 }}>GRIP-EMS&apos;s Variables system fills part of the gap, because a variable is worked out before the macro is built, outside the sandbox.</p>
        <SecureEnvironmentDiagram />
        <p style={{ marginTop: 12 }}>Variables can use <code style={code}>HasBuff</code>, <code style={code}>HasDebuff</code>, <code style={code}>SpellReady</code> and <code style={code}>SpellOnCooldown</code>, which answer true or false. Numbers are off limits (Holy Power, combo points, buff stacks, time remaining), and comparing or doing math on them throws an error. If an aura only exists at the count you care about, check for the aura instead.</p>
        <p style={{ marginTop: 12 }}>The other catch is that a variable is baked into your macro text when it&apos;s built, not read on each press. With <code style={code}>UNIT_AURA</code> in its Events field it re-checks when your auras change, but the rebuild has to wait until you leave combat. So Variables are good for things that hold for a whole pull (talents, spec, a raid buff) and no good for short proc windows.</p>
        <p style={{ marginTop: 12 }}>A <code style={code}>~name~</code> variable works in a step, in Key Press, in Key Release and inside another variable (v2.4.25 and later).</p>
      </GuideSection>

      <GuideSection title="How the step engine actually advances">
        <p>By default GRIP-EMS is Sequential, so each press runs the next step and it loops back to step 1 after the last one. It moves on every time, whether or not the spell went out.</p>

        <p style={{ marginTop: 16 }}>What happens on the press is up to WoW. If a <code style={code}>/cast</code> line names a global cooldown spell that can&apos;t go because it&apos;s on cooldown, the cast lines under it don&apos;t run that press, and a <code style={code}>/castsequence</code> stuck on one does the same. A spell off the global cooldown (<a href="https://warcraft.wiki.gg/wiki/Barkskin" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)' }}>Barkskin</a>, for one) doesn&apos;t block, so you can put it above another cast. A line whose conditional is false is skipped and the next one gets its turn. That&apos;s from <a href="https://wowpedia.fandom.com/wiki/Making_a_macro" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)' }}>Wowpedia&apos;s macro guide</a>, we haven&apos;t logged it ourselves.</p>

        <p style={{ marginTop: 16 }}>This matters for defensives. A press that casts nothing isn&apos;t retried, and on a 30 step loop it&apos;s thirty presses before that step comes around again, long enough for Ironfur to fall off. Shorten the loop, move the step earlier or give it a per-step interval.</p>
      </GuideSection>

      <GuideSection title="Proc-gated abilities">
        <p>If a step names a spell you can&apos;t cast right now, that press does nothing and the sequence moves on. No macro conditional can test for a proc.</p>
        <p style={{ marginTop: 12 }}>Where WoW swaps a button to its proc version, write the base spell and the swap happens for you. Arms Warrior&apos;s Slam turning into Heroic Strike is the classic case: <GuideCommand>/cast Slam</GuideCommand> gets you Heroic Strike while the proc is up. <GuideCommand>/cast Heroic Strike</GuideCommand> casts nothing whenever the proc is down, and <GuideCommand>/cast Heroic Strike; Slam</GuideCommand> never reaches Slam, because a clause with no conditional is always true.</p>
        <GuideCallout>
          If the proc is a separate spell and not a replacement for the base one, some presses on that step will do nothing, so keep anything else on that step above the proc line.
        </GuideCallout>
        <p style={{ marginTop: 12 }}>Don&apos;t lean on <code style={code}>[known:SpellName]</code> for a spell a talent or buff only lends you, because the game can answer it two different ways and the step may do nothing even though the editor says it passes.</p>
        <p style={{ marginTop: 12 }}>Put <code style={code}>[nochanneling]</code> on finisher steps like Rip or Final Verdict so they don&apos;t clip a channel. Don&apos;t add <code style={code}>[combat]</code> on top of it, that fails silently.</p>
      </GuideSection>

      <GuideSection title="Step functions">
        <p>GRIP-EMS supports four step functions that control how the engine decides which step fires next. Sequential is the default and the one you will use for most rotations.</p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 16 }}>
          {[
            {
              name: 'Sequential',
              tag: 'Default',
              desc: 'Fires step 1, then 2, then 3, loops to 1. One advance per keypress. This is the correct choice for rotations where order matters, including tank defensive cycling, opener sequences, and anything where a spell at step 5 is supposed to come after the spells at steps 1 through 4.',
            },
            {
              name: 'Priority',
              tag: null,
              desc: 'Weights the loop toward the front. The steps are expanded into a longer cycle in which step 1 appears most often, step 2 slightly less often, and the last step once. Advancement is still one entry per keypress. Good for rotations where the early steps should get most of the presses.',
            },
            {
              name: 'Reverse Priority',
              tag: null,
              desc: 'The same weighting inverted, so the last step gets most of the presses and step 1 the fewest. In practice this means the tail of your loop fires far more often than the front of it. Avoid it unless that is genuinely what you want.',
            },
            {
              name: 'Random',
              tag: null,
              desc: 'Fires a random step each press. Useful for very specific situations like randomizing a proc-based spell into different positions to avoid predictable timing. Not useful for structured rotations.',
            },
          ].map(sf => (
            <div key={sf.name} style={{ padding: '14px 16px', background: 'var(--bg-primary)', border: '0.5px solid var(--border)', borderRadius: 'var(--radius-md)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                <span style={{ fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--text-primary)' }}>{sf.name}</span>
                {sf.tag && (
                  <span style={{ fontSize: 'var(--text-xs)', fontWeight: 600, color: 'var(--accent)', background: 'var(--accent-subtle)', padding: '2px 6px', borderRadius: 'var(--radius-sm)' }}>
                    {sf.tag}
                  </span>
                )}
              </div>
              <p style={{ fontSize: 'var(--text-base)', color: 'var(--text-secondary)', lineHeight: 1.6 }}>{sf.desc}</p>
            </div>
          ))}
        </div>
        <GuideCallout>
          Priority doesn&apos;t retry or check whether a step can be cast, it only changes how often each step comes up. With 4 steps the cycle is 1, 1-2, 1-2-3, 1-2-3-4, which is ten slots with step 1 in four of them, and it advances on every press just like Sequential.
        </GuideCallout>
        <PriorityWeightDiagram />
        <p style={{ marginTop: 12 }}>A Sequential Loop inside a Priority sequence gets unrolled into plain steps first and weighted like any others. Two steps plus a three-step Loop that repeats twice makes 8 steps, which Priority turns into 36 slots.</p>
        <p style={{ marginTop: 12 }}>A Priority Loop inside a Priority sequence counts as one step (since v2.4.25), and Reverse Priority works the same way. A sequence built on the older behavior plays a much shorter cycle after updating, so check it against a fresh log.</p>
      </GuideSection>

      <GuideSection title="Understanding modifiers">
        <p>Modifiers trip up more new users than anything else, usually because they think SHIFT, CTRL and ALT need their own keybinds. They don&apos;t. A sequence needs one key on the Keybind tab, and the modifiers ride on it.</p>
        <p style={{ marginTop: 12 }}>If your sequence is on 1, you just hold SHIFT while pressing 1 and any step tagged <code style={code}>[mod:shift]</code> fires for that press. Let go and you&apos;re back to the normal rotation.</p>

        <GuideCallout>
          Make sure nothing else of yours is already bound to that combination. The Check Conflicts button on the Keybind tab will tell you.
        </GuideCallout>

        <p style={{ marginTop: 16 }}>You can also give a modifier its own steps on the Variants tab, which you turn on with Show Variants tab in Sequence Editor under General. A variant with no steps does nothing.</p>

        <p style={{ marginTop: 16 }}>If a sequence uses modifiers anywhere, put <code style={code}>[nomod:shift, nomod:ctrl]</code> on the normal rotation steps, or holding SHIFT for an emergency heal will try to fire that step&apos;s spell too. The sequence on <Link href="/guide/building-sequences" style={{ color: 'var(--accent)', textDecoration: 'none', fontWeight: 500 }}>Building sequences</Link> leaves the guard off, so its steps still go out while a modifier is held.</p>

        <GuideImage
          src="/guide/modifier-guard-steps.png"
          alt="A GRIP-EMS step with the [nomod:shift, nomod:ctrl] guard written on its rotation line"
          caption="A rotation step carrying the [nomod:shift, nomod:ctrl] guard, so a modifier press doesn't also fire this step's spell."
        />

        <p style={{ marginTop: 16 }}>If your keybind fires normally but a modifier does not, work through these in order before assuming something is broken in the sequence itself:</p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
          {[
            { label: '1. Check the step itself', desc: 'Open the sequence and confirm the step really has [mod:shift] or [mod:ctrl] written on it.' },
            { label: '2. Check your GRIP-EMS version', desc: 'Update to the newest one. Before v2.3.14, run /gems settings and click Fix on the key-down row in CVar Health.' },
            { label: '3. Check your other WoW keybinds', desc: 'A conflicting bind eats the modifier press before GRIP-EMS sees it, and it happens a lot. Run /gems keys, or type the whole combination (SHIFT-F3, not F3) into the Check a key box on the Keybind tab and it names whatever owns it.' },
            { label: '4. Reset all your WoW keybinds', desc: 'A full keybind reset in WoW has fixed this for others when no conflict ever showed up. You will have to rebind everything afterward.' },
          ].map(r => (
            <div key={r.label} style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: '12px 14px', background: 'var(--bg-primary)', border: '0.5px solid var(--border)', borderRadius: 'var(--radius-md)' }}>
              <span style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: 'var(--text-sm)' }}>{r.label}</span>
              <span style={{ color: 'var(--text-secondary)', lineHeight: 1.6, fontSize: 'var(--text-sm)' }}>{r.desc}</span>
            </div>
          ))}
        </div>

        <p style={{ marginTop: 16 }}>Still stuck? Post in the Discord with your CVar Health status, a screenshot of the step and any addon you run that binds modifier keys or changes CVars.</p>
        <p style={{ marginTop: 16 }}>One thing that looks like a modifier bug and isn&apos;t: Key Press, the step and Key Release are measured together against the 255 character limit. If a step goes over, it runs without Key Press and Key Release, only that step, and GRIP-EMS says which ones in chat when it compiles. A step that&apos;s over 255 on its own won&apos;t save at all.</p>
      </GuideSection>

      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 48, paddingTop: 24, borderTop: '0.5px solid var(--border)' }}>
        <Link href="/guide/settings" style={{ fontSize: 'var(--text-sm)', color: 'var(--accent)', textDecoration: 'none', fontWeight: 500 }}>
          Back: Settings
        </Link>
        <Link href="/guide/features-and-behavior" style={{ fontSize: 'var(--text-sm)', color: 'var(--accent)', textDecoration: 'none', fontWeight: 500 }}>
          Next: Features and behavior
        </Link>
      </div>
    </div>
  )
}

/** Two zones either side of the secure execution boundary: what a step can call
 * directly (blocked) versus what's actually permitted (macro conditionals, plus
 * Variables-resolved buff checks). Referenced from "The secure execution environment". */
function SecureEnvironmentDiagram() {
  const blocked = ['UnitPower("player")', 'GetTime()', 'combo point count', 'holy power amount', 'buff stack count']
  const allowed = ['[combat]', '[mod:shift]', '[known:SpellName]', 'HasBuff / SpellReady', '(both via Variables)']
  return (
    <div style={{ marginTop: 16, marginBottom: 4 }}>
      <svg viewBox="0 0 640 230" style={{ width: '100%', maxWidth: 640, height: 'auto', display: 'block' }} role="img" aria-label="Diagram: inside the secure execution environment, direct API calls like UnitPower and GetTime are blocked. Macro conditionals and Variables-resolved buff checks are allowed.">
        <rect x="8" y="28" width="290" height="186" rx="10" fill="var(--bg-primary)" stroke="var(--border)" strokeWidth="1" />
        <rect x="342" y="28" width="290" height="186" rx="10" fill="var(--bg-primary)" stroke="var(--border)" strokeWidth="1" />
        <line x1="320" y1="10" x2="320" y2="222" stroke="var(--border-strong)" strokeWidth="1" strokeDasharray="4 4" />
        <text x="320" y="18" textAnchor="middle" style={{ fontSize: 9, fill: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>secure execution boundary</text>

        <text x="24" y="54" style={{ fontSize: 13, fontWeight: 700, fill: 'var(--text-primary)' }}>Blocked inside a step</text>
        {blocked.map((t, i) => (
          <text key={t} x="24" y={82 + i * 24} style={{ fontSize: 11, fill: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
            <tspan fill="var(--text-muted)">✕ </tspan>{t}
          </text>
        ))}

        <text x="358" y="54" style={{ fontSize: 13, fontWeight: 700, fill: 'var(--accent)' }}>Allowed inside a step</text>
        {allowed.map((t, i) => (
          <text key={t} x="358" y={82 + i * 24} style={{ fontSize: 11, fill: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
            <tspan fill="var(--accent)">✓ </tspan>{t}
          </text>
        ))}
      </svg>
      <p style={{ marginTop: 8, fontSize: 'var(--text-xs)', color: 'var(--text-muted)', lineHeight: 1.5 }}>
        The left side crashes a step outright. The right side is either a documented macro conditional or a Variables-resolved value baked in at compile time.
      </p>
    </div>
  )
}

/** Priority's pre-expansion for a 4-step sequence: step 1 fills 4 of the 10 total
 * slots, step 2 fills 3, step 3 fills 2, step 4 fills 1 — the exact example the
 * preceding GuideCallout walks through in prose. */
function PriorityWeightDiagram() {
  const rows = [4, 3, 2, 1]
  return (
    <div style={{ marginTop: 16, marginBottom: 4 }}>
      <svg viewBox="0 0 420 190" style={{ width: '100%', maxWidth: 420, height: 'auto', display: 'block' }} role="img" aria-label="Diagram: Priority pre-expansion for a 4-step sequence. Step 1 fills 4 of 10 total slots, step 2 fills 3, step 3 fills 2, step 4 fills 1.">
        {rows.map((count, rowIdx) => (
          <g key={rowIdx}>
            <text x="0" y={28 + rowIdx * 36 + 14} style={{ fontSize: 11, fill: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>{`Step ${rowIdx + 1}`}</text>
            {Array.from({ length: count }).map((_, i) => (
              <rect
                key={i}
                x={70 + i * 26}
                y={28 + rowIdx * 36}
                width="20"
                height="20"
                rx="4"
                fill="var(--accent)"
                opacity={1 - rowIdx * 0.2}
              />
            ))}
          </g>
        ))}
        <text x="70" y="178" style={{ fontSize: 10, fill: 'var(--text-muted)' }}>10 total slots in the expanded cycle</text>
      </svg>
    </div>
  )
}
