import { inflateRawSync } from "node:zlib";

/** Sarvam sends a read document back as a small ZIP. This opens it without another package. */
export function unzip(zip: Buffer): Map<string, string> {
  const out = new Map<string, string>();
  const end = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]));
  if (end < 0) return out;
  let at = zip.readUInt32LE(end + 16);
  for (let n = zip.readUInt16LE(end + 10); n > 0 && zip.readUInt32LE(at) === 0x02014b50; n--) {
    const how = zip.readUInt16LE(at + 10), size = zip.readUInt32LE(at + 20), name = zip.readUInt16LE(at + 28), from = zip.readUInt32LE(at + 42);
    const file = zip.toString("utf8", at + 46, at + 46 + name), start = from + 30 + zip.readUInt16LE(from + 26) + zip.readUInt16LE(from + 28), body = zip.subarray(start, start + size);
    out.set(file, (how === 8 ? inflateRawSync(body, { maxOutputLength: 20_000_000 }) : body).toString("utf8"));
    at += 46 + name + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);
  }
  return out;
}
