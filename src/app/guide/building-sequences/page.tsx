import Link from 'next/link'
import { CopyBox } from '@/components/ui/CopyButton'
import type { Metadata } from 'next'
import GuideHeader from '@/components/guide/GuideHeader'
import GuideSection from '@/components/guide/GuideSection'
import GuideCallout from '@/components/guide/GuideCallout'
import GuideImage from '@/components/guide/GuideImage'
import { guideCodeStyle, GuideCommand } from '@/components/guide/GuideCode'

export const metadata: Metadata = {
  title: 'Building Sequences | GRIP-EMS Guide',
  description: 'A Season 2 Guardian Druid Mythic+ sequence read step by step from its export string, plus how Key Press, castsequence and Hunter\'s Mark patterns behave.',
  alternates: {
    canonical: 'https://lazygrip.net/guide/building-sequences',
  },
  openGraph: {
    title: 'Building Sequences | GRIP-EMS Guide',
    description: 'A Season 2 Guardian Druid Mythic+ sequence read step by step from its export string, plus how Key Press, castsequence and Hunter\'s Mark patterns behave.',
    url: 'https://lazygrip.net/guide/building-sequences',
    siteName: 'LazyGrip.net',
    type: 'website',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'LazyGrip.net — GRIP-EMS sequences for World of Warcraft' }],
  },
}

const inlineCode = guideCodeStyle

const exportString = '!EMS1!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'

