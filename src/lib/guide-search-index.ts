// GENERATED FILE -- do not hand-edit. Produced by scripts/generate-guide-search-index.js
  // from the site's own build output, so it reflects exactly what's rendered on the page.
  // After changing any guide page's content:
// npm run build, npm run start, then
// GUIDE_INDEX_BASE_URL=http://localhost:3000 node scripts/generate-guide-search-index.js
// then commit this file alongside the guide change.

export type GuideSearchEntry = {
  page: string
  pageTitle: string
  section: string
  href: string
  body: string
}

export const GUIDE_SEARCH_INDEX: GuideSearchEntry[] = [
  {
    "page": "/guide",
    "pageTitle": "Overview",
    "section": "Before you open the editor",
    "href": "/guide#before-you-open-the-editor",
    "body": "GRIP-EMS runs a rotation you've already worked out, it doesn't work one out for you. So before you build, check Icy Veins or your spec Discord and answer four things. What's your top priority spell? Which cooldown can't you miss on the pull? Which spells can be skipped when they aren't ready? And do you need a different version for different content? Building sequences shows how those answers turn into a sequence."
  },
  {
    "page": "/guide",
    "pageTitle": "Overview",
    "section": "About the sequences on this site",
    "href": "/guide#about-the-sequences-on-this-site",
    "body": "Some sequences here list the content, difficulty and talents they were tested with and many don't. If yours don't match, or none are listed, treat it as a starting point and test it before serious content. The GRIP-EMS Guide Start with Installation"
  },
  {
    "page": "/guide/installation",
    "pageTitle": "Installation",
    "section": "Step 1: Download and enable",
    "href": "/guide/installation#step-1-download-and-enable",
    "body": "1 Download from CurseForge, Wago, or WoWInterface GRIP-EMS is free on all three platforms. Use whichever addon manager you already have. CurseForge Wago WoWInterface 2 Enable the addon in-game At the character select screen, click AddOns in the bottom left corner and make sure GRIP-EMS is checked. Log into your character. If you do not see GRIP-EMS in the list, your addon manager did not install it correctly. Try a manual download and drop both folders, GRIP-EMS and GRIP-EMS_LocaleNames , into your World of Warcraft\\_retail_\\Interface\\AddOns directory (on WoW Forever the same folder sits under _forever_ in place of _retail_ ). The second one is a load-on-demand bundle of spell names that only loads when a sequence needs it, so leave it enabled. If it was working before a game patch and has vanished since, it is almost certainly out of date and not broken, so see the first item under troubleshooting below."
  },
  {
    "page": "/guide/installation",
    "pageTitle": "Installation",
    "section": "Step 2: The settings you should still check",
    "href": "/guide/installation#step-2-the-settings-you-should-still-check",
    "body": "1 Leave Key Down Casting how you have it GRIP-EMS v2.4.31 stopped forcing this setting on at login, and its release notes say sequences run with it on or off, so there's nothing to change. Running something older than 2.3.14? Update through your addon manager first, because on those versions this setting is the usual reason a keypress does nothing. 2 Verify your SpellQueueWindow The Spell Queue Window is how early, in milliseconds, WoW will accept your next cast before the global cooldown ends. The default of 400 is fine to start with, the CVar Health tab flags it if it looks off, and the Settings page covers tuning it. ⤢ CVar Health, open on the Macro Sequencing row group. Green means correctly set; a Fix button appears next to anything that isn't."
  },
  {
    "page": "/guide/installation",
    "pageTitle": "Installation",
    "section": "What you will not see and why",
    "href": "/guide/installation#what-you-will-not-see-and-why",
    "body": "GRIP-EMS binds a key straight to the sequence, so you don't need a button on your bars. It also makes a macro for each sequence, named GEMS: plus the sequence name, which you can drag from /macro onto a bar if you want something to click. Either way a sequence moves one step per press, so you keep pressing. Since v2.4.30 the macro on a bar casts too, though lines like /castsequence, /startattack, /targetenemy and /run still need the key you set in EMS (that's from the release notes, we haven't tried it), so bind a key first."
  },
  {
    "page": "/guide/installation",
    "pageTitle": "Installation",
    "section": "Ready sequences",
    "href": "/guide/installation#ready-sequences",
    "body": "If you'd rather not start from a blank list, GRIP-EMS comes with ready sequences from v2.7.0, for most specs on Retail and WoW Forever but not all of them. An empty sequence list has a Ready sequences button and so does the import window, Add puts one in your list (Undo Last Import takes it back out), Talents gives you the talent string it was made for and you bind the key yourself. They've only been tried in a simulator, and if you added a Feral Druid or Shadow Priest one on Retail, or a Balance Druid or Protection Warrior one on Forever, before v2.8.0, click Add again. The same goes for an Enhancement Shaman or Subtlety Rogue one on Retail added before v2.8.1."
  },
  {
    "page": "/guide/installation",
    "pageTitle": "Installation",
    "section": "Binding a key",
    "href": "/guide/installation#binding-a-key",
    "body": "To bind a key to a sequence, open the sequence in the GRIP-EMS editor, go to the Keybind tab and assign a key. Binds are stored per spec, and since v2.4.22 a sequence can have more than one, say a mouse button and a keyboard key. From chat it's /gems bind <sequence> <key> --add to add a key and /gems unbind <sequence> <key> to remove one. ⤢ The Keybind tab with a key already bound. This is where a sequence gets its key, and there is no separate WoW keybind menu entry to hunt for. If you'd rather put a sequence straight onto an action bar slot, Daxomault's GRIP-EMS Actionbutton Override plugin does that, by right-click menu or by dragging from the sequence list. It's optional. On WoW Forever, drag the sequence onto a visible button with override editing switched on, and do it out of combat."
  },
  {
    "page": "/guide/installation",
    "pageTitle": "Installation",
    "section": "Quick sanity check",
    "href": "/guide/installation#quick-sanity-check",
    "body": "Before moving on, confirm these four things are true: ✓ You're on the newest version of GRIP-EMS ✓ You have at least one sequence imported or created ✓ That sequence has a keybind assigned in the Keybind tab ✓ You are in your spec's required form, if it has one, when testing"
  },
  {
    "page": "/guide/installation",
    "pageTitle": "Installation",
    "section": "Troubleshooting common problems",
    "href": "/guide/installation#troubleshooting-common-problems",
    "body": "GRIP-EMS is gone from my AddOns list after a game patch It's almost always out of date and not broken, because the game won't load an addon that doesn't name the current patch unless you tell it to. Update through your addon manager and log in again. If it still isn't listed, check that the folder is named GRIP-EMS and sits directly inside World of Warcraft\\_retail_\\Interface\\AddOns (_forever_ on WoW Forever). Keybind is set but nothing fires Update GRIP-EMS first. Then check that you have a target and that the key is assigned on the sequence's Keybind tab, not only in WoW's keybind menu. Run /gems keys to see whether another addon is eating the key, or /gems health (v2.4.29 and later) for a list of what stops a sequence running and how to fix it. Key still shows correctly in /gems but pressing it does nothing after a loading screen This was a bug up to v2.4.0 and it's fixed, so update. If you're current and still see it, run /gems keys to check for a conflict. A sequence on my action bar goes back to step 1 on every press Untick Left Click in the sequence's reset settings. A bar passes your key press to the GEMS: macro as a left click, so with Left Click set to reset it starts over every time. A key bound on the Keybind tab isn't affected. I put the GEMS: macro on my action bar and clicking it casts nothing Update to v2.4.30 or later and log in again so your macros get their new text. Before that the macro moved the sequence along without casting. Lines such as /castsequence, /startattack, /targetenemy, /run and a cast at your cursor still only work from the key you set in EMS, and the Steps tab, the Repair window and /gems health point them out. A spell in an imported sequence turned into a different one after a login Update to v2.5.1 or later. Older versions could rename a talent spell at login (Barbed Shot into Steady Shot, for one), and the names come back at your next login with that talent picked. If you saved the step while it was renamed, type the spell in once more. Sequence fires once then stops GRIP-EMS advances one step for each keypress it receives, so one press fires one step and then waits for your next press. Press the key again for every step you want to fire. Sequence is greyed out, or its key stops working until you mount or reload This was a bug and it's fixed, so update. Clicking the greyed-out row in the editor wakes it up straight away. Sequence key dies after skyriding or leaving a vehicle Update GRIP-EMS, the keybind is restored after skyriding, vehicles and possession. Pressing your sequence key while skyriding with a target you can attack will dismount you and cast in one press. Sequence key fires mid-air or vehicle keys are dead on first flight of the session This was a bug on the first flight of a session and it's fixed, so update. If you're current and still see it, report it in the Discord with your GRIP-EMS version and how often it happens. Another addon keeps stealing my sequence keybinds Some addons override-bind the same keys GRIP-EMS uses, and whoever loads last wins. Run /gems keys, or click Check Conflicts on the Keybind tab, and GRIP-EMS checks every key your sequences use, including vehicle and pet battle slots, against your saved bindings and names the addon behind a conflicting binding where it can. It clears two known kinds of conflict for you directly; Undo backs out the last change if something else grabs the key again afterward. GRIP-EMS does not fight for the bind otherwise, it just tells you who took it. Sequence says a spell cannot be found, but it works fine once I am in the right form or proc That's expected. Some spells only exist in a certain form or proc (Void Volley during Voidform, for one), so GRIP-EMS can't find them outside it. If the step works once you're in that state there's nothing to fix."
  },
  {
    "page": "/guide/installation",
    "pageTitle": "Installation",
    "section": "Commands worth knowing",
    "href": "/guide/installation#commands-worth-knowing",
    "body": "/gems Opens the GRIP-EMS sequence editor /gems help Lists every command (as of v2.4.22 it has a line for all of them) /gems settings Opens settings including Cvar Health /gems binds Shows all currently bound sequences for your active spec /gems keys Checks every sequence, vehicle, and pet battle key against your saved bindings and names conflicts /gems health Lists what is stopping your sequences from running and what to do about each (v2.4.29 and later) /gems refused Shows the casts the game refused in your last fights and why (v2.5.0 and later) /gems debug Turns debug output to chat on or off, useful when something is not firing /gems debugwindow Opens the debug window with additional diagnostic information /gems validate Runs spell validation across all your sequences and reports stale spells /gems revalidate Re-tags every sequence with current spell IDs, useful after a patch or respec Next: Settings →"
  },
  {
    "page": "/guide/settings",
    "pageTitle": "Settings",
    "section": "Key Down Casting",
    "href": "/guide/settings#key-down-casting",
    "body": "ActionButtonUseKeyDown decides whether abilities fire when you press a key or when you let go. Since v2.4.31 GRIP-EMS leaves it how you have it, and its release notes say sequences work with it on or off. We haven't tested it off ourselves. On a version older than 2.3.14, run /gems settings out of combat, open CVar Health and click Fix if the row isn't green, or better, just update. Leave Hold to Cast ( ActionButtonUseKeyHeldSpell ) off. It's the recommended value, and turning it on can upset some macros."
  },
  {
    "page": "/guide/settings",
    "pageTitle": "Settings",
    "section": "Hold While Channeling",
    "href": "/guide/settings#hold-while-channeling",
    "body": "Added in v2.4.0 · Works on any channel as of v2.4.14 · Set per sequence version This decides what happens when you press during a channel. Without it that press casts nothing and still uses up a step. With Hold cursor on, the sequence stays on the same step until the channel is done. Hold + release at max also ends an empowered spell like Fire Breath or Upheaval as soon as it hits full rank, so try it first for those. Known issue, still listed in v2.8.0: on some clients Release at max ends the spell at the first rank, with nothing on screen to tell you. If your empowered casts end early, set that version back to Hold cursor. With this set you don't need to write [channeling] or [nochanneling] guards into your steps, which saves characters. [combat] still matters."
  },
  {
    "page": "/guide/settings",
    "pageTitle": "Settings",
    "section": "Spell Queue Window",
    "href": "/guide/settings#spell-queue-window",
    "body": "Settings > CVar Health > Macro Sequencing SpellQueueWindow is how early, in milliseconds before the global cooldown ends, WoW will take your next cast (you can also set it with /console SpellQueueWindow ). Blizzard's default is 400, which is also the most it allows. The last press inside the window is the one that fires, and presses before it opens are ignored. Example: GCD is 1.5s, SQW is 400ms. Queue window opens at 1100ms. You press at 1200ms and again at 1450ms. The 1450ms press is what fires. Don't set it lower than your latency, or your press can reach the server too late and you get dead global cooldowns. If you're not sure, turn on the optimiser below."
  },
  {
    "page": "/guide/settings",
    "pageTitle": "Settings",
    "section": "Dynamic SQW Optimiser",
    "href": "/guide/settings#dynamic-sqw-optimiser",
    "body": "Settings > CVar Health It's off until you tick it in CVar Health or type /gems sqw on . Once on, it watches your latency and sets the window to your latency plus a Safety Buffer (50 to 200, default 100), inside the 50 to 400 range. Go higher on a shaky connection and lower on a steady one. While it runs, the manual slider is locked. It also shows a recommended click rate (global cooldown, minus the queue window, plus latency). That's a rough guide that knows nothing about your sequence, so for a per-sequence number use the Tempo Advisor below. ⤢ The Optimiser managing SQW automatically. The slider locks and shows \"Managed by SQW Optimiser\" while it's running."
  },
  {
    "page": "/guide/settings",
    "pageTitle": "Settings",
    "section": "Finding your way around CVar Health",
    "href": "/guide/settings#finding-your-way-around-cvar-health",
    "body": "Settings > CVar Health CVar Health lists a few hundred game settings in sections, with a health score out of 100 and a list of what's costing you points. Green is good, yellow could be better, red is critical and grey is just information, and if something changes a setting between sessions a banner tells you what likely did it. Use the search box or the show only issues filter instead of scrolling. Fix All Critical repairs the red rows (and ticks them for Auto-Fix, if you ever turn that on), Reset All puts Blizzard's defaults back, and Pin My Choice stops EMS touching a row. Auto-Fix CVars on Login is off until you turn it on. Do all of this out of combat, because WoW locks some of these settings in a fight."
  },
  {
    "page": "/guide/settings",
    "pageTitle": "Settings",
    "section": "The Delve CVar profile",
    "href": "/guide/settings#the-delve-cvar-profile",
    "body": "Automatic as of v2.3.12 Delves have their own built-in profile, which turns on enemy minion nameplates, stretches nameplate range to 41 yards and widens soft targeting as soon as you enter one. If you mapped your own profile to Delves, yours still wins. To get the built-in one, set DelvesLow and DelvesHigh back to it in the Profile Map Editor."
  },
  {
    "page": "/guide/settings",
    "pageTitle": "Settings",
    "section": "Click Rate",
    "href": "/guide/settings#click-rate",
    "body": "Settings > General This is how fast you're pressing, in milliseconds. It doesn't limit your presses, it's the number EMS uses to time pauses and give advice. The default is 250 and the slider runs from 100 to 1000. Per-Character Click Rate overrides it for one character, goes as low as 10, and 0 means use the global one. Pressing faster than your spells can land doesn't speed up your rotation. At 80ms with a 1.4 second global cooldown you press about 17 times per cooldown and run 17 steps before one spell lands."
  },
  {
    "page": "/guide/settings",
    "pageTitle": "Settings",
    "section": "Auto-adjust click rate per sequence",
    "href": "/guide/settings#auto-adjust-click-rate-per-sequence",
    "body": "Settings > Faster, Slower On by default. While a sequence is active, the Tempo Advisor's number for it replaces both click rate settings, and the slider label changes to Auto. If your Per-Character Click Rate never seems to do anything, this is why, so turn it off."
  },
  {
    "page": "/guide/settings",
    "pageTitle": "Settings",
    "section": "Health Check",
    "href": "/guide/settings#health-check",
    "body": "/gems health /gems health (v2.4.29 and later) lists what's stopping your sequences from running and what to do about each, things like dead keys, steps the game refuses in combat and settings that matter. It only checks out of combat. From v2.5.0 it also opens Refused Casts ( /gems refused ), which shows what the game turned down in your last 10 fights and why. That list clears when you log out or reload. From v2.8.0 EMS also tells you in chat after a fight when your presses went round the whole sequence between casts, so the same few steps met every cast and the rest sat waiting. It takes a round of ten presses or more, Refused Casts shows it per fight, and you can turn the chat line off in the settings below the warning about talents. Since v2.4.31 it's also worth knowing that the game hides most auras from addons in combat, so a HasBuff or HasDebuff check can read no while the buff is up. If a conditional buff step never fires in a fight, check that first. The Variables tab warns you about it. Copy Report gives you one block of text for a bug report with names swapped out. Read it once before you post it."
  },
  {
    "page": "/guide/settings",
    "pageTitle": "Settings",
    "section": "Keybind Conflicts",
    "href": "/guide/settings#keybind-conflicts",
    "body": "Added in v2.4.0 · /gems keys or the Keybind tab /gems keys , or Check Conflicts on the Keybind tab, checks every key your sequences use against your other bindings and names the addon that took one where it can. It's the first thing to run when a key works on one character and not another. Read before you press Fix on a cast redirect: it sets Self Cast, Focus Cast or Mouseover Cast to None, which turns off that branch in every sequence, and on every character sharing account-wide bindings. It asks before changing anything. ⤢ Check Conflicts run against a sequence's key. It names whatever else has claimed the bind, including the modifier combinations. If a fix doesn't stick, run it again and use Undo."
  },
  {
    "page": "/guide/settings",
    "pageTitle": "Settings",
    "section": "Tempo Advisor",
    "href": "/guide/settings#tempo-advisor",
    "body": "Settings > Faster, Slower The optimiser above tunes a WoW setting from your latency. The Tempo Advisor looks at your sequence and how you play it and recommends a click rate for that sequence. It starts with an estimate when you save (marked Estimated), and after 30 logged samples blends in your real play (marked Calibrated). The Faster, Slower page has Auto-adjust, a movable overlay showing your pace against the recommendation, a clicks per second line and mismatch alerts (off by default). /gems fs Show the Tempo Advisor readout for your current sequence /gems fs <sequence name> Show the readout for a specific sequence /gems fs overlay Show or hide the Faster, Slower overlay /gems fs lock Lock or unlock the overlay so it cannot be dragged /gems fs alert Turn mismatch alerts on or off /gems fs reset Clear the off-GCD classifications EMS has learned and re-run the analysis on your loaded sequences ⤢ A Tempo Advisor readout in chat, showing the recommended click rate for the sequence actually being played. A big rework of a sequence doesn't clear what the Advisor already learned, and /gems fs reset doesn't either, so give the new version some real pulls before you trust Calibrated."
  },
  {
    "page": "/guide/settings",
    "pageTitle": "Settings",
    "section": "Spell Cache Viewer",
    "href": "/guide/settings#spell-cache-viewer",
    "body": "/gems spellcache /gems spellcache shows what spell ID and icon EMS has for a name. Look here when an icon is missing or the Tempo Advisor calls a spell unknown, which usually means a patch renamed it. /gems revalidate re-tags every sequence. ⤢ The Spell Cache Viewer. It's a lookup of name-to-icon-and-ID, not a tooltip, so there's no cast time, cooldown, or spell school breakdown here."
  },
  {
    "page": "/guide/settings",
    "pageTitle": "Settings",
    "section": "Trackers, freeze and other switches",
    "href": "/guide/settings#trackers-freeze-and-other-switches",
    "body": "The Tracker HUD shows an icon for each sequence on screen, always, only in combat, only while you have a target or never, and /gems tracker turns it on and off. The Floating Menu is a small button you can put on screen for quick access. Both can be resized and locked in place. Hold to Freeze pauses the active sequence on its current step for as long as you hold the modifier you pick, and it carries on from there when you let go. Auto-refresh macro-reference steps under General updates a step built from one of your macros after you edit the macro. It's off by default."
  },
  {
    "page": "/guide/settings",
    "pageTitle": "Settings",
    "section": "Accessibility",
    "href": "/guide/settings#accessibility",
    "body": "Turn on Accessibility Mode does it all in one step: a simpler editor, speech, high contrast colours, less motion, sound cues, a ring around your cursor and bigger text and click areas. Each of those also has its own setting under Accessibility, along with colour vision correction, a flicker safe mode and an easier to read font for Latin alphabets (Atkinson Hyperlegible). EMS can also say out loud when a sequence stops or is held, when another version takes over and when a key runs no sequence. Those three are off until you turn them on, and they're silent while the game's Dialog sound is off. For a screen reader, EMS can write what it announces to a chat window only you see."
  },
  {
    "page": "/guide/settings",
    "pageTitle": "Settings",
    "section": "How these settings connect",
    "href": "/guide/settings#how-these-settings-connect",
    "body": "Each press runs one step, the global cooldown caps how fast spells land, the queue window decides when your next press counts, and the Tempo Advisor tells you the pace that suits the sequence."
  },
  {
    "page": "/guide/settings",
    "pageTitle": "Settings",
    "section": "It is mostly preference",
    "href": "/guide/settings#it-is-mostly-preference",
    "body": "A sequence that runs great for the person who built it can run badly for you, because gear, latency, movement and the fight all change how it feels. Change one thing at a time, test it and keep what works. Back: Installation Next: How it works"
  },
  {
    "page": "/guide/how-it-works",
    "pageTitle": "How it works",
    "section": "The secure execution environment",
    "href": "/guide/how-it-works#the-secure-execution-environment",
    "body": "WoW runs combat-related addon code in a restricted sandbox, the secure execution environment, so that addons can't make decisions for you, like casting when your health drops below 40% or when the boss casts something. A lot of the game's Lua simply isn't available inside a step. That catches people who come from programming and try to write logic into a step, with UnitPower(\"player\") for combo points or GetTime() for timing. Both return nil there and the sequence crashes. What you can use is the standard macro conditionals, things like [combat] , [mod:shift] , [known:SpellName] , [noform:1] and [nochanneling] , which the macro engine reads itself. GRIP-EMS's Variables system fills part of the gap, because a variable is worked out before the macro is built, outside the sandbox. secure execution boundary Blocked inside a step ✕ UnitPower(\"player\") ✕ GetTime() ✕ combo point count ✕ holy power amount ✕ buff stack count Allowed inside a step ✓ [combat] ✓ [mod:shift] ✓ [known:SpellName] ✓ HasBuff / SpellReady ✓ (both via Variables) The left side crashes a step outright. The right side is either a documented macro conditional or a Variables-resolved value baked in at compile time. Variables can use HasBuff , HasDebuff , SpellReady and SpellOnCooldown , which answer true or false. Numbers are off limits (Holy Power, combo points, buff stacks, time remaining), and comparing or doing math on them throws an error. If an aura only exists at the count you care about, check for the aura instead. The other catch is that a variable is baked into your macro text when it's built, not read on each press. With UNIT_AURA in its Events field it re-checks when your auras change, but the rebuild has to wait until you leave combat. So Variables are good for things that hold for a whole pull (talents, spec, a raid buff) and no good for short proc windows. A ~name~ variable works in a step, in Key Press, in Key Release and inside another variable (v2.4.25 and later)."
  },
  {
    "page": "/guide/how-it-works",
    "pageTitle": "How it works",
    "section": "How the step engine actually advances",
    "href": "/guide/how-it-works#how-the-step-engine-actually-advances",
    "body": "By default GRIP-EMS is Sequential, so each press runs the next step and it loops back to step 1 after the last one. It moves on every time, whether or not the spell went out. What happens on the press is up to WoW. If a /cast line names a global cooldown spell that can't go because it's on cooldown, the cast lines under it don't run that press, and a /castsequence stuck on one does the same. A spell off the global cooldown ( Barkskin , for one) doesn't block, so you can put it above another cast. A line whose conditional is false is skipped and the next one gets its turn. That's from Wowpedia's macro guide , we haven't logged it ourselves. This matters for defensives. A press that casts nothing isn't retried, and on a 30 step loop it's thirty presses before that step comes around again, long enough for Ironfur to fall off. Shorten the loop, move the step earlier or give it a per-step interval."
  },
  {
    "page": "/guide/how-it-works",
    "pageTitle": "How it works",
    "section": "Proc-gated abilities",
    "href": "/guide/how-it-works#proc-gated-abilities",
    "body": "If a step names a spell you can't cast right now, that press does nothing and the sequence moves on. No macro conditional can test for a proc. Where WoW swaps a button to its proc version, write the base spell and the swap happens for you. Arms Warrior's Slam turning into Heroic Strike is the classic case: /cast Slam gets you Heroic Strike while the proc is up. /cast Heroic Strike casts nothing whenever the proc is down, and /cast Heroic Strike; Slam never reaches Slam, because a clause with no conditional is always true. If the proc is a separate spell and not a replacement for the base one, some presses on that step will do nothing, so keep anything else on that step above the proc line. Don't lean on [known:SpellName] for a spell a talent or buff only lends you, because the game can answer it two different ways and the step may do nothing even though the editor says it passes. Put [nochanneling] on finisher steps like Rip or Final Verdict so they don't clip a channel. Don't add [combat] on top of it, that fails silently."
  },
  {
    "page": "/guide/how-it-works",
    "pageTitle": "How it works",
    "section": "Step functions",
    "href": "/guide/how-it-works#step-functions",
    "body": "GRIP-EMS supports four step functions that control how the engine decides which step fires next. Sequential is the default and the one you will use for most rotations. Sequential Default Fires step 1, then 2, then 3, loops to 1. One advance per keypress. This is the correct choice for rotations where order matters, including tank defensive cycling, opener sequences, and anything where a spell at step 5 is supposed to come after the spells at steps 1 through 4. Priority Weights the loop toward the front. The steps are expanded into a longer cycle in which step 1 appears most often, step 2 slightly less often, and the last step once. Advancement is still one entry per keypress. Good for rotations where the early steps should get most of the presses. Reverse Priority The same weighting inverted, so the last step gets most of the presses and step 1 the fewest. In practice this means the tail of your loop fires far more often than the front of it. Avoid it unless that is genuinely what you want. Random Fires a random step each press. Useful for very specific situations like randomizing a proc-based spell into different positions to avoid predictable timing. Not useful for structured rotations. Priority doesn't retry or check whether a step can be cast, it only changes how often each step comes up. With 4 steps the cycle is 1, 1-2, 1-2-3, 1-2-3-4, which is ten slots with step 1 in four of them, and it advances on every press just like Sequential. Step 1 Step 2 Step 3 Step 4 10 total slots in the expanded cycle A Sequential Loop inside a Priority sequence gets unrolled into plain steps first and weighted like any others. Two steps plus a three-step Loop that repeats twice makes 8 steps, which Priority turns into 36 slots. A Priority Loop inside a Priority sequence counts as one step (since v2.4.25), and Reverse Priority works the same way. A sequence built on the older behavior plays a much shorter cycle after updating, so check it against a fresh log."
  },
  {
    "page": "/guide/how-it-works",
    "pageTitle": "How it works",
    "section": "Understanding modifiers",
    "href": "/guide/how-it-works#understanding-modifiers",
    "body": "Modifiers trip up more new users than anything else, usually because they think SHIFT, CTRL and ALT need their own keybinds. They don't. A sequence needs one key on the Keybind tab, and the modifiers ride on it. If your sequence is on 1, you just hold SHIFT while pressing 1 and any step tagged [mod:shift] fires for that press. Let go and you're back to the normal rotation. Make sure nothing else of yours is already bound to that combination. The Check Conflicts button on the Keybind tab will tell you. You can also give a modifier its own steps on the Variants tab, which you turn on with Show Variants tab in Sequence Editor under General. A variant with no steps does nothing. If a sequence uses modifiers anywhere, put [nomod:shift, nomod:ctrl] on the normal rotation steps, or holding SHIFT for an emergency heal will try to fire that step's spell too. The sequence on Building sequences leaves the guard off, so its steps still go out while a modifier is held. ⤢ A rotation step carrying the [nomod:shift, nomod:ctrl] guard, so a modifier press doesn't also fire this step's spell. If your keybind fires normally but a modifier does not, work through these in order before assuming something is broken in the sequence itself: 1. Check the step itself Open the sequence and confirm the step really has [mod:shift] or [mod:ctrl] written on it. 2. Check your GRIP-EMS version Update to the newest one. Before v2.3.14, run /gems settings and click Fix on the key-down row in CVar Health. 3. Check your other WoW keybinds A conflicting bind eats the modifier press before GRIP-EMS sees it, and it happens a lot. Run /gems keys, or type the whole combination (SHIFT-F3, not F3) into the Check a key box on the Keybind tab and it names whatever owns it. 4. Reset all your WoW keybinds A full keybind reset in WoW has fixed this for others when no conflict ever showed up. You will have to rebind everything afterward. Still stuck? Post in the Discord with your CVar Health status, a screenshot of the step and any addon you run that binds modifier keys or changes CVars. One thing that looks like a modifier bug and isn't: Key Press, the step and Key Release are measured together against the 255 character limit. If a step goes over, it runs without Key Press and Key Release, only that step, and GRIP-EMS says which ones in chat when it compiles. A step that's over 255 on its own won't save at all. Back: Settings Next: Features and behavior"
  },
  {
    "page": "/guide/features-and-behavior",
    "pageTitle": "Features and behavior",
    "section": "The Pause step",
    "href": "/guide/features-and-behavior#the-pause-step",
    "body": "A Pause holds the sequence on purpose. Every press during it casts nothing, which is how you stop one spell from clipping another or leave room for a proc. Try a one click pause first. You can set its length in clicks, milliseconds or global cooldowns. Timed pauses are worked out from your Click Rate, so they're only as accurate as that number is close to how fast you really press. A timed pause really waits since v2.4.28, so if an old sequence suddenly feels slow, set that pause to one click. To stop a press in the middle of a channel from using up a step, use Hold While Channeling on the Settings page instead. Hold to Freeze is the manual version. Turn it on under /gems settings , pick Shift, Control or Alt, and while you hold that key your presses cast nothing and stay on the same step, including any lines you wrote for that key. It's off by default."
  },
  {
    "page": "/guide/features-and-behavior",
    "pageTitle": "Features and behavior",
    "section": "Reset conditions",
    "href": "/guide/features-and-behavior#reset-conditions",
    "body": "These send the sequence back to step 1, and you can combine them. Reset on Combat End When you leave combat. Most tank and DPS sequences want this, so the opener fires on every pull. Reset on Target Change When your target changes, but only out of combat. Spec Change When you change spec. Equipment Change When you swap gear, out of combat. Timer (sec) After that many seconds without a press. ⤢ The reset conditions panel. These can be combined, and most tank and DPS sequences run with Reset on Combat End enabled. Reset on target does nothing in the middle of a fight, so switching mobs mid pull won't replay your opener. A reset modifier is separate: hold it while you press the key and the sequence starts over. Watch Left Click in particular, because a macro on an action bar key sends a left click, so a sequence on a bar with Left Click set to reset goes back to step 1 on every press. A timer that runs out mid fight resets after the fight. Right click, middle click and the side buttons only reset when a macro line of your own clicks the sequence with that button, and a Shift, Ctrl or Alt variant ignores a reset on its own key."
  },
  {
    "page": "/guide/features-and-behavior",
    "pageTitle": "Features and behavior",
    "section": "Step toggle keys",
    "href": "/guide/features-and-behavior#step-toggle-keys",
    "body": "You can give a single step its own on and off key. Right click the step in the editor, choose Set Toggle Key and press the key you want, or use /gems stepkey . It only works out of combat, and a key that's already bound is refused."
  },
  {
    "page": "/guide/features-and-behavior",
    "pageTitle": "Features and behavior",
    "section": "Skyriding and mount behavior",
    "href": "/guide/features-and-behavior#skyriding-and-mount-behavior",
    "body": "With an attackable target, one press dismounts you and casts that step. Without one, the key goes to your skyriding bar as usual. You need Auto Dismount in Flight turned on in WoW's settings, and Druids need Auto Unshift as well."
  },
  {
    "page": "/guide/features-and-behavior",
    "pageTitle": "Features and behavior",
    "section": "Context switching and multi-version sequences",
    "href": "/guide/features-and-behavior#context-switching-and-multi-version-sequences",
    "body": "One sequence can hold several versions, say one for raid and one for Mythic+, and EMS switches to the right one when you zone in. Add a second version with the small + next to the version number and the Conditions tab appears, where you tick what each version is for. ⤢ The Conditions tab, which only shows content once a sequence has a second version, so add one from the small + next to \"Version N of N\" to unlock it. Versions can also follow your spec or saved talent build. The first of these that applies wins: a version you've pinned, then talent build, then spec, then level, then your context ticks, then the default. Pinning is how you force one, say for testing, and it holds until you unpin it. Levels came in with v2.5.0. Under Version per level on the Conditions tab, each row says from which level a version runs, and the highest row you've reached counts. A row can also wait until you know a spell. If someone imports your sequence on an older EMS, the level rows are left out. Per-loadout keybinds (Settings, General) are a different thing. They decide which keys fire a sequence for each talent loadout, where versions decide what the sequence does. The slash form is /gems bind <sequence> <key> --loadout <name or id> . Since v2.5.0 one key can also run a different sequence in each form. Click Other sequence in a form... on the Keybind tab, then pick the key, the form and the sequence. The key changes when you shift, in combat too."
  },
  {
    "page": "/guide/features-and-behavior",
    "pageTitle": "Features and behavior",
    "section": "Keybind recovery",
    "href": "/guide/features-and-behavior#keybind-recovery",
    "body": "If your sequence keys stop working and you're not in a vehicle, pet battle or cutscene, run /gems binds restore first. EMS saves your binds every time you load in, and it warns you when some go missing."
  },
  {
    "page": "/guide/features-and-behavior",
    "pageTitle": "Features and behavior",
    "section": "Per-step Disable and the sequence tracker",
    "href": "/guide/features-and-behavior#per-step-disable-and-the-sequence-tracker",
    "body": "You can disable a step in the editor without deleting it, which is handy for testing. A disabled sequence also disappears from the tracker and your action bar."
  },
  {
    "page": "/guide/features-and-behavior",
    "pageTitle": "Features and behavior",
    "section": "Viewing sequences from other characters",
    "href": "/guide/features-and-behavior#viewing-sequences-from-other-characters",
    "body": "Sequences are saved per character, so a new alt starts with an empty list and that's normal. Tick Other characters in the sequence list to see what your other characters have. It's read only, but copy to character will deliver a sequence the next time you log into that one. Each character shows up after you've logged into it once."
  },
  {
    "page": "/guide/features-and-behavior",
    "pageTitle": "Features and behavior",
    "section": "Interleave / Weave",
    "href": "/guide/features-and-behavior#interleave-weave",
    "body": "Interleave drops an action in every N steps for you, so you don't have to place it by hand. It suits maintenance buffs, trinkets and cooldowns. The interval runs from 1 to 50 and starts at 2, and inside a Loop it counts that loop's steps only. ⤢ A real Interleave node, Red Moon set to Every: 3, woven into the loop without being manually placed at every third step. If it never fires, check that the interval isn't longer than the block it sits in (EMS warns you). There's also a cap of 200 interleaved copies per sequence, and past it you quietly get fewer than you asked for."
  },
  {
    "page": "/guide/features-and-behavior",
    "pageTitle": "Features and behavior",
    "section": "Plugin support",
    "href": "/guide/features-and-behavior#plugin-support",
    "body": "Other addons can add to GRIP-EMS through its plugin API, things like new export formats or sequences on action buttons. If you don't run a plugin, nothing changes. If you want to write one, start with the plugin API docs , and if an AI is helping you, paste in their AI context pack first so it doesn't invent methods."
  },
  {
    "page": "/guide/features-and-behavior",
    "pageTitle": "Features and behavior",
    "section": "Importing sequences and macro name collisions",
    "href": "/guide/features-and-behavior#importing-sequences-and-macro-name-collisions",
    "body": "Paste a string into the import window or /gems import . One paste can hold several strings, and any macros they need are listed and made for you. A macro you wrote yourself isn't overwritten, so if one is skipped because the names match, rename one and import again. Add as version brings an import in as a version of one of your own sequences, and importing something again keeps the macros you edited unless you tick them. With Auto-Accept from Friends on, /gems accept opens something a friend sent that you already have. Since v2.5.0 you can update a sequence you've edited without losing your edits. Import the newer copy and a window lists every difference. Your own changes stay, the author's changes come in, and where you both changed the same thing you pick. The first update of a sequence you imported before v2.5.0 still opens the normal import window. If an import was a mistake, /gems import undo takes the last one back, out of combat. Imported Lua code doesn't run until you've seen it and allowed it. Moving over from GSE has its own page, Coming from GSE ."
  },
  {
    "page": "/guide/features-and-behavior",
    "pageTitle": "Features and behavior",
    "section": "The visual display layer versus what actually executes",
    "href": "/guide/features-and-behavior#the-visual-display-layer-versus-what-actually-executes",
    "body": "The editor preview and what actually runs aren't the same thing. The preview can leave out a line it doesn't recognize, but WoW still runs it, so a missing preview step isn't a broken one. If you made sequences on a version older than v2.4.14, check any proc or talent swapped spells by hand, because older builds could save the wrong spell name."
  },
  {
    "page": "/guide/features-and-behavior",
    "pageTitle": "Features and behavior",
    "section": "Discord messages in guild chat",
    "href": "/guide/features-and-behavior#discord-messages-in-guild-chat",
    "body": "This one isn't about sequences, but from v2.6.0 EMS can sort the messages a linked Discord channel drops into your guild chat, leaving them as the guild has it, keeping them to one chat window or hiding them, with mute, highlight and alert words. From v2.8.1 mute and highlight follow the character that person last played, so pick anyone you muted earlier again. It's off until you turn it on under Discord in Guild Chat in the settings, and the release notes say it had only been tried with test messages."
  },
  {
    "page": "/guide/features-and-behavior",
    "pageTitle": "Features and behavior",
    "section": "Sharing sequences and authorship",
    "href": "/guide/features-and-behavior#sharing-sequences-and-authorship",
    "body": "Besides export strings, /gems send <name> <player> sends a sequence straight to another player who runs EMS. Sharing is on by default, and the settings let you turn it off, accept automatically from friends or block somebody. Check Authorship Privacy before you share. New sequences default to Public, and an export then carries your identity with your character's name and realm. Pseudonymous sends a name you choose instead (people can still tell two of your sequences share an author), and Private leaves your identity out. If you send a sequence somebody else wrote, or run /gems export on it, EMS names the author and asks you to confirm. A sequence marked do not share stays that way in copies. Your own work goes out without a prompt. If a sequence with modifier variants shared before v2.4.29 reads Modified, its author needs to save and share it again. An import that says Tampered has been changed since its author signed it, or uses something your older version of EMS doesn't understand, so update first. Before v2.5.2 an import, a login or a save could also swap a spell for another one with the same name, which made a sequence you hadn't touched read as changed, so import that one again. Up to v2.5.2 an untouched import could also read as modified simply because importing it counted as a change, which v2.6.0 fixed, and the copies you already have don't need importing again. Sequences built on LazyGrip show the author as unverified, because the site can't sign them. Back: How it works Next: Building sequences"
  },
  {
    "page": "/guide/building-sequences",
    "pageTitle": "Building sequences",
    "section": "The sequence: Guardian Druid S2, Elune's Chosen M+ V7.5",
    "href": "/guide/building-sequences#the-sequence-guardian-druid-s2-elune-s-chosen-m-v7-5",
    "body": "Built by Slowdog Spec Guardian Druid Hero talent Elune's Chosen Content Mythic+ Step function Sequential Reset When you leave combat Steps 13, plus three Key Press lines Exported from GRIP-EMS 2.4.24 on patch 12.1.7, December 4, 2026 Repair check No issues found, health 100 (December 4, 2026) GRIP-EMS import string !EMS1!7VfNjxtZEZ8k4rJoT4ivaFdawoHDspN+r/t9dE7jGdtje+zJZDozmXE2Gr2Part3+sN0t+cjaKQNH5eVuIG4cQCCEBJXhDhw4sAfQA5cVpw5gJCCxAWJ8sc49uJFA0p2L9iXrlevX1X9fvWqqn/ZOM1O14dRbGuCUO62lbVZug95EWVpna56q9Sr59BDaX0vaMHZIMtLsOvnP21EFtIyKs8P1iwJuSVSAJcslCGRAIa4gmvDJPeAu4ai4BnOGedWe1w6WruORLXjMGDVJLNQHwx1HJlqqhLYCIZntRxUnGwGx+enKo5nlivlzePPvWnrcWZUDFVI94JGAd8YQmrg17e2LBQmjwYl+rvWCrP8GGw9z5KfBVke9aJUxZVh2c/y3fmzG5N9ePJ7f/jCP+9d7gyiXqrKYQ4Ha4xZn7saCFDNGQhjwpArjNhTVjGFK5J41As9Y5USrs8FCEGsNFxLjxqxvWh9FN7MzAbGOYnrvd/8/k/7izubLw3j4N/C2qd4KvdHJznaZRgfs5KwMNTWIaAkNUqHzNPM86Tru0RIl0vqC/AdGWrFLQivaV54j9jtFpeHV+IeGiz7SafS3jzap0dBo0IZr0YmS/ea2/tHnagwR/eGUIyo6qj8eAc1JZyVd08gzzG3ivcbJ5M0LJ78ol2UMKgPUzPa3QrGfJeRils5FFDejxLIV2qjPcX3Djq3S5X3oIQUkvO3HqZZX+XJo4cWlH302m2jivKtbxYDiOM7xKeOJBfTxYcmS7QqH11qKZWEXgQLbwghmLw4kOPFy7Qb2TB9laYQR2lv9j4yIC6+fim5rk/Exf2F06jjOZx/ZHHq1FK7X5l6+vH2Fl+bGD14Y3mAzHFd77+w/j9HvbtwmvQpudgaE3c3DQZgnnemwsbYv7+3juF8F2JQBaw18HkH1cXBu9MgsFbcKfpRuECUR2csjvSmzOOP8PjaDDq87ckd8gIFT4qLSw/ujzPn+aV3m6Dy561RXrWVhrh4v2liVRT1KIZadXevWd0Z5NkJpArxCLJhbqCO6R+dwLIiwh2C91Rp6YANjSTSOpxQzzKlMTd5SPG+Ciwsvm+p8aQRwmNcK5cbDcqxvD29DhvZMC2vNUfY9yDOemuNKMV71y+Lp/U+1rWy/5PNU5WnyMpKA4thGWGlXKnhrcryleYomPEJr7dmj8WT1zsIWxRGaGGvAPut6gjB2hjm1him8fIHP16P7Jc/n9XM2IWxdPOHE+nGWLr1x3nd4RsT6fpEujOv+87F/Hu/+9Gc7ubKtdu/ndPeXLn+l3sL8o03b033V/sQD9buIytlZxrBy6uZzeHAXla3Zzf+tqSKz2Db6Kso/fbTdTUphLMuVj2OUrs1aTDvhNiJXmLbXOyQU9tf/NWi7TrYCEN4xWaf3fjwkzXbGPGOhed4bWuQRyfKnHdezBD35tNhodVvz2mmtH64NYjVOeRtOIH4S926mpG7Ob7szepn/9PwcPfFkDHOge/+f9S4KgLowzIEcLIwHkhltW+oYyiWTM0McYjFGCkNCfG1stRBHZNgHBYKkNwPiQmVIUZdEYHv/+DdTx2BV+nDFWH44OHPl5HguqF1KGOARph1ucMcrRwlpPaJS3FsFIJTdBAfpe9YKZAX6TouskEV+OqqCHyMeeRYMKTVZ5o5yLrQXPMwZIwzRZVyfI87fsg97lLihBy08LUl1AXiOZ7l9IrBP/nHXz/1HEAflnj7ytxaCsOfny4jQSgfPwuAUUu0S6yD5Ufi1RQWHMBM4NTFsmOplkS5HqPas34YeqHGcmW1dUW7xC+0tAzKHEeRg3Kjt1mprlfdfrCz0fYP/d5jLh+YrZNOZe7X6yZnxWHS7TyOuthdu91ur/v4NGuppPsg6eI/Put0pjuLbqWtH3cOO+1qbzBa0odJo3J41jmstB9UDpP108pkXtvGzlSr5sPItuc7wyeOM5b8bQuhGsbl9Av72uZ0qPvMuH0efDWIs1Ob9b5WHAX0qBYPU8DHjX5WQHrUeftoX6yy0Rf7jipNv07oKlkV9dFAq8rG5m5z551aJ2gWpg+J2oWT623c2sSvqhwrI+BY9eztfwE= Talent string saved with the sequence CgGADBD3hSPCL9Y9gz68WcKvMAAAAAAAAAAAAgZmxsYmZMziZxMmZZZgZzwoJamZWmZmZmlxMMAAAAAgZsZALbzMYMLDgpAAAAbYmHAYxMYALWAYmBwA All of this comes straight from the import string, so you can check any line in your own editor. ⤢ Slowdog's talent window for this build, December 4, 2026."
  },
  {
    "page": "/guide/building-sequences",
    "pageTitle": "Building sequences",
    "section": "Step by step breakdown",
    "href": "/guide/building-sequences#step-by-step-breakdown",
    "body": "Sequential means one step per press, in order, and back to the top after the last one. ⤢ The Steps tab in GRIP-EMS 2.4.24, two screenshots joined so all 13 steps show at once. Each number on the right counts that step with Key Press added, and the list shows only the first line of step 1. Before any step, these three lines go out first, because they live in Key Press. /cast [mod:shift] Frenzied Regeneration /cast [mod:ctrl] Barkskin /cast [noform:1] Bear Form Hold Shift as you press for Frenzied Regeneration or Ctrl for Barkskin, and the last line puts you in Bear Form if you aren't. The steps have no nomod guard, so the step's own line is still sent underneath. We haven't confirmed whether Frenzied Regeneration uses the global cooldown, and if it does then holding Shift while it's on cooldown stops the lines under it for that press. 1 Pick up a target, Ironfur, Barkskin /targetenemy [noharm][dead] /cast Ironfur /cast [combat] Barkskin The first line only does something when you've got no target, or the one you have is dead or isn't something you can attack, and then it grabs an enemy. The second line casts Ironfur. The third tries Barkskin whenever this step comes round in combat, so the sequence spends it without being asked, and if you'd rather hold it for a particular hit this is the line to delete. 2 Thrash /cast Thrash A bare Thrash with no conditions on it. 3 Maul, then Mangle /castsequence [nochanneling] Maul, Mangle A castsequence that sends Maul until a Maul goes off and then sends Mangle until a Mangle goes off, and round again. Step 12 is the same line, which matters (see below). 4 Lunar Beam /cast Lunar Beam The only place Lunar Beam appears anywhere in the string. 5 Ironfur /cast Ironfur The second of the three Ironfur steps. 6 Thrash /cast Thrash The same line as step 2. 7 Maul /cast [nochanneling] Maul Maul on its own, skipped if you're channeling something. 8 Mangle /cast Mangle Mangle with no conditions on it. 9 Berserk, in combat only /cast [combat] Berserk It has a combat guard, so presses before a pull don't spend it. The string stores this as Berserk's spell, and in Slowdog's editor with the talents above the same line reads Incarnation: Guardian of Ursoc. 10 Ironfur /cast Ironfur The third Ironfur step. 11 Thrash /cast Thrash The same line as steps 2 and 6. 12 Maul, then Mangle /castsequence [nochanneling] Maul, Mangle Identical to step 3, character for character, so the game treats the two as one castsequence. 13 Moonfire /cast Moonfire The only Moonfire in the loop, and after it the next press goes back to step 1."
  },
  {
    "page": "/guide/building-sequences",
    "pageTitle": "Building sequences",
    "section": "How the two castsequence lines behave",
    "href": "/guide/building-sequences#how-the-two-castsequence-lines-behave",
    "body": "Steps 3 and 12 are the same text, so the game treats them as one castsequence with one shared position. It only moves on when the spell whose turn it is actually casts, from anywhere, including the plain Maul on step 7 or one you press on your action bar. Neither line has reset= , so leaving combat doesn't restart them. Dying or finishing the list does."
  },
  {
    "page": "/guide/building-sequences",
    "pageTitle": "Building sequences",
    "section": "The KeyPress field and what it is for",
    "href": "/guide/building-sequences#the-keypress-field-and-what-it-is-for",
    "body": "Key Press is a box of macro lines that goes in front of every step, and Key Release goes on the end. It's where this sequence keeps its modifier spells and Bear Form line, so each is written once. It doesn't save you characters. The 255 limit counts Key Press, the step and Key Release together, and a step that goes over runs without the two boxes. The editor tells you how many steps they fit in, and here all 13 fit. A new sequence starts with /stopmacro [channeling] already in Key Press. This one doesn't have it. ⤢ Key Press and the empty Key Release box for V7.5, with the editor's own count underneath. Whatever you put in Key Press is sent with every press, in combat and out of it, so a spell written there gets tried every single time, and a bare global cooldown spell there that's on cooldown stops your step line from running."
  },
  {
    "page": "/guide/building-sequences",
    "pageTitle": "Building sequences",
    "section": "The reset=target castsequence pattern",
    "href": "/guide/building-sequences#the-reset-target-castsequence-pattern",
    "body": "Some abilities you want once on each new target and not on every pass of the loop, with Hunter's Mark being the usual example, and one way to write that by hand is a castsequence that resets on target change. /castsequence [nochanneling,exists] reset=target Hunter's Mark, null This casts Hunter's Mark, moves on to null (which isn't a spell) and waits there until you change target or die. If the cast fails it tries again next pass. On v2.4.25 or later you don't need to write it by hand, just tick Once per target on the Action step. It works on /cast lines that name one spell. If you're sharing with people on an older version, use the line above. A plain /cast Hunter's Mark in Key Press gets sent with every single press, which is the thing this pattern is there to stop."
  },
  {
    "page": "/guide/building-sequences",
    "pageTitle": "Building sequences",
    "section": "Hierarchical actions and the node editor",
    "href": "/guide/building-sequences#hierarchical-actions-and-the-node-editor",
    "body": "The sequence above is a flat list. The editor can also build a tree from its + Add menu: Step, Action (Interleave), Macro, Loop, Pause, If and Embed. A Loop repeats its blocks (up to 50), a Pause waits, an If picks a branch and an Embed plays another sequence. An If has a True and a False branch and turns them into macro conditions for you, so read the Compiled output pane before you save. v2.5.0 added a few things that help here. Test true and Test false on an If show you either branch in the preview without changing what your key plays, Ctrl+B in a step's text box opens a line builder with fields for the command, target and conditions, and Second window puts another sequence or version beside the one you're editing."
  },
  {
    "page": "/guide/building-sequences",
    "pageTitle": "Building sequences",
    "section": "Charged and empower spells",
    "href": "/guide/building-sequences#charged-and-empower-spells",
    "body": "Empowered spells like Fire Breath charge and release, and your next press can land in the middle. Set Hold While Channeling on the version: Hold cursor keeps the sequence on its step, and Hold + release at max also ends the spell at full rank. More on the Settings page . A [channeling] guard in the step text doesn't do the same job, so use the setting. Known issue: on some clients Release at max ends the spell at the first rank. If your empowered casts end early, set that version back to Hold cursor."
  },
  {
    "page": "/guide/building-sequences",
    "pageTitle": "Building sequences",
    "section": "Or record it instead of typing it",
    "href": "/guide/building-sequences#or-record-it-instead-of-typing-it",
    "body": "/gems record starts the macro recorder, you cast by hand in the order you want, and running it again stops it and offers to make a sequence from what it caught. There's a setting under Recorder that folds back to back casts of one spell into a single step. Treat what comes out as a first draft."
  },
  {
    "page": "/guide/building-sequences",
    "pageTitle": "Building sequences",
    "section": "Before you trust it",
    "href": "/guide/building-sequences#before-you-trust-it",
    "body": "There's no combat log for V7.5 here, so we don't quote damage numbers. Log it yourself and read it against Validating a sequence . ← Back: Features and behavior Next: Coming from GSE →"
  },
  {
    "page": "/guide/from-gse",
    "pageTitle": "Coming from GSE",
    "section": "Getting your sequences into GRIP-EMS",
    "href": "/guide/from-gse#getting-your-sequences-into-grip-ems",
    "body": "GRIP-EMS imports GSE sequences, and there are four ways to do it. Option 1: In-game migration (recommended) With GSE installed and enabled alongside GRIP-EMS, open /gems and click Migrate, or type /gems migrate. It brings your sequences with your changes, your variables, macros and keys (v2.4.28 and later), and a report in chat says what came across and what didn't. Keys you already use in EMS stay as they are, untick Take over my settings if you don't want your GSE click rate and reset settings, and timed pauses really wait now (one click pauses come in switched off). Keys come across for every spec and loadout (both talent groups on Forever since v2.5.0), but action bar buttons are only filled for the spec and loadout you're in, so switch and migrate again to fill the others. We haven't run it ourselves. Option 2: The saved file on your PC (when the data is closed) If GSE is uninstalled, or the game won't let GRIP-EMS read its data (the release notes expect that from patch 12.2), the Migrate button shows you the steps instead: type /reload, open griphub.dev/ems/convert, choose the file it names, copy the string and paste it into /gems import. Option 3: Clipboard import Export from GSE, run /gems import and paste. You get a preview where you can skip, replace or rename each sequence, and one paste can hold several strings (v2.4.28 and later). GSE's own export leaves out sequences that came from its website, so use Option 1 or 2 for those. Option 4: Convert it on LazyGrip first Paste the GSE export into the Convert tool in the Workshop and you get a GRIP-EMS string back, with a short report of what came across and the original author kept on the sequence. No account is needed and nothing you paste is saved. Then run /gems import in game and paste the result. After importing, run /gems repairall . It checks every sequence and fixes most format differences on its own, which beats finding them mid-pull. Some GSE sequences have steps over WoW's 255 character limit. Repair flags them, and you fix it by splitting the step in two. GRIP-EMS stores spells as IDs, so a sequence built on an English client shows up in your language."
  },
  {
    "page": "/guide/from-gse",
    "pageTitle": "Coming from GSE",
    "section": "How advancement actually works",
    "href": "/guide/from-gse#how-advancement-actually-works",
    "body": "GRIP-EMS moves one step per keypress and doesn't wait for the cast to land. If a /cast line has a global cooldown spell that's still on cooldown, the lines under it don't fire and that press comes up empty. A spell off the global cooldown doesn't block, and a line whose conditional is false is skipped. Only one global cooldown spell goes out per press, so a second one lower in the same step is wasted, and Repair warns you about it (Spell never casts). So loop length costs you something. On a 30 step loop it's thirty presses between visits to a step, and a press that came up empty isn't retried. If a defensive has to come around sooner, shorten the loop, move the step earlier or give it a per-step interval."
  },
  {
    "page": "/guide/from-gse",
    "pageTitle": "Coming from GSE",
    "section": "What is different between the two addons",
    "href": "/guide/from-gse#what-is-different-between-the-two-addons",
    "body": "I haven't compared the two feature by feature, so this is what GRIP-EMS has, not what GSE lacks. Keybinds are set inside GRIP-EMS per spec and switch when you do. It has Sequential, Priority, Reverse Priority and Random step functions, a Repair tool that fixes stale spells after a patch, and a Tempo Advisor that recommends a click rate from how you play."
  },
  {
    "page": "/guide/from-gse",
    "pageTitle": "Coming from GSE",
    "section": "Things that trip up switchers specifically",
    "href": "/guide/from-gse#things-that-trip-up-switchers-specifically",
    "body": "Looking for the action bar button The keybind is how you run a sequence: open it in the editor, go to the Keybind tab and press a key. Every sequence also gets a macro named GEMS: plus its name, which you can drag to a bar. Since v2.4.30 that macro casts from the bar, but lines like /castsequence, /startattack, /targetenemy and /run only run from the key set in EMS, so bind a key first. Keybind set but nothing fires Update GRIP-EMS first. Then run /gems health (v2.4.29 and later), which lists keys that run something else or nothing and says what to do about each. An opener that keeps repeating A Sequential sequence loops, so an opener at step 1 comes round every pass. Guard it with something like [nocombat], or turn on Reset on Combat End so each pull starts at step 1. Reverse Priority for finisher steps In GRIP-EMS Reverse Priority gives the last step most of the presses and the front very few, which is rarely what a finisher rotation wants. Rebuild it as Sequential, or use Priority with your most-pressed spells at the front. If you imported a GSE Reverse Priority loop before v2.4.25, import it again. Spell names after a patch Patches rename spells and steps quietly stop working. Run /gems validate after a patch that touches your spec, then /gems repairall. IF blocks whose condition is Lua These import since v2.4.28, but the Lua won't run until you allow it. After importing, a window shows you all the code it brought: read it, because it's someone else's code running inside your game. Allow This Code turns it on and Not Now leaves it off."
  },
  {
    "page": "/guide/from-gse",
    "pageTitle": "Coming from GSE",
    "section": "When it does something odd, start here",
    "href": "/guide/from-gse#when-it-does-something-odd-start-here",
    "body": "Find the symptom that matches. Most of these come from public reports and not our own testing. You pressed the key and nothing happened Check the Keybind tab shows the key you think you set. Then turn GSE off or clear its binding for that key, /reload and try again. Still nothing? Bind a plain letter for one test to see whether it's the sequence or the key. The key makes your character yell the macro name and cast nothing Look in every step for a stray space or line break in front of a spell, which turns the line into chat. If you can't find one, delete the sequence and import the original string again. The import window says it worked and the sequence isn't there, or it refuses the string Make sure you copied the whole string. Sealed exports from gse.tools need v2.4.28 or later. Sequences that came from that website are left out of GSE's in-game export, so use Migrate or the saved-file route for them. Some steps do nothing after the first import Run /gems repairall and read the report first. It flags long steps, stale spells and format differences, and fixes most of them. Don't swap in a spell ID after /cast, a bare number there does nothing. You are playing on a client that is not in English Spell names are what break. An imported sequence should show up in your language, and if it doesn't, run /gems repairall and tell us which one it was. Still stuck after that? The GRIP-EMS Discord at discord.gg/temptingus is where the developer answers, or use the subreddit at r/GRIPEMS if you don't use Discord. Include your version from /gems status and what you did."
  },
  {
    "page": "/guide/from-gse",
    "pageTitle": "Coming from GSE",
    "section": "You do not have to choose permanently",
    "href": "/guide/from-gse#you-do-not-have-to-choose-permanently",
    "body": "You can run both addons at once, so move one spec across first and keep GSE for the rest until you've decided. After moving a sequence, test it again, because the timing can change with the step count or click rate. Building sequences Next: Validating your work"
  },
  {
    "page": "/guide/validating",
    "pageTitle": "Validating your work",
    "section": "Start with the Repair module",
    "href": "/guide/validating#start-with-the-repair-module",
    "body": "Repair is the quickest way to catch problems before they cost you a key. It checks for things like steps over the 255 character limit, renamed spells, missing variables and (since v2.5.0) brackets that don't match and slash commands nothing knows, shows a health score in the editor and fixes most issues in one click. /gems repair <name> Scan and repair a single sequence by name /gems repairall Scan every sequence you own in one pass /gems validate Check all sequences specifically for stale or renamed spells /gems revalidate Re-tags every sequence with current spell IDs, run this after a patch A green score means the sequence is built soundly, not that the order and timing are right for your spec. Only logs tell you that. Run /gems repairall after every patch that touches your spec, because renamed spells can quietly stop working. Watch for two warnings. Spell not learned means your talents don't match what the sequence was written for. Spell never casts means two global cooldown spells share a step, so the lower one never goes off. A proc or form spell written outside its proc or form also gets a warning, which names the spell to write instead."
  },
  {
    "page": "/guide/validating",
    "pageTitle": "Validating your work",
    "section": "Why logs are the proof standard",
    "href": "/guide/validating#why-logs-are-the-proof-standard",
    "body": "A sequence can feel good while your main buff is only up 71% of the fight instead of 94%. Logs show that and your gut doesn't, which matters most on tanks, where gaps only hurt once the content gets hard. Dummies don't move, interrupt or lag you. In real content a press made while you're moving or stunned still advances the sequence and casts nothing."
  },
  {
    "page": "/guide/validating",
    "pageTitle": "Validating your work",
    "section": "The validation framework for any spec",
    "href": "/guide/validating#the-validation-framework-for-any-spec",
    "body": "The targets differ by class but the method doesn't. 1 Identify your two or three most important spells For a tank that's your main defensive buff and damage button, for DPS your top spell and major cooldown. Get the expected casts per minute from Icy Veins or your spec Discord. 2 Enable Advanced Combat Logging before the run Turn on Advanced Combat Logging under System > Network, then type /combatlog. You need both, before you enter the instance. 3 Run at least two sessions at relevant difficulty Use the difficulty you're building for. Two runs tell you whether the numbers hold steady. 4 Upload to Warcraft Logs and pull your cast data At warcraftlogs.com, open your report, click your character, go to Casts and export the CSV. 5 Compare against your targets Divide casts by fight length in minutes. Within 15% of your target is fine, more than 20% under means something is wrong in the structure, and zero means something is blocking the spell. 6 Adjust and rerun Trace the bad number back to the steps (the list below helps), change one thing and run it again."
  },
  {
    "page": "/guide/validating",
    "pageTitle": "Validating your work",
    "section": "Worked example: applying the framework to a real build",
    "href": "/guide/validating#worked-example-applying-the-framework-to-a-real-build",
    "body": "Here's where each spell sits in the Guardian Druid sequence from Building sequences , so you know where to look when a number comes in low. Metric Where it is What it tells you Ironfur uptime Steps 1, 5 and 10 The time between those steps depends on how fast you press, so gaps in the buff are a spacing or pace question first. Thrash casts Steps 2, 6 and 11 All three are plain /cast lines with no conditions. Maul casts Steps 3, 7 and 12 Steps 3 and 12 are castsequence lines that only send Maul when it is Maul's turn, and a Maul that fails leaves them waiting. Lunar Beam casts Step 4 It appears nowhere else, so if it never shows up start with that line and your talents. Barkskin casts Step 1, and Key Press with Ctrl held Step 1 sends it in combat on its own, so expect casts you didn't ask for. Berserk timing Step 9 It only sends in combat, and when it comes up depends on which step you pulled on. With these talents the editor shows it as Incarnation: Guardian of Ursoc. For your own spec, do the same with your two or three biggest spells."
  },
  {
    "page": "/guide/validating",
    "pageTitle": "Validating your work",
    "section": "What bad numbers tell you",
    "href": "/guide/validating#what-bad-numbers-tell-you",
    "body": "A high-priority spell has significantly lower CPM than expected It isn't in enough steps, or it sits below a global cooldown spell that's often on cooldown, which stops that press before it gets there. A maintenance buff shows below 80% uptime Its steps are too far apart for the buff's duration, or a [combat] condition is blocking it. Your major cooldown is firing late or not on pull Reset on Combat End is off so you start mid loop, or early steps lack [combat] and the sequence moves before the pull. Numbers look fine on a dummy but fall apart in keys Movement, stuns and lag. Those presses still advance the sequence and cast nothing. A spell drops to zero casts entirely Check the spell name for typos, any [known:] condition for a talent you don't have and any modifier condition. The editor shows an orange warning on a spell that is actually working Talents and procs can rename a spell in combat. If /gems repair comes back clean and the logs show it casting, ignore the warning."
  },
  {
    "page": "/guide/validating",
    "pageTitle": "Validating your work",
    "section": "Validating a sequence you did not write",
    "href": "/guide/validating#validating-a-sequence-you-did-not-write",
    "body": "Check an imported sequence the same way before you trust it, because it was tested on the author's talents, gear and content, not yours. If the page lists a talent string and yours differs, treat the sequence as a starting point. Slowdog doesn't publish one of his own before two logged runs. Other authors' sequences are only as tested as they say they are. Ready to find a validated sequence to start from? Browse sequences Coming from GSE"
  },
  {
    "page": "/guide/blizzard-and-addons",
    "pageTitle": "Blizzard and addons",
    "section": "The short version",
    "href": "/guide/blizzard-and-addons#the-short-version",
    "body": "We haven't found any ruling from Blizzard on GRIP-EMS, or on any sequencing addon by name. The closest is a December 2019 support reply about GSE , which said one action per keypress is the rule and didn't name any addon as allowed or banned. The rep who wrote it also said they wouldn't ever touch anything that did more than the game's own systems allow, so don't read it as a green light. Players have asked since, including in a long Forever thread that names GRIP-EMS , and we found no Blizzard answer. Nothing on this page says GRIP-EMS is safe, approved or permitted, because nobody with the authority to say that has said it. It's a map of what's written down, and how much risk you're comfortable with is your call."
  },
  {
    "page": "/guide/blizzard-and-addons",
    "pageTitle": "Blizzard and addons",
    "section": "The rule everyone cites: one keypress, one action",
    "href": "/guide/blizzard-and-addons#the-rule-everyone-cites-one-keypress-one-action",
    "body": "In 2008 Blizzard posters wrote that one hardware function equals one action, that you can't use hardware or software to auto-spam a rotation or chain one behind a single key with delays, and that a keyboard repeating an ability while you hold a key isn't permitted either. It's old and it was about macro keyboards, not addons, but it's the plainest thing Blizzard has written and it's what the community goes by. GRIP-EMS advances one step each time you press the key. A step can hold several lines, like any macro, and the game still decides what goes out. Our searches of the addon's code, the last one against v2.8.0, found nothing that clicks a sequence on a timer. There's an experimental hold-to-repeat mode in the code, and it was still switched off and hidden in that version. Sataana's position is that GRIP-EMS isn't a bot because you do the pressing, which is his position and not Blizzard's. A macro keyboard, mouse software or key repeat tool that presses for you falls under the 2008 language no matter which addon you run."
  },
  {
    "page": "/guide/blizzard-and-addons",
    "pageTitle": "Blizzard and addons",
    "section": "What the license agreement says",
    "href": "/guide/blizzard-and-addons#what-the-license-agreement-says",
    "body": "The End User License Agreement (revised March 21, 2024) bans cheats, hacks and bots, and calls a bot unauthorized software that allows automated control of the game. It doesn't name macros or addons, and it doesn't say where customizing ends and automation begins. Our reading is that a sequencer where you make every press is on the human side of that line, and Blizzard hasn't confirmed it."
  },
  {
    "page": "/guide/blizzard-and-addons",
    "pageTitle": "Blizzard and addons",
    "section": "Third-party software is a separate question",
    "href": "/guide/blizzard-and-addons#third-party-software-is-a-separate-question",
    "body": "Blizzard's August 2025 statement on third-party software is about programs that modify the game client or get around its security, with penalties up to permanent account closure. It doesn't mention addons or macros. GRIP-EMS is an ordinary addon in your AddOns folder and doesn't modify the client. The input broadcasting policy bans copying one keypress to several game windows at once. It applies to anyone running more than one account, and it isn't something GRIP-EMS does."
  },
  {
    "page": "/guide/blizzard-and-addons",
    "pageTitle": "Blizzard and addons",
    "section": "What the addon policy actually says",
    "href": "/guide/blizzard-and-addons#what-the-addon-policy-actually-says",
    "body": "The UI Add-On Development Policy says addons must be free, have visible code, not hurt realms or other players, not advertise or ask for donations in game, keep a Teen rating and follow the Terms of Use and EULA. None of it mentions automation or keypresses. It also says Blizzard can disable any addon function whenever it likes, which is the part that matters over time."
  },
  {
    "page": "/guide/blizzard-and-addons",
    "pageTitle": "Blizzard and addons",
    "section": "What Midnight changed",
    "href": "/guide/blizzard-and-addons#what-midnight-changed",
    "body": "With Midnight, Blizzard cut back what addons can know in combat . A lot of combat information can be shown on screen but not read by an addon. For sequences that means a step can use the macro conditionals the game checks itself, and Variables can only answer true or false, never numbers like stacks or time remaining. The article says nothing about macros or sequencers. Blizzard also added its own One-Button Rotation on retail, which tells you nothing about whether a third-party addon may do the same. We found no new macro or combat restriction for sequences in the notes for 12.1.5 or 12.1.7, and GRIP-EMS v2.4.24 loaded and ran on live 12.1.7 when we tried it on December 4. The 12.2.0 test notes tighten a few things around spell alerts and cooldown frames, with no new macro restriction as of December 31."
  },
  {
    "page": "/guide/blizzard-and-addons",
    "pageTitle": "Blizzard and addons",
    "section": "WoW: Forever",
    "href": "/guide/blizzard-and-addons#wow-forever",
    "body": "Forever uses the same restrictions as Midnight, and we found no statement from Blizzard there about sequencers. The details are on the WoW: Forever page ."
  },
  {
    "page": "/guide/blizzard-and-addons",
    "pageTitle": "Blizzard and addons",
    "section": "What nobody can tell you",
    "href": "/guide/blizzard-and-addons#what-nobody-can-tell-you",
    "body": "Nobody can tell you whether Blizzard would ever act against a player for using a sequencer this way, because it isn't written down anywhere we could find, and the people on forums who sound sure either way are giving opinions. If you're going to run a sequencer at all, the most careful way comes to four habits: press the key yourself for every step, use nothing that repeats presses for you, never mirror input to a second client, and only install addons from CurseForge, Wago or WoWInterface. It's slower and more tiring than letting a tool press for you, and it still isn't a guarantee. This site isn't affiliated with Blizzard and can't speak for it."
  },
  {
    "page": "/guide/blizzard-and-addons",
    "pageTitle": "Blizzard and addons",
    "section": "Sources",
    "href": "/guide/blizzard-and-addons#sources",
    "body": "Seeking Blue clarification: key repeating (Blizzard posts, May 2008) Is this a TOU Violation? (Customer Support reply, December 2019) Blizzard End User License Agreement (revised March 21, 2024) Prohibitions on Third-party Software (Blizzard, August 5, 2025) Policy Update for Input Broadcasting Software (Blizzard) UI Add-On Development Policy (Blizzard) Combat Philosophy and Addon Disarmament in Midnight (Blizzard) Patch 12.1.5 API changes and 12.1.7 API changes (Warcraft Wiki) WoW-Forever, Single-Button Assistant? (player thread, September to November 2026)"
  },
  {
    "page": "/guide/wow-forever",
    "pageTitle": "WoW: Forever",
    "section": "What is confirmed",
    "href": "/guide/wow-forever#what-is-confirmed",
    "body": "Yes, it runs. On launch night, November 4, Sataana put a development build (the one after v2.4.22) on a fresh level 1 Mage on the live client, and it loaded with no Lua errors, imported a Fire Mage string as three sequences and still had all three after a UI reload. He hadn't run one of them in a fight, and nobody has told us they've confirmed a sequence plays correctly on Forever, so loading and saving are confirmed and playing isn't. Install the newest release (v2.8.1 as of January 1) the same way you would on retail. It comes with ready sequences for 25 Forever specs, tried in a simulator only, and you choose which ones to add (v2.8.0 fixed the Balance Druid and Protection Warrior ones so they put you in your form or stance, so if you took either from v2.7.0, click Add again). Forever has had its own spell list since v2.4.26 (v2.8.1 added 15 names it was missing, like Evocation and Sniper Shot), and where you know more than one rank of a spell EMS takes the highest one, the way the game does. From v2.5.0 on the spell lists show the rank of each row, and Repair points out a rank you haven't learned yet. Once you have a second talent group, Keybinds for each talent group in the General settings gives each group its own keys. If you're still on v2.4.20 or v2.4.20-hotfix, update, because v2.4.20 stopped with a Lua error at every Forever login (v2.4.21 fixed it). The addon declares interface 16001 , which is what the live 1.60.1 client uses (the newest build we've seen is 71619 from December 22). A 1.60.2 test realm is up with 16002 , which GRIP-EMS doesn't declare yet, so if that goes live before an update the game may mark the addon out of date, and ticking Load out of date AddOns should get you through (that's our reading, not something we've tested)."
  },
  {
    "page": "/guide/wow-forever",
    "pageTitle": "WoW: Forever",
    "section": "How Forever is different",
    "href": "/guide/wow-forever#how-forever-is-different",
    "body": "Forever runs on the retail codebase (per Sataana) while carrying a Classic-style interface number, so don't assume anything that's true on retail or Classic Era is true here. It also has no realms, it uses Rulesets instead, and Blizzard's add-on notes from November 19 say addons now get an empty realm name there. GRIP-EMS uses the realm name to keep each character's records apart, so if a character shows up twice or your per-character data looks wrong, tell Sataana in the GRIP-EMS Discord. Blizzard has been changing Forever's classes every few days since launch. Sequences here are written with spell names, so a renamed or reworked ability can leave a step doing nothing without any error telling you why, and an older sequence is worth checking against your spellbook before you blame the addon."
  },
  {
    "page": "/guide/wow-forever",
    "pageTitle": "WoW: Forever",
    "section": "Saved settings",
    "href": "/guide/wow-forever#saved-settings",
    "body": "During the September beta the game didn't keep addon settings through a reload, which was Blizzard's bug and hit every addon. It was fixed in the beta and saving worked on the live client at launch. It's still the first thing to rule out, so reload once and check that your sequences and keybinds are there before you judge one."
  },
  {
    "page": "/guide/wow-forever",
    "pageTitle": "WoW: Forever",
    "section": "What Blizzard has said about addons on Forever",
    "href": "/guide/wow-forever#what-blizzard-has-said-about-addons-on-forever",
    "body": "Icy Veins reported in September that Forever carries the same addon restrictions retail got with Midnight, and we haven't found anything from Blizzard about Forever that restricts macros or mentions sequencers. That means GRIP-EMS Variables should only be able to answer true or false here, the same as on retail , though nobody has published a test of them on Forever. The wider question of what's allowed is on What Blizzard has said about addons like GRIP-EMS ."
  },
  {
    "page": "/guide/wow-forever",
    "pageTitle": "WoW: Forever",
    "section": "Where this stands",
    "href": "/guide/wow-forever#where-this-stands",
    "body": "Forever sequences have their own page and a filter on Browse. A few community posts are up, and none of them counts as validated until someone confirms it plays correctly from start to finish on Forever and past a UI reload. This page gets updated when that happens."
  }
]
