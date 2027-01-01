import type { Metadata } from 'next'
import Link from 'next/link'
import GuideHeader from '@/components/guide/GuideHeader'
import GuideSection from '@/components/guide/GuideSection'
import GuideCallout from '@/components/guide/GuideCallout'
import { guideCodeStyle, GuideCommand } from '@/components/guide/GuideCode'
import { AlertTriangle } from 'lucide-react'

export const metadata: Metadata = {
  title: 'WoW: Forever Compatibility | GRIP-EMS Guide',
  description: 'Whether GRIP-EMS runs on WoW: Forever, what was confirmed in the beta and on the live client at launch, and where the Blizzard-side save bug stands.',
  alternates: {
    canonical: 'https://lazygrip.net/guide/wow-forever',
  },
  openGraph: {
    title: 'WoW: Forever Compatibility | GRIP-EMS Guide',
    description: 'Whether GRIP-EMS runs on WoW: Forever, what was confirmed in the beta and on the live client at launch, and where the Blizzard-side save bug stands.',
    url: 'https://lazygrip.net/guide/wow-forever',
    siteName: 'LazyGrip.net',
    type: 'website',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'LazyGrip.net - GRIP-EMS sequences for World of Warcraft' }],
  },
}

const link = { color: 'var(--accent)', textDecoration: 'none', fontWeight: 500 } as const

export default function WowForeverPage() {
  return (
    <div style={{ maxWidth: 720 }}>
      <GuideHeader
        crumbLabel="WoW: Forever"
        title="Does GRIP-EMS work on WoW: Forever?"
        description={
          <>
            WoW: Forever is Blizzard&apos;s expanded take on vanilla WoW, live since November 4, 2026. GRIP-EMS loads and saves there, and this page covers what that does and doesn&apos;t mean for your sequences.
          </>
        }
      />

      {/* Same amber-pill language as the sequence-card "Needs revalidation" indicator --
          this page is about a beta that moves day to day, so every claim on it needs a
          visible expiry date, not just "beta week one" in prose that never gets touched
          again. */}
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
        GRIP-EMS v2.8.1 and the game builds were last checked January 1, 2027, but the only readings of the addon inside the game are Sataana&apos;s (November 4 at launch, a level 39 Mage on the last build before v2.7.0 that loaded with no Lua errors and added its three ready Mage sequences, and the same Mage on the last build before v2.8.1, where EMS knew every spell in those three) and we couldn&apos;t find them backed up anywhere public. Nobody has told us they&apos;ve played a sequence through a fight, none of it comes from v2.8.1 itself, and a lot of what&apos;s further down is older than the date in this box.
      </div>

      <GuideSection title="What is confirmed">
        <p style={{ marginBottom: 12 }}>
          Yes, it runs. On launch night, November 4, Sataana put a development build (the one after v2.4.22) on a fresh level 1 Mage on the live client, and it loaded with no Lua errors, imported a Fire Mage string as three sequences and still had all three after a UI reload. He hadn&apos;t run one of them in a fight, and nobody has told us they&apos;ve confirmed a sequence plays correctly on Forever, so loading and saving are confirmed and playing isn&apos;t.
        </p>
        <p style={{ marginBottom: 12 }}>
          Install the newest release (v2.8.1 as of January 1) the same way you would on retail. It comes with ready sequences for 25 Forever specs, tried in a simulator only, and you choose which ones to add (v2.8.0 fixed the Balance Druid and Protection Warrior ones so they put you in your form or stance, so if you took either from v2.7.0, click Add again). Forever has had its own spell list since v2.4.26 (v2.8.1 added 15 names it was missing, like Evocation and Sniper Shot), and where you know more than one rank of a spell EMS takes the highest one, the way the game does. From v2.5.0 on the spell lists show the rank of each row, and Repair points out a rank you haven&apos;t learned yet. Once you have a second talent group, Keybinds for each talent group in the General settings gives each group its own keys. If you&apos;re still on v2.4.20 or v2.4.20-hotfix, update, because v2.4.20 stopped with a Lua error at every Forever login (v2.4.21 fixed it).
        </p>
        <p>
          The addon declares interface <code style={guideCodeStyle}>16001</code>, which is what the live 1.60.1 client uses (the newest build we&apos;ve seen is 71619 from December 22). A 1.60.2 test realm is up with <code style={guideCodeStyle}>16002</code>, which GRIP-EMS doesn&apos;t declare yet, so if that goes live before an update the game may mark the addon out of date, and ticking Load out of date AddOns should get you through (that&apos;s our reading, not something we&apos;ve tested).
        </p>
      </GuideSection>

      <GuideSection title="How Forever is different">
        <p style={{ marginBottom: 12 }}>
          Forever runs on the retail codebase (per Sataana) while carrying a Classic-style interface number, so don&apos;t assume anything that&apos;s true on retail or Classic Era is true here. It also has no realms, it uses Rulesets instead, and <a href="https://warcraft.wiki.gg/wiki/Patch_1.60.1/API_changes" target="_blank" rel="noopener noreferrer" style={link}>Blizzard&apos;s add-on notes from November 19</a> say addons now get an empty realm name there. GRIP-EMS uses the realm name to keep each character&apos;s records apart, so if a character shows up twice or your per-character data looks wrong, tell Sataana in the GRIP-EMS Discord.
        </p>
        <p>
          Blizzard has been changing Forever&apos;s classes every few days since launch. Sequences here are written with spell names, so a renamed or reworked ability can leave a step doing nothing without any error telling you why, and an older sequence is worth checking against your spellbook before you blame the addon.
        </p>
      </GuideSection>

      <GuideSection title="Saved settings">
        <p>
          During the September beta the game didn&apos;t keep addon settings through a reload, which was Blizzard&apos;s bug and hit every addon. It was fixed in the beta and saving worked on the live client at launch. It&apos;s still the first thing to rule out, so reload once and check that your sequences and keybinds are there before you judge one.
        </p>
      </GuideSection>

      <GuideSection title="What Blizzard has said about addons on Forever">
        <p>
          <a href="https://www.icy-veins.com/wow-forever/news/addons-in-wow-forever-blizzard-devs-just-addressed-the-big-question/" target="_blank" rel="noopener noreferrer" style={link}>Icy Veins reported</a> in September that Forever carries the same addon restrictions retail got with Midnight, and we haven&apos;t found anything from Blizzard about Forever that restricts macros or mentions sequencers. That means GRIP-EMS Variables should only be able to answer true or false here, the same as on <Link href="/guide/how-it-works" style={link}>retail</Link>, though nobody has published a test of them on Forever. The wider question of what&apos;s allowed is on <Link href="/guide/blizzard-and-addons" style={link}>What Blizzard has said about addons like GRIP-EMS</Link>.
        </p>
      </GuideSection>

      <GuideSection title="Where this stands">
        <p>
          Forever sequences have their own <Link href="/forever" style={link}>page</Link> and a filter on Browse. A few community posts are up, and none of them counts as validated until someone confirms it plays correctly from start to finish on Forever and past a UI reload. This page gets updated when that happens.
        </p>
      </GuideSection>
    </div>
  )
}
