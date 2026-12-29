import type { Metadata } from 'next'
import Link from 'next/link'
import GuideHeader from '@/components/guide/GuideHeader'
import GuideSection from '@/components/guide/GuideSection'
import GuideCallout from '@/components/guide/GuideCallout'
import { AlertTriangle } from 'lucide-react'

export const metadata: Metadata = {
  title: 'What Blizzard Has Said About Addons Like GRIP-EMS | GRIP-EMS Guide',
  description: 'What Blizzard has actually put in writing about addons, macros and one keypress doing one thing, what it has never ruled on, and what Midnight changed. Sourced and dated, with no claim that GRIP-EMS is approved.',
  alternates: {
    canonical: 'https://lazygrip.net/guide/blizzard-and-addons',
  },
  openGraph: {
    title: 'What Blizzard Has Said About Addons Like GRIP-EMS | GRIP-EMS Guide',
    description: 'What Blizzard has actually put in writing about addons, macros and one keypress doing one thing, what it has never ruled on, and what Midnight changed. Sourced and dated, with no claim that GRIP-EMS is approved.',
    url: 'https://lazygrip.net/guide/blizzard-and-addons',
    siteName: 'LazyGrip.net',
    type: 'website',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'LazyGrip.net - GRIP-EMS sequences for World of Warcraft' }],
  },
}

const link = { color: 'var(--accent)', textDecoration: 'none', fontWeight: 500 } as const

function Ext({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" style={link}>
      {children}
    </a>
  )
}

