import { WOW_CLASSES } from "@/lib/wow-data";

// The settings of a sequence that name a version by its number: the version per spec
// (specVersions in GRIP-EMS, a map from a specialization id to a version) and the default version.

// A row that names a version the sequence does not have is dropped, as a context override is.
function normalizeSpecVersions(raw: unknown, versionCount = 50): Record<string, number> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {};
  }

  const map: Record<string, number> = {};
  for (const [specId, value] of Object.entries(raw)) {
    // EMS reads a number given as text too.
    const version = typeof value === "number" || typeof value === "string" ? Number(value) : 0;
    if (/^[1-9]\d*$/.test(specId) && Number.isInteger(version) && version >= 1 && version <= versionCount) {
      map[specId] = version;
    }
  }
  return map;
}

// EMS looks a spec up by its number and never by text, so the export needs a Map: the keys of a plain object are text.
function exportSpecVersions(specVersions: unknown, versionCount?: number): Map<number, number> | null {
  const rows = Object.entries(normalizeSpecVersions(specVersions, versionCount));
  return rows.length ? new Map(rows.map(([specId, version]) => [Number(specId), version])) : null;
}

function adjustSpecVersionsAfterVersionDelete(specVersions: unknown, deletedIndex: number): Record<string, number> {
  return Object.fromEntries(
    Object.entries(normalizeSpecVersions(specVersions))
      .filter(([, version]) => version !== deletedIndex)
      .map(([specId, version]) => [specId, version > deletedIndex ? version - 1 : version])
  );
}

/** The map in one line, for example "Feral: Raid, Guardian: Version 2". Empty when it holds nothing. */
function summarizeSpecVersions(specVersions: unknown, versionNames: string[]): string {
  const specs = WOW_CLASSES.flatMap(wowClass => wowClass.specs);
  return Object.entries(normalizeSpecVersions(specVersions, versionNames.length))
    .map(([specId, version]) =>
      `${specs.find(spec => spec.id === Number(specId))?.name || `spec ${specId}`}: ${versionNames[version - 1] || `Version ${version}`}`)
    .join(", ");
}

/** The default version once version `deletedIndex` is gone: the same version, or the first one when the default itself went. */
function defaultVersionAfterVersionDelete(defaultVersion: number, deletedIndex: number): number {
  if (defaultVersion === deletedIndex) {
    return 1;
  }
  return defaultVersion > deletedIndex ? defaultVersion - 1 : defaultVersion;
}

export {
  normalizeSpecVersions,
  exportSpecVersions,
  adjustSpecVersionsAfterVersionDelete,
  summarizeSpecVersions,
  defaultVersionAfterVersionDelete
};
