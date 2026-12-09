#!/usr/bin/env node
// Strips non-essential metadata chunks (Canva XMP, EXIF, text chunks, and so
// on) from a PNG file, keeping only the chunks the image needs to decode:
// IHDR, PLTE, tRNS, IDAT and IEND. Usage:
//   node scripts/strip-png-metadata.js <file.png> [<file2.png> ...]
// Each file is rewritten in place.

import fs from 'fs';
import zlib from 'zlib';

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const KEEP_TYPES = new Set(['IHDR', 'PLTE', 'tRNS', 'IDAT', 'IEND']);

function readChunks(buf) {
  if (!buf.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new Error('not a PNG file (bad signature)');
  }
  const chunks = [];
  let offset = 8;
  while (offset < buf.length) {
    const length = buf.readUInt32BE(offset);
    const type = buf.toString('ascii', offset + 4, offset + 8);
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    const data = buf.subarray(dataStart, dataEnd);
    const storedCrc = buf.readUInt32BE(dataEnd);
    const computedCrc = zlib.crc32(buf.subarray(offset + 4, dataEnd)) >>> 0;
    if (storedCrc !== computedCrc) {
      throw new Error(
        `CRC mismatch on chunk ${type} at offset ${offset}: stored ${storedCrc.toString(16)}, computed ${computedCrc.toString(16)}`
      );
    }
    chunks.push({ type, data });
    offset = dataEnd + 4;
  }
  return chunks;
}

function writeChunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeAndData = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = zlib.crc32(typeAndData) >>> 0;
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc, 0);
  return Buffer.concat([length, typeAndData, crcBuf]);
}

function stripMetadata(buf) {
  const chunks = readChunks(buf);
  const kept = chunks.filter((chunk) => KEEP_TYPES.has(chunk.type));
  const parts = [PNG_SIGNATURE];
  for (const chunk of kept) {
    parts.push(writeChunk(chunk.type, chunk.data));
  }
  return Buffer.concat(parts);
}

function main(argv) {
  const files = argv.slice(2);
  if (files.length === 0) {
    console.error('usage: node scripts/strip-png-metadata.js <file.png> [...]');
    process.exit(1);
  }
  for (const file of files) {
    const before = fs.readFileSync(file);
    const after = stripMetadata(before);
    fs.writeFileSync(file, after);
    console.log(`${file}: ${before.length} -> ${after.length} bytes`);
  }
}

main(process.argv);

