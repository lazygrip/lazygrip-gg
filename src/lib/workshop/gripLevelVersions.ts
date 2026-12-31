/** One row of "Version per level" (GRIP-EMS v2.5.0): from level `min` on, version `version` runs, once `spell` is known. */
export interface LevelVersion {
  min: number;
  version: number;
  spell?: number;
}

// The highest level EMS accepts in a row (D.LEVEL_VERSION_MAX).
const LEVEL_VERSION_MAX = 999;

function isWholeFrom1(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1;
}

// EMS drops a row that is not whole, and so does this. A row that names a version
// the sequence does not have is dropped as well, as a context override is.
function normalizeLevelVersions(raw: unknown, versionCount = 50): LevelVersion[] {
  if (!raw || typeof raw !== "object") {
    return [];
  }

  const maxVersion = Math.max(1, Math.min(50, Math.floor(Number(versionCount) || 50)));
  const rows: LevelVersion[] = [];

  for (const entry of Object.values(raw as Record<string, unknown>)) {
    if (!entry || typeof entry !== "object") {
      continue;
    }

    const { min, version, spell } = entry as Record<string, unknown>;
    if (!isWholeFrom1(min) || min > LEVEL_VERSION_MAX || !isWholeFrom1(version) || version > maxVersion) {
      continue;
    }
    if (spell !== undefined && spell !== null && !isWholeFrom1(spell)) {
      continue;
    }

    rows.push(isWholeFrom1(spell) ? { min, version, spell } : { min, version });
  }

  return rows;
}

function exportLevelVersions(levelVersions: unknown, versionCount?: number): LevelVersion[] | null {
  const rows = normalizeLevelVersions(levelVersions, versionCount);
  return rows.length ? rows : null;
}

function adjustLevelVersionsAfterVersionDelete(levelVersions: unknown, deletedIndex: number): LevelVersion[] {
  return normalizeLevelVersions(levelVersions)
    .filter(row => row.version !== deletedIndex)
    .map(row => row.version > deletedIndex ? { ...row, version: row.version - 1 } : row);
}

/** The rows in one line, for example "from level 10: Leveling, from level 40: Version 2". Empty when there are none. */
function summarizeLevelVersions(levelVersions: unknown, versionNames: string[]): string {
  return normalizeLevelVersions(levelVersions, versionNames.length)
    .map(({ min, version, spell }) =>
      `from level ${min}${spell ? `, once spell ${spell} is known` : ""}: ${versionNames[version - 1] || `Version ${version}`}`)
    .join(", ");
}

export {
  LEVEL_VERSION_MAX,
  normalizeLevelVersions,
  exportLevelVersions,
  adjustLevelVersionsAfterVersionDelete,
  summarizeLevelVersions
};
