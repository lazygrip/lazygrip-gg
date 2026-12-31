import { describe, expect, it } from 'vitest'
import { WOW_CLASSES } from './wow-data'

// The hero talents each spec can pick in the game, by spec id. Read from build 12.1.7.71586: the
// selection nodes (TraitNode, Type 3) that a visibility condition (TraitCond, SpecSetID) opens for the
// spec, through TraitNodeXTraitCond, TraitNodeGroupXTraitCond, SpecSetMember, TraitNodeXTraitNodeEntry
// and TraitNodeEntry, with the names of TraitSubTree.
const GAME: Record<number, string[]> = {
  62: ['Spellslinger', 'Sunfury'],
  63: ['Frostfire', 'Sunfury'],
  64: ['Frostfire', 'Spellslinger'],
  65: ['Herald of the Sun', 'Lightsmith'],
  66: ['Lightsmith', 'Templar'],
  70: ['Herald of the Sun', 'Templar'],
  71: ['Colossus', 'Slayer'],
  72: ['Mountain Thane', 'Slayer'],
  73: ['Colossus', 'Mountain Thane'],
  102: ["Elune's Chosen", 'Keeper of the Grove'],
  103: ['Druid of the Claw', 'Wildstalker'],
  104: ['Druid of the Claw', "Elune's Chosen"],
  105: ['Keeper of the Grove', 'Wildstalker'],
  250: ['Deathbringer', "San'layn"],
  251: ['Deathbringer', 'Rider of the Apocalypse'],
  252: ['Rider of the Apocalypse', "San'layn"],
  253: ['Dark Ranger', 'Pack Leader'],
  254: ['Dark Ranger', 'Sentinel'],
  255: ['Pack Leader', 'Sentinel'],
  256: ['Oracle', 'Voidweaver'],
  257: ['Archon', 'Oracle'],
  258: ['Archon', 'Voidweaver'],
  259: ['Deathstalker', 'Fatebound'],
  260: ['Fatebound', 'Trickster'],
  261: ['Deathstalker', 'Trickster'],
  262: ['Farseer', 'Stormbringer'],
  263: ['Stormbringer', 'Totemic'],
  264: ['Farseer', 'Totemic'],
  265: ['Hellcaller', 'Soul Harvester'],
  266: ['Diabolist', 'Soul Harvester'],
  267: ['Diabolist', 'Hellcaller'],
  268: ['Master of Harmony', 'Shado-Pan'],
  269: ['Conduit of the Celestials', 'Shado-Pan'],
  270: ['Conduit of the Celestials', 'Master of Harmony'],
  577: ['Aldrachi Reaver', 'Fel-Scarred'],
  581: ['Aldrachi Reaver', 'Annihilator'],
  1467: ['Flameshaper', 'Scalecommander'],
  1468: ['Chronowarden', 'Flameshaper'],
  1473: ['Chronowarden', 'Scalecommander'],
  1480: ['Annihilator', 'Void-Scarred'],
}

const specs = WOW_CLASSES.flatMap(c => c.specs.map(s => ({ ...s, label: `${s.id} ${s.name} ${c.name}` })))

describe('the hero talents of every spec', () => {
  it('covers the same specs as the game', () => {
    const byNumber = (a: number, b: number) => a - b
    expect(specs.map(s => s.id).sort(byNumber)).toEqual(Object.keys(GAME).map(Number).sort(byNumber))
  })

  it.each(specs)('$label', ({ id, heroTalents }) => {
    expect([...heroTalents].sort()).toEqual([...(GAME[id] ?? [])].sort())
  })
})
