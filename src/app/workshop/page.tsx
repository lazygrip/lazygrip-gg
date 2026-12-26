'use client'
import { Search, Wrench, ExternalLink, ArrowLeftRight, ShieldCheck } from 'lucide-react'
import Card from '@/components/ui/Card'

// THERE IS NOTHING TO LOAD ON THIS PAGE, AND THE GATE THAT SAID OTHERWISE COST
// THE PAGE ITS SERVER HTML.
//
// This started as `useState(true)` plus `useEffect(() => setLoading(false), [])`,
// which returns the word "Loading..." for the whole first render -- including the
// render that happens on the server. Measured against production on 2026-09-17:
// GET https://lazygrip.net/workshop returned a body whose only content between
// the header and the footer was "Loading...". Every tool card, every addon card
// and all the descriptive copy reached a crawler as nothing at all, on a page
// linked from the main nav of an SEO-sensitive site.
//
// Nothing here is async and nothing here touches a browser API, so the gate was
// gating on nothing. Removed: the content now renders on the server and the page
// no longer flashes a spinner before showing static markup.
export default function WorkshopPage() {
  return (
    <div style={{ maxWidth: 900, margin: '0 auto', padding: '48px 24px' }}>

      {/* Page header — same layered-glow badge anchor as the guide and homepage headers,
          and a sharper headline than the old generic "Workshop Tools" label. */}
      <div style={{ marginBottom: 48 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 16 }}>
          <div style={{ position: 'relative', width: 44, height: 44, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div aria-hidden style={{ position: 'absolute', width: 84, height: 84, borderRadius: '50%', background: 'radial-gradient(circle, var(--accent-subtle) 0%, transparent 70%)' }} />
            <div style={{ position: 'relative', width: 44, height: 44, borderRadius: 12, background: 'var(--accent-subtle)', border: '0.5px solid rgba(29,158,117,0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Wrench size={19} style={{ color: 'var(--accent)' }} />
            </div>
          </div>
          <div>
            <p style={{ fontSize: 'var(--text-xs)', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--accent)', marginBottom: 4 }}>
              Workshop
            </p>
            <h1 style={{ fontSize: 28, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
              Everything, in the browser.
            </h1>
          </div>
        </div>
        <p style={{ fontSize: 'var(--text-base)', color: 'var(--text-secondary)', lineHeight: 1.6, maxWidth: 540 }}>
          Build, decode, convert, and export sequences without ever opening the addon. Browser-based tools and in-game addons built for the GRIP-EMS community, integrated on LazyGrip by Slowdog.
        </p>
      </div>

      {/* Browser tools section */}
      <div style={{ marginBottom: 48 }}>
        <p style={{ fontSize: 'var(--text-xs)', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 16 }}>
          Macro Export Tools
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
          <ToolCard
            href="/workshop/convert"
            eyebrow="Switch"
            title="Convert from GSE"
            description="Paste a GSE export and get a GRIP-EMS string back, with the original author kept on it. No account needed."
            icon={<ArrowLeftRight size={20} />}
            cta="Open converter"
          />
          <ToolCard
            href="/workshop/check"
            eyebrow="Check"
            title="Check a Macro"
            description="Paste macro lines or a !EMS1! or GSE export and see what cannot work before you play it, like a step over 255 characters or a spell that belongs to another class."
            icon={<ShieldCheck size={20} />}
            cta="Open checker"
          />
          <ToolCard
            href="/workshop/decode"
            eyebrow="Inspect"
            title="Decode Export"
            description="View loops, actions, steps, and talent builds from !EMS1!, !GRIP1!, or GSE export strings."
            icon={<Search size={20} />}
            cta="Open decoder"
          />
          <ToolCard
            href="/workshop/build"
            eyebrow="Create"
            title="Build Sequence"
            description="Build collections with multiple sequences, versions, loops, If branches, and reset conditions. Import any export to edit."
            icon={<Wrench size={20} />}
            cta="Open builder"
          />
        </div>
      </div>

      {/* In-game addons section */}
      <div>
        <p style={{ fontSize: 'var(--text-xs)', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 8 }}>
          In-Game Addons
        </p>
        <p style={{ fontSize: 'var(--text-base)', color: 'var(--text-secondary)', lineHeight: 1.6, maxWidth: 540, marginBottom: 16 }}>
          Optional companion addons built by the GRIP-EMS community. GRIP-EMS works fully without any of these.
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
          <AddonCard
            href="https://www.curseforge.com/wow/addons/grip-ems-modern-ui"
            eyebrow="UI Reskin"
            title="GRIP-EMS Modern UI"
            description="A 3-column UI reskin for GRIP-EMS with sidebar navigation, a config sidebar, and an Ability Preview footer. Fully optional, GRIP-EMS works without it."
            requires="Requires GRIP-EMS v2.2.0 or newer"
            icon={<ExternalLink size={20} />}
            cta="View on CurseForge"
          />
          <AddonCard
            href="https://www.curseforge.com/wow/addons/grip-ems-wow-default-ui"
            eyebrow="UI Shell"
            title="GRIP-EMS Wow Default UI"
            description="A standalone shell that gives the sequence editor a cleaner, native Blizzard-style look with improved layout behavior. Retail only, and its CurseForge page lists game versions up to 12.1.0 with no WoW Forever build. Fully optional, GRIP-EMS works without it."
            requires="Requires GRIP-EMS, WoW Retail"
            icon={<ExternalLink size={20} />}
            cta="View on CurseForge"
          />
          <AddonCard
            href="https://www.curseforge.com/wow/addons/grip-ems-dynamic-theme"
            eyebrow="Theme"
            title="GRIP-EMS Dynamic Theme"
            description="Recolors the GRIP-EMS window to match your UI without changing how the addon works. Retail only, and its CurseForge page lists game versions up to 12.1.0 with no WoW Forever build. Fully optional, GRIP-EMS works without it."
            requires="Requires GRIP-EMS v2.0 or newer, WoW Retail"
            icon={<ExternalLink size={20} />}
            cta="View on CurseForge"
          />
          <AddonCard
            href="https://www.curseforge.com/wow/addons/grip-ems-actionbutton-override"
            eyebrow="Action Bars"
            title="GRIP-EMS Actionbutton Override"
            description="Adds action bar override and drag-and-drop keybinding for GRIP-EMS sequences, on Retail and on WoW Forever. Fully optional, GRIP-EMS works without it."
            requires="Requires GRIP-EMS"
            icon={<ExternalLink size={20} />}
            cta="View on CurseForge"
          />
          <AddonCard
            href="https://www.curseforge.com/wow/addons/grip-ems-k-i-s-s"
            eyebrow="Onboarding"
            title="GRIP-EMS K.I.S.S."
            description="A guided three-step wizard for newcomers: pick a sequence, bind a key, test it. Fully optional, GRIP-EMS works without it."
            requires="Requires GRIP-EMS, WoW Retail 12.1+"
            icon={<ExternalLink size={20} />}
            cta="View on CurseForge"
          />
        </div>
        <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginTop: 16 }}>
          New community addons show up here as they're built. See the full, live list on{' '}
          <a
            href="https://www.curseforge.com/wow/addons/grip-enhanced-macro-sequencer/relations/dependents?pageSize=20&page=1"
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: 'var(--accent)' }}
          >
            CurseForge
          </a>.
        </p>
      </div>

    </div>
  )
}

function ToolCard({
  href, eyebrow, title, description, icon, cta,
}: {
  href: string
  eyebrow: string
  title: string
  description: string
  icon: React.ReactNode
  cta: string
}) {
  return (
    <Card href={href} hoverColor="var(--border-strong)" padding="lg">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, height: '100%' }}>
        <div style={{
          width: 40, height: 40, borderRadius: 'var(--radius-md)',
          background: 'var(--bg-tertiary)', color: 'var(--accent)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
        }}>
          {icon}
        </div>
        <div>
          <p style={{ fontSize: 'var(--text-xs)', fontWeight: 600, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 4 }}>
            {eyebrow}
          </p>
          <h2 style={{ fontSize: 'var(--text-base)', fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6, letterSpacing: '-0.01em' }}>
            {title}
          </h2>
          <p style={{ fontSize: 'var(--text-base)', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            {description}
          </p>
        </div>
        <div style={{ marginTop: 'auto', paddingTop: 8 }}>
          <span style={{ fontSize: 'var(--text-sm)', fontWeight: 500, color: 'var(--accent)' }}>{cta} →</span>
        </div>
      </div>
    </Card>
  )
}

function AddonCard({
  href, eyebrow, title, description, requires, icon, cta,
}: {
  href: string
  eyebrow: string
  title: string
  description: string
  requires: string
  icon: React.ReactNode
  cta: string
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      style={{ textDecoration: 'none', maxWidth: 340, display: 'block' }}
    >
      <Card hoverColor="var(--border-strong)" padding="lg">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{
            width: 40, height: 40, borderRadius: 'var(--radius-md)',
            background: 'var(--bg-tertiary)', color: 'var(--accent)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
          }}>
            {icon}
          </div>
          <div>
            <p style={{ fontSize: 'var(--text-xs)', fontWeight: 600, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 4 }}>
              {eyebrow}
            </p>
            <h2 style={{ fontSize: 'var(--text-base)', fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6, letterSpacing: '-0.01em' }}>
              {title}
            </h2>
            <p style={{ fontSize: 'var(--text-base)', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
              {description}
            </p>
          </div>
          <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginTop: 4 }}>
            {requires}
          </p>
          <div style={{ marginTop: 'auto', paddingTop: 4 }}>
            <span style={{ fontSize: 'var(--text-sm)', fontWeight: 500, color: 'var(--accent)' }}>{cta} →</span>
          </div>
        </div>
      </Card>
    </a>
  )
}
