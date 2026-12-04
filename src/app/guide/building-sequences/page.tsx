import Link from 'next/link'
import { CopyBox } from '@/components/ui/CopyButton'
import type { Metadata } from 'next'
import GuideHeader from '@/components/guide/GuideHeader'
import GuideSection from '@/components/guide/GuideSection'
import GuideCallout from '@/components/guide/GuideCallout'
import { guideCodeStyle, GuideCommand } from '@/components/guide/GuideCode'

export const metadata: Metadata = {
  title: 'Building Sequences | GRIP-EMS Guide',
  description: 'A Season 2 Guardian Druid Mythic+ sequence read step by step from its published string, plus how Key Press, castsequence and Hunter\'s Mark patterns behave.',
  alternates: {
    canonical: 'https://lazygrip.net/guide/building-sequences',
  },
  openGraph: {
    title: 'Building Sequences | GRIP-EMS Guide',
    description: 'A Season 2 Guardian Druid Mythic+ sequence read step by step from its published string, plus how Key Press, castsequence and Hunter\'s Mark patterns behave.',
    url: 'https://lazygrip.net/guide/building-sequences',
    siteName: 'LazyGrip.net',
    type: 'website',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'LazyGrip.net — GRIP-EMS sequences for World of Warcraft' }],
  },
}

const inlineCode = guideCodeStyle

