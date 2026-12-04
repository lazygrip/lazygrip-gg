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
            Players ask whether GRIP-EMS is allowed, and the honest answer is that Blizzard has never ruled on it or on any sequencing addon like it by name, and the closest thing to an answer is a 2019 support reply about one action per keypress. This page collects what Blizzard has actually put in writing that bears on the question, with dates and links, and it says plainly where Blizzard has been silent so that nobody has to guess which parts are rules and which parts are the community&apos;s best reading of them.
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
        The 12.1.7 status and its settings bug, the build list, the Forever hotfix notes, the realm name reports, the EULA, the UI Add-On Development Policy thread, a search of Blizzard&apos;s forums for a ruling and the v2.4.25 notes were last checked December 4, 2026, and the class-change notes and the rest of the Forever section November 29, 2026. The addon source search (now on v2.4.24, confirmed installed and identical on both the Retail and Forever clients, with the fuller v2.4.23 search dating from November 6 and 7) was last run December 1, 2026 and doesn&apos;t cover v2.4.25, and the rest of this page was last checked October 27, 2026. Blizzard can change any of this without notice.
      </div>

      <GuideSection title="The short version">
        <p style={{ marginBottom: 12 }}>
          As far as we could find on November 17, 2026, no Blizzard employee has ruled on GRIP-EMS or on any sequencing addon of its kind by name. The one near miss is a <Ext href="https://us.forums.blizzard.com/en/wow/t/is-this-a-tou-violation/388812">December 2019 thread</Ext> titled Is this a TOU Violation, where a player asked about GSE and a Blizzard Customer Support staff member answered that they would never touch anything with more functionality than the in-game systems allow and that one action per keypress is the rule. That is a support agent answering in a player thread, it does not name any addon as allowed or banned, and it is the same one-action language covered below, so read it as Blizzard staff still holding to that principle and not as a ruling. The other forum threads we found where players asked the question have no Blizzard reply. In a May 2026 thread, a player tagged MVP, a community title and not a Blizzard one, says outright that the Blizzard posters there cannot give the okay for a specific addon, and checking every post in that thread turned up no Blizzard reply at all. That thread ran for about a day, from May 3 to May 4, and the forum closed it automatically on July 3 after sixty days without a reply. A <Ext href="https://us.forums.blizzard.com/en/wow/t/gsegnomesquencer-agianst-tos/1286243">July 2022 thread</Ext> where a player asked whether a sequencer addon was against the Terms of Service drew the same silence from Blizzard, with every reply coming from other players, and the Forever forum threads about addons that we read on November 2, including the two about paid addons, have no Blizzard reply either. The closest anyone has come to naming GRIP-EMS specifically in front of Blizzard is a <Ext href="https://us.forums.blizzard.com/en/wow/t/wow-forever-single-button-assistant/2350734">199-reply Forever forum thread</Ext> running from September 15 to November 9, 2026, where a player suggests GRIP-EMS by name as a likely one-button solution for Forever. We checked every post in it for a Blizzard reply and found none. What exists instead is a handful of Blizzard statements that touch the topic from the side, which are covered below, and a community habit of summing them up as one keypress, one action.
        </p>
        <GuideCallout>
          Nothing on this page says GRIP-EMS is safe, approved or permitted, because nobody with the authority to say that has said it. Treat it as a map of what is written down, and make your own call on how much risk you are comfortable with.
        </GuideCallout>
      </GuideSection>

      <GuideSection title="The rule everyone cites: one keypress, one action">
        <p style={{ marginBottom: 12 }}>
          The clearest Blizzard language on this comes from 2008, in a forum thread where players asked about macro keyboards. A Blizzard poster wrote that one hardware function equals one action, that you may not use hardware or software to auto-spam a rotation, and that chaining a full rotation with delays behind a single key was not supported. A second Blizzard poster added that a keyboard repeating an ability while a key is held is not permitted either. The thread is read at <Ext href="https://www.bluetracker.gg/wow/topic/us-en/6762551711-seeking-blue-clarification-key-repeating/">Blue Tracker</Ext>.
        </p>
        <p style={{ marginBottom: 12 }}>
          Two things keep that from being a clean answer. It is nearly two decades old, and it was about hardware like the Logitech G15 rather than addons, so apart from that one 2019 support reply, which repeats the principle without naming an addon, Blizzard has not said how it applies to something running inside the game&apos;s own addon system. It is still the language the community leans on, because it is the only place Blizzard wrote the principle down in plain words, and it is the reason the working rule is that a press should do one thing and the player should do the pressing.
        </p>
        <p style={{ marginBottom: 12 }}>
          Here is how that lines up with how GRIP-EMS is built. In the addon&apos;s source for v2.4.23, each sequence button is set up to respond to a key press going down, and each press drives exactly one step. A step can hold several macro lines, the same as any macro you write in the game&apos;s own macro window, and WoW itself decides what goes out, which means only one global-cooldown spell can leave per press whatever the step contains. A search of the Core, Engine, Data, UI and Import code for anything that clicks a sequence button on a timer turned up nothing, and the timing setting is a reference number for the advice, not a throttle and not a clicker. That was a search of the source rather than a formal audit, and Sataana is the person to confirm it, but it matches how the <Link href="/guide/settings" style={link}>Settings page</Link> describes the setting. The same search was first run on v2.4.20-hotfix, repeated on the v2.4.21 source, which changed how reset presses are handled, and repeated again on the v2.4.22 source on November 2 and November 5 and on the v2.4.23 source on November 6 and November 7, and in a narrower pass over the click, key-down, timer and hold-mode code on the v2.4.24 source on November 29, and it came back the same each time: no timer that clicks a sequence button, and the sequence buttons are registered for key-down. To be specific about what the latest search found, the only calls in the Core, Engine, Data, Import and UI code that click a button at all belong to the addon&apos;s own settings, popup, export and keyboard-focus code. One thing in the v2.4.23 source, which is still there in v2.4.24, is worth naming: Simplified Mode has a Run sequence button that, as far as we can tell from the code, fires a sequence button when you click it with the mouse, which is still a press by you and not a timer, but we did not test whether one click advances one step or two and we do not know whether v2.4.22 had it.
        </p>
        <p style={{ marginBottom: 12 }}>
          There is one thing in the code worth knowing about, which is an experimental hold-to-repeat mode that would lean on the game&apos;s own held-key settings. In v2.4.23 and again in v2.4.24 it is off by default, the settings toggle for it is hidden, and we found no route in the settings interface that turns it on, so as shipped it does nothing for players, the v2.4.25 notes say hold mode stays switched off (we haven&apos;t searched that release&apos;s files), and this page would need revisiting if it ever ships. We did not test whether editing the saved settings file by hand could switch it on. The search was done with Sataana&apos;s permission against the installed v2.4.23 files and then the v2.4.24 files. It also matches the answer in Sataana&apos;s own FAQ to the question of whether GRIP-EMS is a bot, which is that it is not, because it fires one spell per keypress through standard macro calls and the player does the pressing. That answer is Sataana&apos;s position and not a Blizzard ruling.
        </p>
        <GuideCallout>
          The line Blizzard drew in 2008 is about automatic repetition, so hardware or software that presses the key for you is on the wrong side of it, including macro keyboards, mouse software and key repeat tools. GRIP-EMS does not press anything for you. It advances one step each time it receives a press, so it works the way Blizzard&apos;s language describes only when you are the one pressing, and nothing in this guide tells anyone to set up a repeat tool. Anything that supplies those presses for you comes from your hardware or software and not from the addon, so the 2008 language applies to it whichever addon you run.
        </GuideCallout>
      </GuideSection>

      <GuideSection title="What the license agreement says">
        <p style={{ marginBottom: 12 }}>
          The binding text is Blizzard&apos;s <Ext href="https://www.blizzard.com/en-us/legal/fba4d00f-c7e4-4883-b8b9-1b4500a402ea/blizzard-end-user-license-agreement">End User License Agreement</Ext>, last revised March 21, 2024. Section 1.C.ii bars creating, using or distributing cheats, hacks and bots, and it defines a bot as code or software that Blizzard has not expressly authorized and that allows the automated control of a game. It closes with a catch-all covering any unauthorized code or software that can be used in connection with the platform, and Section 1.C.i separately bars modifying the platform and building derivative works from it. The agreement does not name macros or addons anywhere, and the nearest it comes is one sentence in its data mining clause saying Blizzard may, entirely at its own discretion, allow the use of certain third-party user interfaces, which does not say which ones or whether addons are among them.
        </p>
        <p>
          The word doing the work is automated. Read literally, the catch-all would sweep in every addon ever written, which cannot be what Blizzard means, and the reasonable reading is that the addon system and the addon policy below are Blizzard&apos;s authorization for addons in general. Neither one says where customizing the game ends and automated control of it begins, and the only place Blizzard has ever drawn that line in practice is the one keypress, one action language above. By that measure a sequencer where a person makes every press sits on the human side of the line, but that is a reading of the text and not something Blizzard has confirmed.
        </p>
      </GuideSection>

      <GuideSection title="Third-party software is a separate question">
        <p style={{ marginBottom: 12 }}>
          On August 5, 2025 a Blizzard account posted a statement titled Prohibitions on Third-party Software, which you can read on the <Ext href="https://us.forums.blizzard.com/en/wow/t/2142972/1">Blizzard forums</Ext>. It says software that modifies the game client, or that bypasses its security to change or facilitate gameplay, violates the Terms of Service and the End User License Agreement, that Blizzard uses cheat detection to find it, and that penalties can include permanent account closure. The post does not mention macros, key automation or addons that run in the game&apos;s Lua environment, and it does not name any specific tool, so it neither covers nor clears GRIP-EMS. What can be said is that GRIP-EMS is an ordinary addon that sits in your AddOns folder and runs through the same interfaces every other addon uses, and that it does not modify the client.
        </p>
        <p>
          Blizzard&apos;s input broadcasting policy is a different thing again. It prohibits software that copies one keystroke or action to several game windows at once, which is aimed at multiboxing and botting, and it lists warnings escalating to suspension and permanent closure. The announcement is on the <Ext href="https://news.blizzard.com/en-us/article/23558957/policy-update-for-input-broadcasting-software">Blizzard news site</Ext>. If you run more than one account, that policy applies to you whether or not you use any addon, and mirroring input across clients is not something GRIP-EMS does.
        </p>
      </GuideSection>

      <GuideSection title="What the addon policy actually says">
        <p style={{ marginBottom: 12 }}>
          Blizzard&apos;s <Ext href="https://us.forums.blizzard.com/en/wow/t/ui-add-on-development-policy/24534">UI Add-On Development Policy</Ext> has eight rules. Addons have to be free, their code has to be visible and not obfuscated, they cannot hurt realm performance or other players, they cannot advertise or ask for donations in the game, they have to stay within a Teen content rating, and they have to follow the Terms of Use and the EULA. The eighth rule is the one that matters most for a long view, because it says Blizzard may disable any addon functionality at its sole discretion.
        </p>
        <p>
          None of the eight rules mentions automation or how many actions a keypress may trigger, so the policy neither permits nor forbids a sequencer by name. What it does tell you is that Blizzard reserves the right to change what addons can do at any time, which is exactly what happened with Midnight, covered next. The policy also points questions about a specific addon to an email address at Blizzard, and in our experience a message sent there does not get an answer, so we are not leaning on that route and neither should you.
        </p>
      </GuideSection>

      <GuideSection title="What Midnight changed">
        <p style={{ marginBottom: 12 }}>
          Blizzard explained its reasoning in <Ext href="https://news.blizzard.com/en-us/article/24246290/combat-philosophy-and-addon-disarmament-in-midnight">Combat Philosophy and Addon Disarmament in Midnight</Ext>. The stated goal is that addons stay tools for customizing how the game looks and presenting information, and not tools that give a combat advantage. Combat information became what Blizzard calls a secret value, which addons can display but cannot read, and real-time processing of things like buffs, debuffs, cooldowns and combat events is restricted. Blizzard also said it has been building some of those functions into the game itself, and that the Legacy of Arathor update (11.1.7) already introduced Assisted Highlight and a One-Button Rotation.
        </p>
        <p style={{ marginBottom: 12 }}>
          The article says nothing about macros, key presses or sequencers, so it is not a ruling on them either. Two things follow from it that are worth knowing. First, Blizzard shipping its own one-button rotation on retail means it does not treat the idea of a single button doing a rotation as off limits in itself, but that is Blizzard offering it as part of the game and says nothing about whether a third party addon may do the same thing. Second, the practical effect for sequences is the one the <Link href="/guide/how-it-works" style={link}>How it works page</Link> describes: a sequence step can use the macro conditionals the game evaluates itself, and the Variables system can only hand back plain true or false answers, not live numbers like stacks or time remaining.
        </p>
        <p>
          Patch 12.1.5 went live on US realms on October 13, 2026, according to <Ext href="https://blizzardwatch.com/2026/10/12/wow-patch-12-1-5-release-date/">Blizzard Watch</Ext>, with EU realms following on October 14 according to Sataana&apos;s release post for the addon&apos;s hotfix, and it did not change this picture. The API notes list a few more values becoming secret and a tightening on when addon code can touch protected cooldown frames, and they list no new combat restrictions that affect how a sequence runs. The 12.1.5 notes are on the <Ext href="https://warcraft.wiki.gg/wiki/Patch_12.1.5/API_changes">Warcraft Wiki</Ext>, and the latest entry we saw there is the fourth test-realm build of September 29, so read them as pre-release notes and not as a record of what shipped on the day. A 12.1.7 test build followed on October 16 (build 70424), and the <Ext href="https://warcraft.wiki.gg/wiki/Patch_12.1.7/API_changes">wiki&apos;s notes for it</Ext> list no new secret value, macro or combat restrictions (they do carry the GUID obfuscation Forever got in Beta 5, noted there as slated for a future 12.1.7 build, a change that stops .toc directives expanding variables, and a line saying the page includes the Patch 1.60.1 API changes). Build 70493 reached the test realms on October 22 according to <Ext href="https://www.mmo-champion.com/content/14636-Patch-12-1-7-PTR-Build-70493">MMO-Champion</Ext>, whose write-up lists decor, achievement, spell and string changes and no addon API changes, but it is not an API changelog and the wiki had no entry for that build as of November 12, so we cannot say what it did on the addon side. Build 70668 reached the test realms on October 29 according to <Ext href="https://www.mmo-champion.com/content/14657-Patch-12-1-7-PTR-Build-70668">MMO-Champion</Ext>, which quotes Blizzard saying the test realms were updated ahead of the Talebound demo, and that write-up lists decor, achievement, spell and string changes and no addon API changes either, with the same limit on what that tells you. The release date is no longer a guess, because Blizzard&apos;s own news post of November 17, <Ext href="https://worldofwarcraft.blizzard.com/news/24317679">Midnight: Echoes of the Worldcore Arrives on December 1</Ext>, puts it on December 1, and <Ext href="https://www.icy-veins.com/wow/news/12-1-7-echoes-of-the-worldcore-releases-on-december-1st/">Icy Veins</Ext> says the same with regional maintenance, while <Ext href="https://worldofwarcraft.judgehype.com/news/le-patch-12-1-7-de-midnight-sera-deploye-le-2-decembre-186868">JudgeHype</Ext>, a French fan site that names Blizzard as its source, says European realms get it on December 2, and the German site mein-mmo.de says the same (we could not open Blizzard&apos;s European announcement ourselves, though it fits 12.1.5, which reached the US on October 13 and Europe on October 14, and Blizzard Watch&apos;s earlier December 8 guess from October 15 was wrong). <Ext href="https://wago.tools/builds">Wago Tools</Ext>, which logs every build it detects, also lists a 12.1.7 test build 70740 on November 4 that MMO-Champion has no write-up for and the wiki has no entry for, so we cannot say what it changed. A newer 12.1.7 build, 70892, reached the test realms on November 12, and <Ext href="https://www.mmo-champion.com/content/14691-Patch-12-1-7-PTR-Build-70892">MMO-Champion&apos;s write-up</Ext> for it lists icon, Trading Post, mount and string changes and no addon API changes, with the same limit as the other MMO-Champion write-ups here: it is not an API changelog, and the wiki had no entry for that build as of November 29. Wago Tools lists a newer 12.1.7 build, 70986, on November 18, a newer one, 71087, on November 20, and a 12.1.5 build, 70961, on November 17, and we found no write-up of what any of them changed, so we cannot say, and nothing newer had appeared for either on November 29. A 1.60.1 Forever build, 70959, reached Wago Tools on November 17, then 71037 on November 20, 71091 on November 24 and 71139 on November 25, with nothing published on what any of them changed. The wiki&apos;s 12.1.7 page also gives the .toc interface number as 120107. Through v2.4.23 the newest retail number in the addon&apos;s .toc was 120105, which by the logic of the Installation page&apos;s troubleshooting would have meant GRIP-EMS showing as out of date on December 1, but v2.4.24, released November 28, adds 120107 (we read it in the .toc on both installs on November 29), and the addon&apos;s own notes for it say it loads on 12.1.7, so the out-of-date worry is closed on the addon&apos;s side, and 12.1.7 was live on the US realms when we checked on December 2, 2026 (Wago Tools had listed build 71138 on its live product since 02:20 UTC on December 1), though we have not seen anyone report running GRIP-EMS there, so we cannot yet say it loads and runs on the live realms. The wiki&apos;s 12.1.7 notes also say .toc lines that use variables such as [Game] are now skipped, and the only line with a square bracket in the v2.4.24 Retail .toc, which we read on December 1, is a comment, so that change has nothing in the addon to skip. Read all of that as a first look and not a verdict.
        </p>
        <p style={{ marginTop: 12 }}>
          Since then 12.1.7 has had a rough first week for reasons that have nothing to do with sequencers and are still worth knowing, because players on <Ext href="https://eu.forums.blizzard.com/en/wow/t/1217-%E2%80%93-saved-edit-mode-layouts-lost-and-character-selection-list-reordered/647613">Blizzard&apos;s EU forum</Ext> and elsewhere reported logging in to find macros, keybinds and Edit Mode layouts wiped, and <Ext href="https://www.icy-veins.com/wow/news/this-patch-12-1-7-bug-is-wiping-addon-configs-and-settings-how-to-protect-yourself/">Icy Veins&apos; first report</Ext> had addon configurations going too. By December 3 Blizzard said, as <Ext href="https://www.wowhead.com/news/players-should-now-be-able-to-safely-log-into-patch-12-1-7-without-losing-ui-384093">Wowhead quotes it</Ext>, that it believes it has addressed the root cause, and it&apos;s still looking into whether lost settings can be restored (<Ext href="https://www.icy-veins.com/wow/news/ui-macro-and-keybind-loss-bug-should-be-fixed-now/">Icy Veins</Ext> and <Ext href="https://blizzardwatch.com/2026/12/03/wow-patch-12-1-7-talebound-ui-bug/">Blizzard Watch</Ext> carried the same news). Back up your WTF folder, open <code>/gems</code> and check your sequences are all there, and if a named macro a sequence references went missing from the game&apos;s macro list, that&apos;s one to put back. On the build side, Wago Tools lists 12.1.7 live builds 71238 on December 1 and 71240 and 71263 on December 2, plus a 12.2.0 test build 71269 on December 3, Blizzard&apos;s <Ext href="https://us.forums.blizzard.com/en/wow/t/2437748">Eclipse test realm development notes</Ext> posted December 3 don&apos;t mention addons or macros, and the GUID obfuscation mentioned above has reached live retail going by an <Ext href="https://github.com/ATTWoWAddon/AllTheThings/issues/2817">AllTheThings bug report</Ext>. As of December 4 we still haven&apos;t found anyone reporting GRIP-EMS running on 12.1.7, though Sataana&apos;s plugin documentation for v2.4.25 says it&apos;s written against it.
        </p>
        <p>
          There is one concrete case of the restrictions reaching sequences. The v2.4.21 changelog, which we read on October 17 on the <Ext href="https://www.wowinterface.com/downloads/info27081-GRIP-EnhancedMacroSequencer.html">WoWInterface listing</Ext>, said the helper that read a unit&apos;s health percentage was removed because the game no longer lets an addon do that, and that the helpers which remain, such as the buff and spell-ready checks, return only true or false. WoWInterface now keeps only the newer changelogs, so we could not read that wording again on November 5 and do not know it word for word, though what it describes fits the restrictions above. That is Sataana describing a limit Blizzard imposed on the addon and not a Blizzard statement, and it is the sort of change the addon policy&apos;s eighth rule leaves Blizzard free to make again.
        </p>
      </GuideSection>

      <GuideSection title="WoW: Forever">
        <p>
          In a Kotaku interview published September 14, 2026, lead encounter designer Mike Nuthals said Forever will carry over retail&apos;s restriction on in-combat addons that automate marking or communicating for players. The article gives no further specifics and does not mention macros. It is covered, along with what it might mean for Variables, on the <Link href="/guide/wow-forever" style={link}>WoW: Forever page</Link>.
        </p>
        <p style={{ marginTop: 12 }}>
          A second report followed on September 17. <Ext href="https://www.icy-veins.com/wow-forever/news/addons-in-wow-forever-blizzard-devs-just-addressed-the-big-question/">Icy Veins</Ext> wrote up a message from a Blizzard representative on the WoW UI Discord and a Game Informer interview with the Forever developers. Per that report, Forever will use the same API restrictions introduced with Midnight, and the representative said it shares Mainline&apos;s UI architecture, including &quot;the vast majority of APIs available in 12.1.5.&quot; The <Ext href="https://warcraft.wiki.gg/wiki/Patch_1.60.1/API_changes/notes">Warcraft Wiki&apos;s Forever API notes</Ext> say the same. Neither source mentions macros or sequencing addons, so this tells you which API rules apply on Forever and nothing about whether a sequencer is acceptable there. The beta notes since then, through the October 16 build, add more restrictions on what addons can read and send and place no restriction on macros or sequencers, though Blizzard&apos;s own development notes mention macros working on the beta, as covered on the WoW: Forever page, and the beta closed on October 23 with no later entry on the wiki. The development notes&apos; last two posts, on November 3 and 4, add no macro restriction either, Blizzard&apos;s launch-day post tells players to keep their addons updated without saying anything about sequencers, the Known Issues thread as of November 5 has no addon entry, and neither do Blizzard&apos;s Forever hotfix notes, which as of December 4 run through December 3. One addon-facing change has since been reported, though not in those notes: <Ext href="https://www.wowhead.com/forever/news/layer-swap-and-other-targeted-layering-addons-will-be-disabled-soon-in-wow-383943">Wowhead said on November 21</Ext> that Blizzard told addon authors an upcoming Forever hotfix will make the realm name and realm ID APIs return an empty string or zero and obfuscate the realm ID in GUIDs, aimed at layer swapping addons. Wowhead was still calling it upcoming, but addon authors (<Ext href="https://github.com/Spotnick2/GlassPanel/pull/168">GlassPanel</Ext>, <Ext href="https://github.com/arithmandar/Accountant-Classic/pull/12">Accountant Classic</Ext> and <Ext href="https://github.com/CKozanecki/FriendlyForever/issues/577">FriendlyForever</Ext>, the last checked in game on December 1) report GetRealmName coming back empty since a November 20 hotfix, and we go with the people who&apos;ve seen it. It is more tightening of what addons can read, it says nothing about macros or sequencers, and it is covered on the WoW: Forever page along with what we do not know about its effect on GRIP-EMS.
        </p>
      </GuideSection>

      <GuideSection title="What nobody can tell you">
        <p style={{ marginBottom: 12 }}>
          Whether Blizzard would ever act against a player for using a sequencer in the way described here is not something this page or this site can answer, because it is not written down anywhere we could find, and the people on forums who sound certain either way are giving opinions. Blizzard&apos;s enforcement history that is written down is about client modification, input broadcasting and outright botting, and none of it names addons in the Lua environment.
        </p>
        <p>
          If you want to stay on the most conservative reading of everything above, it comes to four habits: press the key yourself for every step, use nothing that repeats presses for you, never mirror input to a second client, and keep your addons to ones you install from CurseForge, Wago or WoWInterface. The first two cost you something, because they mean every step is a press of your own finger, which is slower and more tiring than letting a tool do it, and we would rather say so than leave it out. It is a reading of the text, not a guarantee, and this site is not affiliated with Blizzard and cannot speak for it.
        </p>
      </GuideSection>

      <GuideSection title="Sources">
        <ul style={{ paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <li><Ext href="https://www.bluetracker.gg/wow/topic/us-en/6762551711-seeking-blue-clarification-key-repeating/">Seeking Blue clarification: key repeating</Ext> (Blizzard posts, May 2008)</li>
          <li><Ext href="https://www.blizzard.com/en-us/legal/fba4d00f-c7e4-4883-b8b9-1b4500a402ea/blizzard-end-user-license-agreement">Blizzard End User License Agreement</Ext> (revised March 21, 2024)</li>
          <li><Ext href="https://kotaku.com/new-things-learned-world-of-warcraft-forever-2000734005">New things learned about World of Warcraft: Forever</Ext> (Kotaku, September 14, 2026)</li>
          <li><Ext href="https://www.icy-veins.com/wow-forever/news/addons-in-wow-forever-blizzard-devs-just-addressed-the-big-question/">Addons in WoW Forever? Blizzard Devs Just Addressed the Big Question</Ext> (Icy Veins, September 17, 2026)</li>
          <li><Ext href="https://warcraft.wiki.gg/wiki/Patch_1.60.1/API_changes/notes">Patch 1.60.1 API changes and notes</Ext> (Warcraft Wiki, WoW: Forever)</li>
          <li><Ext href="https://us.forums.blizzard.com/en/wow/t/2142972/1">Prohibitions on Third-party Software</Ext> (Blizzard, August 5, 2025)</li>
          <li><Ext href="https://news.blizzard.com/en-us/article/23558957/policy-update-for-input-broadcasting-software">Policy Update for Input Broadcasting Software</Ext> (Blizzard)</li>
          <li><Ext href="https://us.forums.blizzard.com/en/wow/t/ui-add-on-development-policy/24534">UI Add-On Development Policy</Ext> (Blizzard)</li>
          <li><Ext href="https://news.blizzard.com/en-us/article/24246290/combat-philosophy-and-addon-disarmament-in-midnight">Combat Philosophy and Addon Disarmament in Midnight</Ext> (Blizzard)</li>
          <li><Ext href="https://us.forums.blizzard.com/en/wow/t/for-clarification-on-the-rulesgse/2301872">A player asking whether GSE is still okay to use</Ext> (player thread, May 2026, no Blizzard reply)</li>
          <li><Ext href="https://us.forums.blizzard.com/en/wow/t/gsegnomesquencer-agianst-tos/1286243">A player asking whether a sequencer addon is against the Terms of Service</Ext> (player thread, July 2022, no Blizzard reply)</li>
          <li><Ext href="https://warcraft.wiki.gg/wiki/Patch_12.1.5/API_changes">Patch 12.1.5 API changes</Ext> (Warcraft Wiki)</li>
          <li><Ext href="https://blizzardwatch.com/2026/10/12/wow-patch-12-1-5-release-date/">WoW Patch 12.1.5 release date</Ext> (Blizzard Watch, October 2026)</li>
          <li><Ext href="https://warcraft.wiki.gg/wiki/Patch_12.1.7/API_changes">Patch 12.1.7 API changes</Ext> (Warcraft Wiki)</li>
          <li><Ext href="https://blizzardwatch.com/2026/10/15/wow-midnight-patch-12-1-7-release-date/">WoW Patch 12.1.7 release date</Ext> (Blizzard Watch, October 15, 2026)</li>
          <li><Ext href="https://www.mmo-champion.com/content/14636-Patch-12-1-7-PTR-Build-70493">Patch 12.1.7 PTR - Build 70493</Ext> (MMO-Champion, October 22, 2026)</li>
          <li><Ext href="https://www.mmo-champion.com/content/14657-Patch-12-1-7-PTR-Build-70668">Patch 12.1.7 PTR - Build 70668</Ext> (MMO-Champion, October 29, 2026)</li>
          <li><Ext href="https://wago.tools/builds">Wago Tools build list</Ext> (read December 4, 2026)</li>
          <li><Ext href="https://worldofwarcraft.judgehype.com/news/le-patch-12-1-7-de-midnight-sera-deploye-le-2-decembre-186868">Le Patch 12.1.7 de Midnight sera déployé le 2 décembre</Ext> (JudgeHype, November 17, 2026, naming Blizzard as its source)</li>
          <li><Ext href="https://www.mmo-champion.com/content/14691-Patch-12-1-7-PTR-Build-70892">Patch 12.1.7 PTR - Build 70892</Ext> (MMO-Champion, November 12, 2026)</li>
          <li><Ext href="https://us.forums.blizzard.com/en/wow/t/2360696">WoW Forever Beta Development Notes</Ext> (Blizzard forums, last posts November 3 and 4, 2026)</li>
          <li><Ext href="https://us.forums.blizzard.com/en/wow/t/is-this-a-tou-violation/388812">Is this a TOU Violation?</Ext> (Blizzard forums, Customer Support reply, December 2019)</li>
          <li><Ext href="https://us.forums.blizzard.com/en/wow/t/2396179">World of Warcraft: Forever - Info &amp; Known Issues</Ext> (Blizzard forums, November 4, 2026)</li>
          <li><Ext href="https://us.forums.blizzard.com/en/wow/t/2402363">Known Issues - WoW Forever</Ext> (Blizzard forums, updated November 5, 2026)</li>
          <li><Ext href="https://news.blizzard.com/en-us/article/24315281/wow-forever-hotfixes-december-3-2026">WoW: Forever Hotfixes</Ext> (Blizzard, November 5 through December 3, 2026)</li>
          <li><Ext href="https://www.wowhead.com/forever/news/layer-swap-and-other-targeted-layering-addons-will-be-disabled-soon-in-wow-383943">Layer Swap and Other Targeted Layering Addons Will Be Disabled Soon in WoW: Forever</Ext> (Wowhead, November 21, 2026, quoting Blizzard in the WoWUIDev Discord)</li>
          <li><Ext href="https://us.forums.blizzard.com/en/wow/t/wow-forever-single-button-assistant/2350734">WoW-Forever, Single-Button Assistant?</Ext> (player thread naming GRIP-EMS, September 15 through November 9, 2026, no Blizzard reply)</li>
          <li><Ext href="https://www.wowinterface.com/downloads/info27081-GRIP-EnhancedMacroSequencer.html">GRIP - Enhanced Macro Sequencer</Ext> (WoWInterface listing, v2.4.21 changelog as read October 17, 2026, no longer shown on the page)</li>
          <li><Ext href="https://eu.forums.blizzard.com/en/wow/t/1217-%E2%80%93-saved-edit-mode-layouts-lost-and-character-selection-list-reordered/647613">12.1.7 saved layouts lost</Ext> (Blizzard EU forums, player thread, December 2026)</li>
          <li><Ext href="https://www.icy-veins.com/wow/news/this-patch-12-1-7-bug-is-wiping-addon-configs-and-settings-how-to-protect-yourself/">This Patch 12.1.7 Bug is Wiping Addon Configs and Settings</Ext> (Icy Veins, December 2026)</li>
          <li><Ext href="https://www.wowhead.com/news/players-should-now-be-able-to-safely-log-into-patch-12-1-7-without-losing-ui-384093">Players Should Now Be Able to Safely Log Into Patch 12.1.7</Ext> (Wowhead, December 2026, quoting Blizzard)</li>
          <li><Ext href="https://www.icy-veins.com/wow/news/ui-macro-and-keybind-loss-bug-should-be-fixed-now/">UI, Macro and Keybind Loss Bug Should Be Fixed Now</Ext> (Icy Veins, December 2026)</li>
          <li><Ext href="https://blizzardwatch.com/2026/12/03/wow-patch-12-1-7-talebound-ui-bug/">The UI bug plaguing WoW patch 12.1.7 and Talebound should be fixed</Ext> (Blizzard Watch, December 3, 2026)</li>
          <li><Ext href="https://us.forums.blizzard.com/en/wow/t/2437748">Midnight: Eclipse PTR Development Notes</Ext> (Blizzard forums, December 3, 2026)</li>
          <li><Ext href="https://github.com/ATTWoWAddon/AllTheThings/issues/2817">Retail 12.1.7 scrambles creature GUID spawn data</Ext> (AllTheThings on GitHub, December 2026)</li>
          <li><Ext href="https://github.com/Spotnick2/GlassPanel/pull/168">GetRealmName empty since the November 20 hotfix</Ext> (GlassPanel on GitHub)</li>
          <li><Ext href="https://github.com/arithmandar/Accountant-Classic/pull/12">Forever: resolve the hidden realm</Ext> (Accountant Classic on GitHub, November 2026)</li>
          <li><Ext href="https://github.com/CKozanecki/FriendlyForever/issues/577">Guild key needs the realm, which Forever reads as empty</Ext> (FriendlyForever on GitHub, December 2026)</li>
          <li><Ext href="https://lazygrip.net/guide/ems-changelog/2.4.25">GRIP-EMS v2.4.25 release notes</Ext> (December 4, 2026)</li>
        </ul>
      </GuideSection>
    </div>
  )
}
