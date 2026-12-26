import { decodeCborExport } from "./serialization";
import { normalizeDecodedEMS } from "./emsDecoder";
import { normalizeDecodedGSE } from "./gseDecoder";
import type { DecodeResult, ForgeAttribution, ForgeCollection, ForgeEnvelope } from "./types";

export const FORGE_FORMAT_VERSION = 2;

// Decode a GRIP Forge export (!FRG1!). The envelope wraps a COLLECTION payload
// with a forge attribution block:
//   { type: "FORGE_EXPORT", formatVersion, forge: { author, ... }, payload }
// The payload of version 1 holds GSE-format sequences:
//   { type: "COLLECTION", payload: { Sequences } }
// The payload of version 2 is what a !GRIP1! collection holds:
//   { format: "GRIP-EMS", type: "COLLECTION", sequences, ... }
// Mirrors GRIP-EMS Serialization.Decode + LegacyImport.ValidateForgeEnvelope,
// which tells the two apart by the payload. The addon stops there. This also
// refuses a payload that does not belong to the version the envelope names.
export function decodeForgeExport(input: unknown): ForgeEnvelope {
  const decoded = decodeCborExport(input, "FRG1") as Record<string, any> | null;

  if (!decoded || typeof decoded !== "object" || decoded.type !== "FORGE_EXPORT") {
    throw new Error("This is not a GRIP Forge export (missing FORGE_EXPORT envelope).");
  }

  const formatVersion = Number(decoded.formatVersion) || 0;
  if (formatVersion > FORGE_FORMAT_VERSION) {
    throw new Error(
      `Forge export format v${decoded.formatVersion} is newer than this tool supports.`
    );
  }

  const forge = decoded.forge as ForgeAttribution | undefined;
  if (!forge || typeof forge !== "object" || !String(forge.author || "").trim()) {
    throw new Error("Forge export is missing required attribution (forge.author).");
  }

  const collection = decoded.payload as ForgeCollection | undefined;
  const native = collection?.format === "GRIP-EMS";
  if (!collection || typeof collection !== "object" || (!native && collection.type !== "COLLECTION")) {
    throw new Error("Forge export payload is not a COLLECTION.");
  }

  // An envelope without a version is as old as version 1.
  const namedVersion = formatVersion >= 2 ? 2 : 1;
  const payloadVersion = native ? 2 : 1;
  if (namedVersion !== payloadVersion) {
    throw new Error(
      `This Forge export says it is version ${namedVersion}, but its contents are version ${payloadVersion}. Export it again from GRIP Forge and paste the new string.`
    );
  }

  return { forge, collection, native };
}

// Decode a Forge export for the inspect/decode UI. The sequences of a native
// payload come in the shape of a !GRIP1! export, the older ones in the GSE shape.
export function decodeForgeForInspect(input: unknown): DecodeResult {
  const { forge, collection, native } = decodeForgeExport(input);
  const decoded = native ? normalizeDecodedEMS(collection) : normalizeDecodedGSE(collection);
  const exportMeta = decoded.meta.exportMeta || {};
  // Only a native payload has an envelope of its own: the client and the addon version that wrote it.
  const envelope = decoded.meta.envelope || {};

  return {
    ...decoded,
    meta: {
      ...decoded.meta,
      format: "FRG1",
      forge,
      exportMeta: {
        ...exportMeta,
        author: String(forge.author || "").trim(),
        description: String(forge.notes || "").trim() || (native ? exportMeta.description : ""),
        talentString: String(forge.talentString || "").trim() || (native && exportMeta.talentString) || null,
        url: native ? exportMeta.url : ""
      },
      // addonVersion is the version of GRIP-EMS: the post form and the Discord card
      // show it as that. The tool and its version stay in `forge`.
      envelope: {
        ...envelope,
        exportedAt: forge.exportedAt || envelope.exportedAt || null,
        wowPatch: envelope.wowPatch || null,
        wowBuild: envelope.wowBuild || null,
        addonVersion: envelope.addonVersion || null
      },
      specId: Number(forge.specID || forge.specId) || decoded.meta?.specId || null
    }
  };
}