export default function BuildingSequencesPage() {
  return (
    <div style={{ maxWidth: 720 }}>
      <GuideHeader
        crumbLabel="Building sequences"
        title="Building sequences"
        description="The quickest way to understand how a GRIP-EMS sequence is put together is to read a real one. This page walks through a Season 2 Guardian Druid Mythic+ sequence exactly as its published string has it, and then covers Key Press, castsequence, the node editor and charged spells."
      />

      <GuideSection title="The sequence: Guardian Druid S2, Elune's Chosen M+ V6">
        <MetaTable rows={[
          ['Posted by', 'Slowdog'],
          ['Spec', 'Guardian Druid'],
          ['Hero talent', "Elune's Chosen"],
          ['Content', 'Mythic+'],
          ['Step function', 'Sequential'],
          ['Reset', 'When you leave combat'],
          ['Steps', '13, plus three Key Press lines'],
          ['Exported from', 'GRIP-EMS 2.4.20 on patch 12.1.0, September 30, 2026'],
        ]} />

        <CopyBox
          text="CgGADBD3hSPCL9Y9gz68WcKvMAAAAAAAAAAAAgZmxsYmZMziZxMmZZZgZzwoJamZWmZmZmlxMMAAAAAgZsZALbzMYMLDgpAAAAbYmHAYxMYALWAYmBwA"
          label="Copy talent string"
          style={{
            marginTop: 16, padding: '12px 14px',
            background: 'var(--bg-primary)', border: '0.5px solid var(--border)',
            borderRadius: 'var(--radius-md)',
          }}
        >
          <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginBottom: 4 }}>Talent string saved with the sequence</p>
          <code style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--text-xs)', wordBreak: 'break-all', color: 'var(--text-secondary)' }}>
            CgGADBD3hSPCL9Y9gz68WcKvMAAAAAAAAAAAAgZmxsYmZMziZxMmZZZgZzwoJamZWmZmZmlxMMAAAAAgZsZALbzMYMLDgpAAAAbYmHAYxMYALWAYmBwA
          </code>
        </CopyBox>

        <p style={{ marginTop: 16 }}>Get the import string from the <Link href="/sequences/slowdogs-elunes-chosen-m-plus-v2-121-guardian-tank-macro-msxiz161" style={{ color: 'var(--accent)', textDecoration: 'none', fontWeight: 500 }}>sequence&apos;s own page</Link>. Everything below was read out of that string on December 4, 2026, and where the description on that page and the string don&apos;t match, this walkthrough follows the string (the step count there reads 14 because it counts the two lines of step 1 separately).</p>
      </GuideSection>

      <GuideSection title="Step by step breakdown">
        <p>Sequential means one step per press, in order, and back to the top after the last one. Before any step, these three lines go out first, because they live in Key Press.</p>
        <div style={{ marginTop: 16 }}>
          <CodeBlock>{`/cast [mod:shift] Frenzied Regeneration
/cast [mod:ctrl] Barkskin
/cast [noform:1] Bear Form`}</CodeBlock>
        </div>
        <p style={{ marginTop: 12 }}>Holding Shift as you press tries Frenzied Regeneration, holding Ctrl tries Barkskin, and the last line puts you in Bear Form whenever you aren&apos;t in it. None of the 13 steps has a <code style={inlineCode}>nomod</code> guard, so with a modifier held the step&apos;s own line sits underneath the modifier spell, and if that spell is on cooldown WoW stops there and the lines under it don&apos;t run on that press, though the sequence still moves on a step (<Link href="/guide/how-it-works" style={{ color: 'var(--accent)', textDecoration: 'none', fontWeight: 500 }}>How it works</Link> explains that rule). You don&apos;t have to bind Shift or Ctrl versions of your key to get this (as long as nothing else of yours sits on that combination).</p>

        <div style={{ marginTop: 24 }}>
        {[
          {
            num: 1,
            label: `Pick up a target, then Ironfur`,
            code: `/targetenemy [noharm][dead]
/cast Ironfur`,
            notes: `The first line only does something when you've got no target, or the one you have is dead or isn't something you can attack, and then it grabs an enemy. The second line casts Ironfur.`,
          },
          {
            num: 2,
            label: `Thrash`,
            code: `/cast Thrash`,
            notes: `A bare Thrash with no conditions on it.`,
          },
          {
            num: 3,
            label: `Maul, then Mangle`,
            code: `/castsequence [nochanneling] Maul, Mangle`,
            notes: `A castsequence that sends Maul until a Maul goes off and then sends Mangle until a Mangle goes off, and round again. Step 12 is the same line, which matters (see below).`,
          },
          {
            num: 4,
            label: `Lunar Beam, Thrash, Maul`,
            code: `/castsequence [nochanneling] Lunar Beam, Thrash, Maul`,
            notes: `A three spell castsequence, and the only place Lunar Beam appears anywhere in the string.`,
          },
          {
            num: 5,
            label: `Ironfur`,
            code: `/cast Ironfur`,
            notes: `The second of the three Ironfur steps.`,
          },
          {
            num: 6,
            label: `Thrash`,
            code: `/cast Thrash`,
            notes: `The same line as step 2.`,
          },
          {
            num: 7,
            label: `Maul`,
            code: `/cast [nochanneling] Maul`,
            notes: `Maul on its own, skipped if you're channeling something.`,
          },
          {
            num: 8,
            label: `Mangle`,
            code: `/cast Mangle`,
            notes: `Mangle with no conditions on it.`,
          },
          {
            num: 9,
            label: `Berserk, in combat only`,
            code: `/cast [combat] Berserk`,
            notes: `The one step line in the string with a combat guard, so presses before a pull don't spend it.`,
          },
          {
            num: 10,
            label: `Ironfur`,
            code: `/cast Ironfur`,
            notes: `The third Ironfur step.`,
          },
          {
            num: 11,
            label: `Thrash`,
            code: `/cast Thrash`,
            notes: `The same line as steps 2 and 6.`,
          },
          {
            num: 12,
            label: `Maul, then Mangle`,
            code: `/castsequence [nochanneling] Maul, Mangle`,
            notes: `Identical to step 3, character for character, so the game treats the two as one castsequence.`,
          },
          {
            num: 13,
            label: `Moonfire`,
            code: `/cast Moonfire`,
            notes: `The only Moonfire in the loop, and after it the next press goes back to step 1.`,
          },
        ].map(step => (
          <StepBlock key={step.num} number={String(step.num)} label={step.label} code={step.code} notes={step.notes} />
        ))}
        </div>
      </GuideSection>

      <GuideSection title="How the three castsequence lines behave">
        <p>These come from Blizzard&apos;s own interface code for patch 12.1.7 (<a href="https://github.com/Gethe/wow-ui-source/blob/7e9910727304619bf239e9ef67f8099200880a78/Interface/AddOns/Blizzard_ChatFrameBase/Shared/CastSequenceManager.lua" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)', textDecoration: 'none', fontWeight: 500 }}>CastSequenceManager.lua, build 71263</a>), read on December 4, 2026. We haven&apos;t logged them separately in game.</p>
        <p style={{ marginTop: 12 }}>The game remembers where a castsequence is up to by the text of the sequence itself, so steps 3 and 12 share one position between them. It moves on only when the spell whose turn it is casts successfully, which means a cast that fails or gets interrupted leaves it where it was and it doesn&apos;t skip ahead to the next spell. It also doesn&apos;t care where that successful cast came from, so the plain Maul on step 7, or a Maul you press on your action bar, moves the Maul and Mangle line along when it&apos;s waiting on Maul, step 8 does the same when it&apos;s waiting on Mangle, and the Thrash steps do it to step 4 when step 4 is waiting on Thrash.</p>
        <p style={{ marginTop: 12 }}>None of the three lines says <code style={inlineCode}>reset=</code>, so leaving combat doesn&apos;t put them back to the start even though it puts the sequence back to step 1. Dying does, and so does finishing the list. The part to watch is step 4, because while it&apos;s Lunar Beam&apos;s turn and Lunar Beam can&apos;t be cast (on cooldown, say) that step sends nothing that can land apart from your Key Press lines.</p>
      </GuideSection>

      <GuideSection title="The KeyPress field and what it is for">
        <p>Key Press is a box of macro lines that GRIP-EMS puts in front of every step, and Key Release is the same thing on the end. It isn&apos;t a step in the rotation, and it&apos;s where this sequence keeps its two modifier spells and its Bear Form line, so each of them is written once and edited once.</p>
        <p style={{ marginTop: 12 }}>It doesn&apos;t save you characters, and an earlier version of this page was wrong to say your steps stay clear of it. The 255 character limit applies to Key Press, the step and Key Release added together, one step at a time, and a step that goes over runs without Key Press and Key Release while the others keep them. GRIP-EMS says so in chat and the editor shows how many steps they fit in. In this sequence the longest combination is step 4 at 146 characters, so all 13 fit. We read that in the v2.4.24 files.</p>
        <p style={{ marginTop: 12 }}>A sequence you make with New in v2.4.21 or later starts with <GuideCommand>/stopmacro [channeling]</GuideCommand> already in Key Press. This one doesn&apos;t have that line.</p>
        <GuideCallout>
          Whatever you put in Key Press is sent with every press, in combat and out of it, so a spell written there gets tried every single time, and a bare spell there that&apos;s on cooldown stops your step line from running.
        </GuideCallout>
      </GuideSection>

      <GuideSection title="The reset=target castsequence pattern">
        <p>Some abilities you want once on each new target and not on every pass of the loop, with Hunter&apos;s Mark being the usual example, and one way to write that by hand is a castsequence that resets on target change.</p>

        <CodeBlock>{'/castsequence [nochanneling,exists] reset=target Hunter\'s Mark, null'}</CodeBlock>

        <p style={{ marginTop: 12 }}>With a target and no channel running, the line casts Hunter&apos;s Mark. Once that cast succeeds the sequence moves to <code style={inlineCode}>null</code>, which isn&apos;t a spell, so nothing gets cast and nothing can move it along, and it sits there until you change target (or die) and it starts over at Hunter&apos;s Mark. If the Hunter&apos;s Mark cast fails it stays on Hunter&apos;s Mark and the next pass tries again. That&apos;s from the same <a href="https://github.com/Gethe/wow-ui-source/blob/7e9910727304619bf239e9ef67f8099200880a78/Interface/AddOns/Blizzard_ChatFrameBase/Shared/CastSequenceManager.lua" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)', textDecoration: 'none', fontWeight: 500 }}>Blizzard file</a> as above.</p>
        <p style={{ marginTop: 12 }}>From v2.4.25 (December 4, 2026) you don&apos;t have to write that line by hand, because an Action step has a Once per target box, and with it ticked each <code style={inlineCode}>/cast</code> line in the step that names one spell, with or without one set of conditions, casts once and then waits until your target changes. Lines that use <code style={inlineCode}>/use</code>, name more than one spell, already read <code style={inlineCode}>/castsequence</code> or start the spell with <code style={inlineCode}>!</code> play the way you wrote them, the step text in the editor stays as you typed it, and two identical lines share one wait (even when the other one belongs to a different addon). That&apos;s from Sataana&apos;s <Link href="/guide/ems-changelog/2.4.25" style={{ color: 'var(--accent)', textDecoration: 'none', fontWeight: 500 }}>release notes</Link> and we haven&apos;t tried it in game, and we don&apos;t know what an older version does with a ticked box, so if you&apos;re sharing a string with people who haven&apos;t updated then the hand-written line above is the one that doesn&apos;t depend on it.</p>
        <GuideCallout>
          A plain /cast Hunter&apos;s Mark in Key Press gets sent with every single press, which is the thing this pattern is there to stop.
        </GuideCallout>
      </GuideSection>

      <GuideSection title="Hierarchical actions and the node editor">
        <p>The sequence above is a flat list of steps with its conditions typed straight into the macro text. GRIP-EMS also has a tree you can build in a node editor, and its + Add menu offers Step, Action (Interleave), which adds a step that fires every N steps, Macro, which takes its text from a macro you pick, Loop, which plays its children as many times as its Repeat box says (up to 50), Pause, which adds presses that cast nothing, If, which has a True branch and a False branch played on the condition in its Cond box, and Embed, which plays the steps of another sequence.</p>
        <p style={{ marginTop: 12 }}>An If node compiles its branches into macro conditional text for you, and when the True branch is empty it writes the negated condition, so a Cond of <code style={inlineCode}>indoors</code> with only a False branch comes out as <code style={inlineCode}>[noindoors]</code>. A badge by the Cond box says which way it compiled (Single line, Two-line split, Per-step or Fall-through) and the Compiled output pane shows you the text, which is worth reading before you save.</p>
      </GuideSection>

      <GuideSection title="Charged and empower spells">
        <p>Empowered spells (Evoker&apos;s Fire Breath is one) charge up and fire on release, and a sequence can be mid channel when your next press arrives. Hold While Channeling, which is set per sequence version and covered on the <Link href="/guide/settings" style={{ color: 'var(--accent)', textDecoration: 'none', fontWeight: 500 }}>Settings page</Link>, is what GRIP-EMS gives you for that. With Hold cursor a press during a channel casts nothing and the sequence stays on its step, and Hold + release at max also ends an empowered spell on the next press after it reaches maximum rank. The hold works on any channel, and since v2.4.14 the setting shows for every character.</p>
        <p style={{ marginTop: 12 }}>A <code style={inlineCode}>[channeling]</code> guard in the step text doesn&apos;t do the same job. The addon&apos;s own repair check says an empowered spell that&apos;s never released keeps casting for about a second after the conditional has already gone false, that editing the conditional can&apos;t fix it, and that the setting reads the live channel instead.</p>
        <GuideCallout>
          Known issue from the v2.4.24 and v2.4.25 guides: on at least one tester&apos;s client, Release at max ends the empower at the first rank instead of at maximum, on every press, with nothing on screen to say so. If your empowered casts are ending early, set that version back to Hold cursor.
        </GuideCallout>
      </GuideSection>

      <GuideSection title="What this page doesn't claim">
        <p>There&apos;s no combat log linked to this version of the sequence, so we aren&apos;t printing damage shares or uptime figures for it here. Since it runs one step per press, how far apart the three Ironfur steps land in seconds depends on how fast you press, and a pull you start mid loop (because you pressed the key before combat) starts on whatever step you were up to, as the reset back to step 1 happens when you leave combat. Log it yourself and read it against <Link href="/guide/validating" style={{ color: 'var(--accent)', textDecoration: 'none', fontWeight: 500 }}>Validating a sequence</Link>.</p>
      </GuideSection>

      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 48, paddingTop: 24, borderTop: '0.5px solid var(--border)' }}>
        <Link href="/guide/features-and-behavior" style={{ fontSize: 'var(--text-sm)', color: 'var(--accent)', textDecoration: 'none', fontWeight: 500 }}>
          ← Back: Features and behavior
        </Link>
        <Link href="/guide/from-gse" style={{ fontSize: 'var(--text-sm)', color: 'var(--accent)', textDecoration: 'none', fontWeight: 500 }}>
          Next: Coming from GSE →
        </Link>
      </div>
    </div>
  )
}

