// The builder saves nothing: a refresh or a closed tab empties it. These decide
// when there is something worth asking about first.

interface Block { type: string; macro?: string; name?: string; label?: string; variable?: string; sequence?: string; children?: Block[]; then?: Block[]; else?: Block[] }

export const LOSE_WORK = "Leave the builder? Your build is only held until you refresh or close this tab, so copy it first if you want to keep it."

// Everything but the ids, which differ between two otherwise identical models.
export function fingerprint(model: unknown): string {
  return JSON.stringify(model, (key, value) => (key === 'id' ? undefined : value))
}

export function blockHasContent(block: Block): boolean {
  if (block.type === 'action') return Boolean(block.macro?.trim() || block.name?.trim() || block.label?.trim())
  if (block.type === 'loop') return Boolean(block.children?.length)
  if (block.type === 'if') return Boolean(block.variable?.trim() || block.then?.length || block.else?.length)
  if (block.type === 'embed') return Boolean(block.sequence?.trim())
  return false
}

export function okToDelete(hasContent: boolean, what: string): boolean {
  return !hasContent || window.confirm(`Delete ${what}? There's no undo.`)
}

// Is there a step with something typed in it, at any depth?
export function hasTypedStep(blocks: Block[]): boolean {
  return blocks.some(b => (b.type === 'action' && Boolean(b.macro?.trim()))
    || hasTypedStep(b.children || []) || hasTypedStep(b.then || []) || hasTypedStep(b.else || []))
}

// Whether a click on a link should ask first: a plain left click on a link that
// replaces this page with another page of the site. Other sites are left to the
// browser's own leave warning, so nobody is asked twice.
export function leavesBuilder(click: { button: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean; defaultPrevented: boolean }, link: { href: string; target: string; download: boolean }, here: string): boolean {
  if (click.defaultPrevented || click.button !== 0 || click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return false
  if (link.target === '_blank' || link.download) return false
  const to = new URL(link.href, here)
  const from = new URL(here)
  if (to.origin !== from.origin) return false
  return to.pathname !== from.pathname || to.search !== from.search
}
