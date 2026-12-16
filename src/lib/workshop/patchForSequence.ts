// The patch a builder sequence is edited with: its own patch, which an import
// keeps when a collection mixes clients and that patch differs from the model's,
// else the model's. The build page passes it to the spell autocomplete and the
// Use Spell IDs conversions, so they use the same catalog the export uses for
// that sequence. This module has no server imports, so the page can load it.
export function patchForSequence(
  sequence: { wowPatch?: string } | null | undefined,
  modelPatch: string | null | undefined
): string {
  return String(sequence?.wowPatch || "").trim() || String(modelPatch || "").trim();
}
