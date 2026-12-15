#!/usr/bin/env node
// Regenerates one spell catalog JSON in src/lib/data/ from the Lua catalog beside it.
//
// The JSON is the candidate the catalog loader tries FIRST, ahead of the Lua, so
// refreshing the Lua on its own changes nothing at runtime -- the stale JSON beside
// it still wins. Both files have to move together, and this script is what makes
// that a single step instead of a thing to remember.
//
// The site carries two catalogs, and npm run generate:spell-catalog runs this
// script once for each:
//   CrossClassSpellCatalog.lua         -> spell-catalog.json          (retail)
//   CrossClassSpellCatalogForever.lua  -> spell-catalog-forever.json  (WoW Forever)
//
// Each Lua is a byte copy of the addon's own file of the same name in ems/Data/,
// which tools/regen_spell_catalog.py generates. Nothing here re-derives spell
// data; this only reshapes what that file already says, using the same parser the
// site itself uses so the JSON cannot disagree with the Lua about what a block
// means.
//
// Usage:
//   npm run generate:spell-catalog
//   node scripts/generate-spell-catalog-json.js <source .lua name> <output .json name>
//   (commit each updated JSON with the .lua it came from)
const fs = require('fs')
const path = require('path')

const { parseLuaCatalog } = require('../src/lib/workshop/scripts/parseSpellCatalogLua')

const ROOT = path.join(__dirname, '..')
const DATA_DIR = path.join(ROOT, 'src', 'lib', 'data')

function main() {
  const [SOURCE_NAME, OUT_NAME] = process.argv.slice(2)
  // Plain file names only: both files live in src/lib/data/, and a path here
  // would let one run write outside it.
  if (!SOURCE_NAME || !OUT_NAME || SOURCE_NAME !== path.basename(SOURCE_NAME) || OUT_NAME !== path.basename(OUT_NAME)) {
    console.error('Usage: node scripts/generate-spell-catalog-json.js <source .lua name> <output .json name>')
    console.error('Both are plain file names in src/lib/data/.')
    process.exitCode = 2
    return
  }
  const IN_FILE = path.join(DATA_DIR, SOURCE_NAME)
  const OUT_FILE = path.join(DATA_DIR, OUT_NAME)

  if (!fs.existsSync(IN_FILE)) {
    console.error(`ERROR: source catalog not found at ${IN_FILE}`)
    process.exitCode = 1
    return
  }

  const source = fs.readFileSync(IN_FILE, 'utf8')
  const { version, spells, byClass } = parseLuaCatalog(source)

  // A parse that yields nothing is a broken catalog, not an empty one. Writing it
  // would replace a working index with {} and the failure would only surface later
  // as spells silently not resolving.
  const spellCount = Object.keys(spells).length
  if (!spellCount) {
    console.error('ERROR: parsed zero spells -- refusing to overwrite the JSON')
    process.exitCode = 3
    return
  }
  if (!version) {
    console.error('ERROR: no "-- Patch:" line found -- refusing to write an unversioned catalog')
    process.exitCode = 3
    return
  }

  // Key order and names match the file this replaces; the loader reads these
  // names and a new schema would be a silent break.
  const payload = {
    version,
    source: SOURCE_NAME,
    generatedAt: new Date().toISOString(),
    spellCount,
    spells,
    byClass
  }

  fs.writeFileSync(OUT_FILE, `${JSON.stringify(payload, null, 2)}\n`, 'utf8')

  const classCount = Object.keys(byClass).length
  console.log(`version     ${version}`)
  console.log(`spellCount  ${spellCount}`)
  console.log(`classes     ${classCount}`)
  console.log(`wrote       ${path.relative(ROOT, OUT_FILE)}`)
}

main()
