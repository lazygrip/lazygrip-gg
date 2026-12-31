type CborEncodable =
  | null
  | boolean
  | number
  | string
  | CborEncodable[]
  | Map<number, CborEncodable>
  | { [key: string]: CborEncodable };

export function encodeCbor(value: CborEncodable): Buffer {
  if (value === null) {
    return Buffer.from([0xf6]);
  }

  if (typeof value === "boolean") {
    return Buffer.from([value ? 0xf5 : 0xf4]);
  }

  if (typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 0xffffffff) {
    return encodeUnsignedInteger(value);
  }

  // A fraction, such as a pause of 1.5 global cooldowns, and a number too large for four bytes.
  if (typeof value === "number" && Number.isFinite(value)) {
    const buffer = Buffer.alloc(9);
    buffer[0] = 0xfb;
    buffer.writeDoubleBE(value, 1);
    return buffer;
  }

  if (typeof value === "string") {
    const body = Buffer.from(value, "utf8");
    return Buffer.concat([encodeLength(3, body.length), body]);
  }

  if (Array.isArray(value)) {
    const chunks = value.map(encodeCbor);
    return Buffer.concat([encodeLength(4, value.length), ...chunks]);
  }

  // The keys of a Map stay numbers. Those of a plain object are text, which Lua does not find under a number.
  if (value instanceof Map) {
    const chunks = [...value].flatMap(([key, child]) => [encodeCbor(key), encodeCbor(child)]);
    return Buffer.concat([encodeLength(5, value.size), ...chunks]);
  }

  if (typeof value === "object") {
    const entries = Object.entries(value);
    const chunks = entries.flatMap(([key, child]) => [encodeCbor(String(key)), encodeCbor(child)]);
    return Buffer.concat([encodeLength(5, entries.length), ...chunks]);
  }

  throw new Error(`Unsupported CBOR value: ${typeof value}`);
}

function encodeUnsignedInteger(value: number): Buffer {
  if (value < 24) {
    return Buffer.from([value]);
  }
  if (value <= 0xff) {
    return Buffer.from([0x18, value]);
  }
  if (value <= 0xffff) {
    const buffer = Buffer.alloc(3);
    buffer[0] = 0x19;
    buffer.writeUInt16BE(value, 1);
    return buffer;
  }
  const buffer = Buffer.alloc(5);
  buffer[0] = 0x1a;
  buffer.writeUInt32BE(value, 1);
  return buffer;
}

function encodeLength(major: number, length: number): Buffer {
  if (length < 24) {
    return Buffer.from([(major << 5) | length]);
  }
  if (length <= 0xff) {
    return Buffer.from([(major << 5) | 24, length]);
  }
  if (length <= 0xffff) {
    const buffer = Buffer.alloc(3);
    buffer[0] = (major << 5) | 25;
    buffer.writeUInt16BE(length, 1);
    return buffer;
  }
  const buffer = Buffer.alloc(5);
  buffer[0] = (major << 5) | 26;
  buffer.writeUInt32BE(length, 1);
  return buffer;
}
