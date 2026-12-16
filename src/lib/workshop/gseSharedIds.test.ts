import { describe, expect, it } from "vitest";

import { decodeGSEExport, encodeGSEExport } from "./gseDecoder";
import { convertDecodedGseToGripExport } from "./absoluteUnitOfANonIssue";
import { decodeEMSPayload } from "./emsEncoder";
import {
  formatMacroForGripExport,
  getSpellIdByName,
  getSpellName,
  translateSpellTokensKeepingIds,
  type CatalogFlavour
} from "./spellCatalog";

// The GSE conversion has no carrier beside its text: the export sees only the
// string. The export keeps a name that more than one id carries plain, so on a
// line the export tags, a GSE id of such a name has to stay a {spell:N} token
// to leave as that id. On any other line, such as #showtooltip, the export
// leaves the text alone and GRIP-EMS does not turn a token into a name there,
// so a token shows its name. An id of a name with one id shows its name, which
// the export turns back into that id.

interface Fixture {
  flavour: CatalogFlavour;
  // A name that more than one id carries, an id of it that the name index does
  // not hold, and the id the name index holds.
  shared: string;
  sharedOther: number;
  sharedIndex: number;
  // A name that exactly one id carries.
  single: string;
}

const FIXTURES: Fixture[] = [
  { flavour: "retail", shared: "Blackout Kick", sharedOther: 100784, sharedIndex: 205523, single: "Tiger Palm" },
  { flavour: "forever", shared: "Fireball", sharedOther: 8400, sharedIndex: 25306, single: "Blink" }
];

// A GSE sequence whose one action is a spell block, converted to a GRIP-EMS
// export, as the import page does. It gives the macro text of that action.
// A sequence saved on WoW Forever carries a Forever TOC, which makes the GSE
// conversion read it with the Forever catalog. One with no TOC reads as retail.
function gseSpellBlockExport(spell: string, flavour: CatalogFlavour = "retail"): string {
  const toc = flavour === "forever" ? { TOC: 16001 } : {};
  const code = encodeGSEExport({
    Sequences: {
      Block: {
        MetaData: { Name: "Block", ClassID: 10, SpecID: 268, Default: 1, ...toc },
        Versions: { "1": { Actions: [{ Type: "Action", spell }], StepFunction: "Sequential" } }
      }
    }
  });
  const payload = decodeEMSPayload(convertDecodedGseToGripExport(decodeGSEExport(code)).export) as any;
  return JSON.stringify(payload.sequence.versions[0].actions);
}

describe.each(FIXTURES)("$flavour: GSE conversion of a shared spell name", fixture => {
  const { flavour, shared, sharedOther, sharedIndex, single } = fixture;
  const singleId = () => getSpellIdByName(single, flavour) as number;

  it("fixture premise: both shared ids carry the name, and the index holds the one this file says", () => {
    expect(getSpellName(sharedOther, flavour)).toBe(shared);
    expect(getSpellName(sharedIndex, flavour)).toBe(shared);
    expect(getSpellIdByName(shared, flavour)).toBe(sharedIndex);
    expect(getSpellName(singleId(), flavour)).toBe(single);
  });

  it("a token of the shared name on a /cast line stays a token and exports as that id", () => {
    for (const spellId of [sharedOther, sharedIndex]) {
      const decoded = translateSpellTokensKeepingIds(`/cast {spell:${spellId}}`, flavour);
      expect(decoded).toBe(`/cast {spell:${spellId}}`);
      expect(formatMacroForGripExport(decoded, flavour)).toBe(`/cast {spell:${spellId}}`);
    }
  });

  it("a bare id of the shared name on a /cast line becomes a token and exports as that id", () => {
    for (const spellId of [sharedOther, sharedIndex]) {
      const decoded = translateSpellTokensKeepingIds(`/cast ${spellId}`, flavour);
      expect(decoded).toBe(`/cast {spell:${spellId}}`);
      expect(formatMacroForGripExport(decoded, flavour)).toBe(`/cast {spell:${spellId}}`);
    }
  });

  it("a token of the shared name after #showtooltip shows the name, and the export leaves that line as it is", () => {
    for (const spellId of [sharedOther, sharedIndex]) {
      const decoded = translateSpellTokensKeepingIds(`#showtooltip {spell:${spellId}}\n/cast {spell:${spellId}}`, flavour);
      expect(decoded).toBe(`#showtooltip ${shared}\n/cast {spell:${spellId}}`);
      expect(formatMacroForGripExport(decoded, flavour)).toBe(decoded);
    }
  });

  it("a token and a bare id of a one-id name show the name and export as that id", () => {
    for (const text of [`/cast {spell:${singleId()}}`, `/cast ${singleId()}`]) {
      const decoded = translateSpellTokensKeepingIds(text, flavour);
      expect(decoded).toBe(`/cast ${single}`);
      expect(formatMacroForGripExport(decoded, flavour)).toBe(`/cast {spell:${singleId()}}`);
    }
  });
});

// A GSE sequence is read with the retail catalog unless its TOC says it was
// saved on WoW Forever, so the Forever spell blocks carry a Forever TOC.
describe.each(FIXTURES)("$flavour: GSE spell block", fixture => {
  const { flavour, shared, sharedOther, sharedIndex, single } = fixture;

  it("a spell block with a shared id, as a token or as a bare id, exports that id", () => {
    for (const spellId of [sharedOther, sharedIndex]) {
      expect(getSpellName(spellId, flavour)).toBe(shared);
      for (const spell of [`{spell:${spellId}}`, String(spellId)]) {
        expect(gseSpellBlockExport(spell, flavour))
          .toBe(JSON.stringify([{ type: "action", macro: `/cast {spell:${spellId}}` }]));
      }
    }
  });

  it("a spell block with a one-id spell exports that id", () => {
    const singleId = getSpellIdByName(single, flavour) as number;
    for (const spell of [`{spell:${singleId}}`, String(singleId)]) {
      expect(gseSpellBlockExport(spell, flavour))
        .toBe(JSON.stringify([{ type: "action", macro: `/cast {spell:${singleId}}` }]));
    }
  });
});