function MetaTable({ rows }: { rows: [string, string][] }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '8px 24px', fontSize: 'var(--text-sm)', marginBottom: 4 }}>
      {rows.map(([label, value]) => (
        <>
          <span key={label + 'l'} style={{ color: 'var(--text-muted)', fontWeight: 500 }}>{label}</span>
          <span key={label + 'v'} style={{ color: 'var(--text-secondary)' }}>{value}</span>
        </>
      ))}
    </div>
  )
}

function StepBlock({ number, label, code, notes }: { number: string; label: string; code: string; notes: string }) {
  return (
    <div style={{ marginBottom: 24 }}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', marginBottom: 10 }}>
        <div style={{
          width: 24, height: 24, borderRadius: '50%',
          background: 'var(--accent)', color: 'white',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 'var(--text-xs)', fontWeight: 700, flexShrink: 0, marginTop: 1,
        }}>
          {number}
        </div>
        <p style={{ fontSize: 'var(--text-base)', fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>{label}</p>
      </div>
      <div style={{
        fontFamily: 'var(--font-mono)', fontSize: 'var(--text-xs)',
        background: 'var(--bg-tertiary)', border: '0.5px solid var(--border)',
        borderRadius: 'var(--radius-md)', padding: '12px 14px',
        color: 'var(--text-secondary)', whiteSpace: 'pre', overflowX: 'auto',
        marginBottom: 10, marginLeft: 36,
      }}>
        {code}
      </div>
      <div style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', lineHeight: 1.7, marginLeft: 36 }}>
        {notes.split('\n\n').map((para, i) => (
          <p key={i} style={{ marginBottom: i < notes.split('\n\n').length - 1 ? 10 : 0 }}>{para}</p>
        ))}
      </div>
    </div>
  )
}

function CodeBlock({ children }: { children: string }) {
  return (
    <CopyBox
      text={children}
      label="Copy macro text"
      style={{
        fontFamily: 'var(--font-mono)', fontSize: 'var(--text-xs)',
        background: 'var(--bg-tertiary)', border: '0.5px solid var(--border)',
        borderRadius: 'var(--radius-md)', padding: '12px 14px',
        color: 'var(--accent)', marginTop: 12,
      }}
      innerStyle={{ overflowX: 'auto', whiteSpace: 'pre-wrap' }}
    >
      {children}
    </CopyBox>
  )
}
