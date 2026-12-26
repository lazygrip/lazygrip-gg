// A checker link carries what was pasted in the part of the address after the #,
// which a browser never sends to any server. So a link can be pasted into a help
// thread and the person who opens it sees the same check, with nothing stored
// anywhere and no database.

export type ShareFlavour = "retail" | "forever";

// Past this the link gets too long to paste into a chat message and some apps cut
// it short, so the page says so instead of giving a link that will not open.
export const MAX_SHARE_ENCODED_CHARS = 6000;

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(value: string): string {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((value.length + 3) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

// The text after the #, or null when it is too long to share.
export function encodeShareFragment(code: string, flavour: ShareFlavour): string | null {
  const encoded = toBase64Url(code);
  if (encoded.length > MAX_SHARE_ENCODED_CHARS) {
    return null;
  }
  return `c=${encoded}&v=${flavour}`;
}

// What a fragment holds, or null when it is not one of ours or will not decode.
export function decodeShareFragment(fragment: string): { code: string; flavour: ShareFlavour } | null {
  const params = new URLSearchParams(fragment.replace(/^#/, ""));
  const encoded = params.get("c");
  if (!encoded || encoded.length > MAX_SHARE_ENCODED_CHARS || !/^[A-Za-z0-9_-]+$/.test(encoded)) {
    return null;
  }
  try {
    const code = fromBase64Url(encoded);
    return code.trim() ? { code, flavour: params.get("v") === "forever" ? "forever" : "retail" } : null;
  } catch {
    return null;
  }
}