export default function BlizzardAndAddonsPage() {
  return (
    <div style={{ maxWidth: 720 }}>
      <GuideHeader
        crumbLabel="Blizzard and addons"
        title="What Blizzard has said about addons like GRIP-EMS"
        description={
          <>
            Is GRIP-EMS allowed? Blizzard has never ruled on it, or on any sequencing addon by name. This page is what they have put in writing that bears on the question, and where they&apos;ve been silent.
          </>
        }
      />

      {/* Same amber-pill treatment as the WoW: Forever page. Blizzard changes this ground
          with almost no notice (Midnight did), so every claim here needs a visible
          check date rather than prose that quietly goes stale. */}
      <div
        style={{
          display: 'inline-flex', alignItems: 'center', gap: 6,
          fontSize: 'var(--text-xs)', fontWeight: 500,
          padding: '3px 9px', borderRadius: 'var(--radius-sm)',
          background: 'rgba(224,160,32,0.16)', color: '#a06c00',
          border: '0.5px solid rgba(224,160,32,0.4)',
          marginBottom: 28,
        }}
      >
        <AlertTriangle size={11} />
        The GRIP-EMS version and the game builds were last checked December 28, 2026, but most of what&apos;s here about what Blizzard restricts is older than that (some of it goes back to October 27, 2026), so go by the date on each item. Blizzard can change any of this without notice.
      </div>

      <GuideSection title="The short version">
        <p style={{ marginBottom: 12 }}>
          We haven&apos;t found any ruling from Blizzard on GRIP-EMS, or on any sequencing addon by name. The closest is a <Ext href="https://us.forums.blizzard.com/en/wow/t/is-this-a-tou-violation/388812">December 2019 support reply about GSE</Ext>, which said one action per keypress is the rule and didn&apos;t name any addon as allowed or banned. The rep who wrote it also said they wouldn&apos;t ever touch anything that did more than the game&apos;s own systems allow, so don&apos;t read it as a green light. Players have asked since, including in a long <Ext href="https://us.forums.blizzard.com/en/wow/t/wow-forever-single-button-assistant/2350734">Forever thread that names GRIP-EMS</Ext>, and we found no Blizzard answer.
        </p>
        <GuideCallout>
          Nothing on this page says GRIP-EMS is safe, approved or permitted, because nobody with the authority to say that has said it. It&apos;s a map of what&apos;s written down, and how much risk you&apos;re comfortable with is your call.
        </GuideCallout>
      </GuideSection>

      <GuideSection title="The rule everyone cites: one keypress, one action">
        <p style={{ marginBottom: 12 }}>
          In 2008 <Ext href="https://www.bluetracker.gg/wow/topic/us-en/6762551711-seeking-blue-clarification-key-repeating/">Blizzard posters wrote</Ext> that one hardware function equals one action, that you can&apos;t use hardware or software to auto-spam a rotation or chain one behind a single key with delays, and that a keyboard repeating an ability while you hold a key isn&apos;t permitted either. It&apos;s old and it was about macro keyboards, not addons, but it&apos;s the plainest thing Blizzard has written and it&apos;s what the community goes by.
        </p>
        <p>
          GRIP-EMS advances one step each time you press the key. A step can hold several lines, like any macro, and the game still decides what goes out. Our searches of the addon&apos;s code, the last one against v2.5.1, found nothing that clicks a sequence on a timer. There&apos;s an experimental hold-to-repeat mode in the code, and it was still switched off and hidden in that version. Sataana&apos;s position is that GRIP-EMS isn&apos;t a bot because you do the pressing, which is his position and not Blizzard&apos;s. A macro keyboard, mouse software or key repeat tool that presses for you falls under the 2008 language no matter which addon you run.
        </p>
      </GuideSection>

      <GuideSection title="What the license agreement says">
        <p>
          The <Ext href="https://www.blizzard.com/en-us/legal/fba4d00f-c7e4-4883-b8b9-1b4500a402ea/blizzard-end-user-license-agreement">End User License Agreement</Ext> (revised March 21, 2024) bans cheats, hacks and bots, and calls a bot unauthorized software that allows automated control of the game. It doesn&apos;t name macros or addons, and it doesn&apos;t say where customizing ends and automation begins. Our reading is that a sequencer where you make every press is on the human side of that line, and Blizzard hasn&apos;t confirmed it.
        </p>
      </GuideSection>

      <GuideSection title="Third-party software is a separate question">
        <p style={{ marginBottom: 12 }}>
          Blizzard&apos;s <Ext href="https://us.forums.blizzard.com/en/wow/t/2142972/1">August 2025 statement on third-party software</Ext> is about programs that modify the game client or get around its security, with penalties up to permanent account closure. It doesn&apos;t mention addons or macros. GRIP-EMS is an ordinary addon in your AddOns folder and doesn&apos;t modify the client.
        </p>
        <p>
          The <Ext href="https://news.blizzard.com/en-us/article/23558957/policy-update-for-input-broadcasting-software">input broadcasting policy</Ext> bans copying one keypress to several game windows at once. It applies to anyone running more than one account, and it isn&apos;t something GRIP-EMS does.
        </p>
      </GuideSection>

      <GuideSection title="What the addon policy actually says">
        <p>
          The <Ext href="https://us.forums.blizzard.com/en/wow/t/ui-add-on-development-policy/24534">UI Add-On Development Policy</Ext> says addons must be free, have visible code, not hurt realms or other players, not advertise or ask for donations in game, keep a Teen rating and follow the Terms of Use and EULA. None of it mentions automation or keypresses. It also says Blizzard can disable any addon function whenever it likes, which is the part that matters over time.
        </p>
      </GuideSection>

      <GuideSection title="What Midnight changed">
        <p style={{ marginBottom: 12 }}>
          With Midnight, Blizzard <Ext href="https://news.blizzard.com/en-us/article/24246290/combat-philosophy-and-addon-disarmament-in-midnight">cut back what addons can know in combat</Ext>. A lot of combat information can be shown on screen but not read by an addon. For sequences that means a step can use the macro conditionals the game checks itself, and <Link href="/guide/how-it-works" style={link}>Variables</Link> can only answer true or false, never numbers like stacks or time remaining.
        </p>
        <p>
          The article says nothing about macros or sequencers. Blizzard also added its own One-Button Rotation on retail, which tells you nothing about whether a third-party addon may do the same. We found no new macro or combat restriction for sequences in the notes for 12.1.5 or 12.1.7, and GRIP-EMS v2.4.24 loaded and ran on live 12.1.7 when we tried it on December 4. The <Ext href="https://warcraft.wiki.gg/wiki/Patch_12.2.0/API_changes">12.2.0 test notes</Ext> tighten a few things around spell alerts and cooldown frames, with no new macro restriction as of December 28.
        </p>
      </GuideSection>

      <GuideSection title="WoW: Forever">
        <p>
          Forever uses the same restrictions as Midnight, and we found no statement from Blizzard there about sequencers. The details are on the <Link href="/guide/wow-forever" style={link}>WoW: Forever page</Link>.
        </p>
      </GuideSection>

      <GuideSection title="What nobody can tell you">
        <p style={{ marginBottom: 12 }}>
          Nobody can tell you whether Blizzard would ever act against a player for using a sequencer this way, because it isn&apos;t written down anywhere we could find, and the people on forums who sound sure either way are giving opinions.
        </p>
        <p>
          If you&apos;re going to run a sequencer at all, the most careful way comes to four habits: press the key yourself for every step, use nothing that repeats presses for you, never mirror input to a second client, and only install addons from CurseForge, Wago or WoWInterface. It&apos;s slower and more tiring than letting a tool press for you, and it still isn&apos;t a guarantee. This site isn&apos;t affiliated with Blizzard and can&apos;t speak for it.
        </p>
      </GuideSection>

      <GuideSection title="Sources">
        <ul style={{ paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <li><Ext href="https://www.bluetracker.gg/wow/topic/us-en/6762551711-seeking-blue-clarification-key-repeating/">Seeking Blue clarification: key repeating</Ext> (Blizzard posts, May 2008)</li>
          <li><Ext href="https://us.forums.blizzard.com/en/wow/t/is-this-a-tou-violation/388812">Is this a TOU Violation?</Ext> (Customer Support reply, December 2019)</li>
          <li><Ext href="https://www.blizzard.com/en-us/legal/fba4d00f-c7e4-4883-b8b9-1b4500a402ea/blizzard-end-user-license-agreement">Blizzard End User License Agreement</Ext> (revised March 21, 2024)</li>
          <li><Ext href="https://us.forums.blizzard.com/en/wow/t/2142972/1">Prohibitions on Third-party Software</Ext> (Blizzard, August 5, 2025)</li>
          <li><Ext href="https://news.blizzard.com/en-us/article/23558957/policy-update-for-input-broadcasting-software">Policy Update for Input Broadcasting Software</Ext> (Blizzard)</li>
          <li><Ext href="https://us.forums.blizzard.com/en/wow/t/ui-add-on-development-policy/24534">UI Add-On Development Policy</Ext> (Blizzard)</li>
          <li><Ext href="https://news.blizzard.com/en-us/article/24246290/combat-philosophy-and-addon-disarmament-in-midnight">Combat Philosophy and Addon Disarmament in Midnight</Ext> (Blizzard)</li>
          <li><Ext href="https://warcraft.wiki.gg/wiki/Patch_12.1.5/API_changes">Patch 12.1.5 API changes</Ext> and <Ext href="https://warcraft.wiki.gg/wiki/Patch_12.1.7/API_changes">12.1.7 API changes</Ext> (Warcraft Wiki)</li>
          <li><Ext href="https://us.forums.blizzard.com/en/wow/t/wow-forever-single-button-assistant/2350734">WoW-Forever, Single-Button Assistant?</Ext> (player thread, September to November 2026)</li>
        </ul>
      </GuideSection>
    </div>
  )
}