export default function BuildingSequencesPage() {
  return (
    <div style={{ maxWidth: 720 }}>
      <GuideHeader
        crumbLabel="Building sequences"
        title="Building sequences"
        description="The quickest way to understand how a GRIP-EMS sequence is put together is to read a real one. This page walks through a Season 2 Guardian Druid Mythic+ sequence exactly as its export string has it, and then covers Key Press, castsequence, the node editor and charged spells."
      />

      <GuideSection title="The sequence: Guardian Druid S2, Elune's Chosen M+ V7.5">
        <MetaTable rows={[
          ['Built by', 'Slowdog'],
          ['Spec', 'Guardian Druid'],
          ['Hero talent', "Elune's Chosen"],
          ['Content', 'Mythic+'],
          ['Step function', 'Sequential'],
          ['Reset', 'When you leave combat'],
          ['Steps', '13, plus three Key Press lines'],
          ['Exported from', 'GRIP-EMS 2.4.24 on patch 12.1.7, December 4, 2026'],
          ['Repair check', 'No issues found, health 100 (December 4, 2026)'],
        ]} />

        <CopyBox
          text={exportString}
          label="Copy import string"
          style={{
            marginTop: 16, padding: '12px 14px',
            background: 'var(--bg-primary)', border: '0.5px solid var(--border)',
            borderRadius: 'var(--radius-md)',
          }}
        >
          <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginBottom: 4 }}>GRIP-EMS import string</p>
          <code style={{ display: 'block', fontFamily: 'var(--font-mono)', fontSize: 'var(--text-xs)', wordBreak: 'break-all', color: 'var(--text-secondary)', maxHeight: 96, overflowY: 'auto' }}>
            {exportString}
          </code>
        </CopyBox>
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
          <code style={{ display: 'block', fontFamily: 'var(--font-mono)', fontSize: 'var(--text-xs)', wordBreak: 'break-all', color: 'var(--text-secondary)' }}>
            CgGADBD3hSPCL9Y9gz68WcKvMAAAAAAAAAAAAgZmxsYmZMziZxMmZZZgZzwoJamZWmZmZmlxMMAAAAAgZsZALbzMYMLDgpAAAAbYmHAYxMYALWAYmBwA
          </code>
        </CopyBox>

        <p style={{ marginTop: 16 }}>
          All of this comes straight from the import string, so you can check any line in your own editor.
        </p>
        <GuideImage
          src="/guide/guardian-v75-talents.jpg"
          alt="Guardian Druid talent window showing the Elune's Chosen build used with V7.5"
          caption="Slowdog's talent window for this build, December 4, 2026."
        />
      </GuideSection>

      <GuideSection title="Step by step breakdown">
        <p>Sequential means one step per press, in order, and back to the top after the last one.</p>
        <GuideImage
          src="/guide/guardian-v75-steps.png"
          alt="The GRIP-EMS Steps tab listing all 13 steps of V7.5 with their character counts"
          caption="The Steps tab in GRIP-EMS 2.4.24, two screenshots joined so all 13 steps show at once. Each number on the right counts that step with Key Press added, and the list shows only the first line of step 1."
        />
        <p style={{ marginTop: 16 }}>Before any step, these three lines go out first, because they live in Key Press.</p>
        <div style={{ marginTop: 16 }}>
          <CodeBlock>{`/cast [mod:shift] Frenzied Regeneration
/cast [mod:ctrl] Barkskin
/cast [noform:1] Bear Form`}</CodeBlock>
        </div>
        <p style={{ marginTop: 12 }}>
          Hold Shift as you press for Frenzied Regeneration or Ctrl for Barkskin, and the last line puts you in Bear Form if you aren&apos;t. The steps have no <code style={inlineCode}>nomod</code> guard, so the step&apos;s own line is still sent underneath. We haven&apos;t confirmed whether Frenzied Regeneration uses the global cooldown, and if it does then holding Shift while it&apos;s on cooldown stops the lines under it for that press.
        </p>

        <div style={{ marginTop: 24 }}>
        {[
          {
            num: 1,
            label: `Pick up a target, Ironfur, Barkskin`,
            code: `/targetenemy [noharm][dead]
/cast Ironfur
/cast [combat] Barkskin`,
            notes: `The first line only does something when you've got no target, or the one you have is dead or isn't something you can attack, and then it grabs an enemy. The second line casts Ironfur. The third tries Barkskin whenever this step comes round in combat, so the sequence spends it without being asked, and if you'd rather hold it for a particular hit this is the line to delete.`,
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
            label: `Lunar Beam`,
            code: `/cast Lunar Beam`,
            notes: `The only place Lunar Beam appears anywhere in the string.`,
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
            notes: `It has a combat guard, so presses before a pull don't spend it. The string stores this as Berserk's spell, and in Slowdog's editor with the talents above the same line reads Incarnation: Guardian of Ursoc.`,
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

      <GuideSection title="How the two castsequence lines behave">
        <p>
          Steps 3 and 12 are the same text, so the game treats them as one castsequence with one shared position. It only moves on when the spell whose turn it is actually casts, from anywhere, including the plain Maul on step 7 or one you press on your action bar.
        </p>
        <p style={{ marginTop: 12 }}>
          Neither line has <code style={inlineCode}>reset=</code>, so leaving combat doesn&apos;t restart them. Dying or finishing the list does.
        </p>
      </GuideSection>

      <GuideSection title="The KeyPress field and what it is for">
        <p>
          Key Press is a box of macro lines that goes in front of every step, and Key Release goes on the end. It&apos;s where this sequence keeps its modifier spells and Bear Form line, so each is written once.
        </p>
        <p style={{ marginTop: 12 }}>
          It doesn&apos;t save you characters. The 255 limit counts Key Press, the step and Key Release together, and a step that goes over runs without the two boxes. The editor tells you how many steps they fit in, and here all 13 fit.
        </p>
        <p style={{ marginTop: 12 }}>
          A new sequence starts with <GuideCommand>/stopmacro [channeling]</GuideCommand> already in Key Press. This one doesn&apos;t have it.
        </p>
        <GuideImage
          src="/guide/guardian-v75-keypress.png"
          alt="The Key Press box holding the three lines of V7.5, with the editor noting they fit in all 13 steps"
          caption="Key Press and the empty Key Release box for V7.5, with the editor's own count underneath."
        />
        <GuideCallout>
          Whatever you put in Key Press is sent with every press, in combat and out of it, so a spell written there gets tried every single time, and a bare global cooldown spell there that&apos;s on cooldown stops your step line from running.
        </GuideCallout>
      </GuideSection>

      <GuideSection title="The reset=target castsequence pattern">
        <p>Some abilities you want once on each new target and not on every pass of the loop, with Hunter&apos;s Mark being the usual example, and one way to write that by hand is a castsequence that resets on target change.</p>

        <CodeBlock>{'/castsequence [nochanneling,exists] reset=target Hunter\'s Mark, null'}</CodeBlock>

        <p style={{ marginTop: 12 }}>
          This casts Hunter&apos;s Mark, moves on to <code style={inlineCode}>null</code> (which isn&apos;t a spell) and waits there until you change target or die. If the cast fails it tries again next pass.
        </p>
        <p style={{ marginTop: 12 }}>
          On v2.4.25 or later you don&apos;t need to write it by hand, just tick Once per target on the Action step. It works on <code style={inlineCode}>/cast</code> lines that name one spell. If you&apos;re sharing with people on an older version, use the line above.
        </p>
        <GuideCallout>
          A plain /cast Hunter&apos;s Mark in Key Press gets sent with every single press, which is the thing this pattern is there to stop.
        </GuideCallout>
      </GuideSection>

      <GuideSection title="Hierarchical actions and the node editor">
        <p>
          The sequence above is a flat list. The editor can also build a tree from its + Add menu: Step, Action (Interleave), Macro, Loop, Pause, If and Embed. A Loop repeats its blocks (up to 50), a Pause waits, an If picks a branch and an Embed plays another sequence.
        </p>
        <p style={{ marginTop: 12 }}>
          An If has a True and a False branch and turns them into macro conditions for you, so read the Compiled output pane before you save.
        </p>
        <p style={{ marginTop: 12 }}>
          v2.5.0 added a few things that help here. Test true and Test false on an If show you either branch in the preview without changing what your key plays, Ctrl+B in a step&apos;s text box opens a line builder with fields for the command, target and conditions, and Second window puts another sequence or version beside the one you&apos;re editing.
        </p>
      </GuideSection>

      <GuideSection title="Charged and empower spells">
        <p>
          Empowered spells like Fire Breath charge and release, and your next press can land in the middle. Set Hold While Channeling on the version: Hold cursor keeps the sequence on its step, and Hold + release at max also ends the spell at full rank. More on the <Link href="/guide/settings" style={{ color: 'var(--accent)', textDecoration: 'none', fontWeight: 500 }}>Settings page</Link>.
        </p>
        <p style={{ marginTop: 12 }}>
          A <code style={inlineCode}>[channeling]</code> guard in the step text doesn&apos;t do the same job, so use the setting.
        </p>
        <GuideCallout>
          Known issue: on some clients Release at max ends the spell at the first rank. If your empowered casts end early, set that version back to Hold cursor.
        </GuideCallout>
      </GuideSection>

      <GuideSection title="Or record it instead of typing it">
        <p>
          <GuideCommand>/gems record</GuideCommand> starts the macro recorder, you cast by hand in the order you want, and running it again stops it and offers to make a sequence from what it caught. There&apos;s a setting under Recorder that folds back to back casts of one spell into a single step. Treat what comes out as a first draft.
        </p>
      </GuideSection>

      <GuideSection title="Before you trust it">
        <p>
          There&apos;s no combat log for V7.5 here, so we don&apos;t quote damage numbers. Log it yourself and read it against <Link href="/guide/validating" style={{ color: 'var(--accent)', textDecoration: 'none', fontWeight: 500 }}>Validating a sequence</Link>.
        </p>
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
