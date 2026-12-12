import fs from 'fs';
import fsp from 'fs/promises';
import { createGunzip, createInflateRaw } from 'zlib';
import { getLabConfig } from './config';

/**
 * Archives are inspected, never extracted to disk. Entries are validated (path traversal,
 * links, entry count, decompressed size and compression ratio) and only small allow-listed
 * metadata files are read into memory.
 */

export interface ArchiveEntry {
  name: string;
  size: number;
  compressedSize: number;
}

export interface ArchiveInspection {
  type: 'zip' | 'tar.gz';
  entries: ArchiveEntry[];
  /** Contents (≤ limit) of requested entries, keyed by entry name. For weights this is the leading bytes only. */
  captured: Map<string, Buffer>;
}

export class ArchiveError extends Error {}

const MAX_RATIO = 1000;
export const METADATA_BASENAMES = new Set([
  'config.json',
  'adapter_config.json',
  'trainer_state.json',
  'generation_config.json',
  'model.safetensors.index.json',
]);
const METADATA_MAX_BYTES = 8 * 1024 * 1024;
const HEADER_PEEK_BYTES = 8 * 1024 * 1024;

function basename(name: string): string {
  return name.split('/').pop() ?? name;
}

export function validateEntryName(rawName: string): string {
  if (rawName.includes('\0')) throw new ArchiveError('Archive contains an entry name with a NUL byte.');
  const name = rawName.replace(/\\/g, '/');
  if (name.startsWith('/') || /^[a-zA-Z]:/.test(name)) {
    throw new ArchiveError(`Unsafe archive: absolute path "${rawName.slice(0, 80)}".`);
  }
  if (name.split('/').some((seg) => seg === '..')) {
    throw new ArchiveError(`Unsafe archive: path traversal in "${rawName.slice(0, 80)}".`);
  }
  if (name.length > 512) throw new ArchiveError('Archive contains an excessively long entry name.');
  return name;
}

function wantsCapture(name: string): 'metadata' | 'weights' | null {
  const base = basename(name);
  if (METADATA_BASENAMES.has(base)) return 'metadata';
  if (base.endsWith('.safetensors')) return 'weights';
  return null;
}

function checkTotals(count: number, total: number): void {
  const cfg = getLabConfig();
  if (count > cfg.maxArchiveEntries) {
    throw new ArchiveError(`Archive has too many entries (${count}; limit ${cfg.maxArchiveEntries}).`);
  }
  if (total > cfg.maxArchiveUncompressedBytes) {
    throw new ArchiveError(
      `Archive expands to ${(total / 1048576).toFixed(0)} MB, above the ${(cfg.maxArchiveUncompressedBytes / 1048576).toFixed(0)} MB limit.`,
    );
  }
}

// ---------------------------------------------------------------- ZIP

async function readSlice(fd: fs.promises.FileHandle, position: number, length: number): Promise<Buffer> {
  const buf = Buffer.alloc(length);
  const { bytesRead } = await fd.read(buf, 0, length, position);
  return buf.subarray(0, bytesRead);
}

/** Reads up to `limit` bytes from the start of a stored/deflated entry without extracting it. */
async function readZipEntryHead(
  filePath: string,
  fd: fs.promises.FileHandle,
  localOffset: number,
  method: number,
  compressedSize: number,
  limit: number,
): Promise<Buffer> {
  const local = await readSlice(fd, localOffset, 30);
  if (local.length < 30 || local.readUInt32LE(0) !== 0x04034b50) {
    throw new ArchiveError('Corrupt ZIP: bad local file header.');
  }
  const dataStart = localOffset + 30 + local.readUInt16LE(26) + local.readUInt16LE(28);
  if (method === 0) {
    return readSlice(fd, dataStart, Math.min(limit, compressedSize));
  }
  if (method !== 8) throw new ArchiveError(`Unsupported ZIP compression method ${method}.`);
  if (compressedSize === 0) return Buffer.alloc(0);

  return new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = [];
    let got = 0;
    const src = fs.createReadStream(filePath, { start: dataStart, end: dataStart + compressedSize - 1 });
    const inflate = createInflateRaw();
    const finish = () => resolve(Buffer.concat(chunks).subarray(0, limit));
    inflate.on('data', (c: Buffer) => {
      chunks.push(c);
      got += c.length;
      if (got >= limit) {
        src.destroy();
        inflate.destroy();
        finish();
      }
    });
    inflate.on('end', finish);
    inflate.on('error', () => reject(new ArchiveError('Corrupt ZIP: entry failed to decompress.')));
    src.on('error', reject);
    src.pipe(inflate);
  });
}

export async function inspectZip(filePath: string): Promise<ArchiveInspection> {
  const fd = await fsp.open(filePath, 'r');
  try {
    const { size } = await fd.stat();
    if (size < 22) throw new ArchiveError('File is too small to be a valid ZIP archive.');
    const tailLen = Math.min(size, 22 + 65535);
    const tail = await readSlice(fd, size - tailLen, tailLen);
    let eocd = -1;
    for (let i = tail.length - 22; i >= 0; i -= 1) {
      if (tail.readUInt32LE(i) === 0x06054b50) {
        eocd = i;
        break;
      }
    }
    if (eocd < 0) throw new ArchiveError('Not a valid ZIP archive (end-of-central-directory record not found).');

    const totalEntries = tail.readUInt16LE(eocd + 10);
    const cdSize = tail.readUInt32LE(eocd + 12);
    const cdOffset = tail.readUInt32LE(eocd + 16);
    if (totalEntries === 0xffff || cdSize === 0xffffffff || cdOffset === 0xffffffff) {
      throw new ArchiveError('ZIP64 archives are not supported. Re-create the archive as TAR.GZ or upload files individually.');
    }
    checkTotals(totalEntries, 0);
    if (cdOffset + cdSize > size) throw new ArchiveError('Corrupt ZIP: central directory out of range.');

    const cd = await readSlice(fd, cdOffset, cdSize);
    const entries: ArchiveEntry[] = [];
    const meta: Array<{ name: string; method: number; compressed: number; size: number; local: number }> = [];
    let pos = 0;
    let totalUncompressed = 0;
    for (let i = 0; i < totalEntries; i += 1) {
      if (pos + 46 > cd.length || cd.readUInt32LE(pos) !== 0x02014b50) {
        throw new ArchiveError('Corrupt ZIP: invalid central directory entry.');
      }
      const flags = cd.readUInt16LE(pos + 8);
      const method = cd.readUInt16LE(pos + 10);
      const compressed = cd.readUInt32LE(pos + 20);
      const uncompressed = cd.readUInt32LE(pos + 24);
      const nameLen = cd.readUInt16LE(pos + 28);
      const extraLen = cd.readUInt16LE(pos + 30);
      const commentLen = cd.readUInt16LE(pos + 32);
      const externalAttr = cd.readUInt32LE(pos + 38);
      const localOffset = cd.readUInt32LE(pos + 42);
      const rawName = cd.subarray(pos + 46, pos + 46 + nameLen).toString('utf8');
      pos += 46 + nameLen + extraLen + commentLen;

      const name = validateEntryName(rawName);
      if (flags & 1) throw new ArchiveError('Encrypted ZIP entries are not supported.');
      if (((externalAttr >>> 16) & 0xf000) === 0xa000) {
        throw new ArchiveError(`Unsafe archive: symbolic link "${name.slice(0, 80)}".`);
      }
      if (name.endsWith('/')) continue;
      if (uncompressed > 10 * 1048576 && compressed > 0 && uncompressed / compressed > MAX_RATIO) {
        throw new ArchiveError(`Unsafe archive: suspicious compression ratio for "${name.slice(0, 80)}".`);
      }
      totalUncompressed += uncompressed;
      checkTotals(entries.length + 1, totalUncompressed);
      entries.push({ name, size: uncompressed, compressedSize: compressed });
      meta.push({ name, method, compressed, size: uncompressed, local: localOffset });
    }

    const captured = new Map<string, Buffer>();
    for (const m of meta) {
      const kind = wantsCapture(m.name);
      if (!kind) continue;
      if (kind === 'metadata' && m.size > METADATA_MAX_BYTES) continue;
      captured.set(
        m.name,
        await readZipEntryHead(filePath, fd, m.local, m.method, m.compressed, kind === 'metadata' ? METADATA_MAX_BYTES : HEADER_PEEK_BYTES),
      );
    }
    return { type: 'zip', entries, captured };
  } finally {
    await fd.close();
  }
}

// ---------------------------------------------------------------- TAR.GZ

class ByteReader {
  private chunks: Buffer[] = [];
  private buffered = 0;
  private ended = false;
  private waiter: (() => void) | null = null;
  private error: Error | null = null;
  total = 0;

  constructor(private readonly stream: NodeJS.ReadableStream, private readonly maxTotal: number) {
    stream.on('data', (c: Buffer) => {
      this.chunks.push(c);
      this.buffered += c.length;
      this.total += c.length;
      if (this.total > this.maxTotal) {
        this.error = new ArchiveError('Archive expands beyond the allowed decompressed size.');
        (stream as unknown as { destroy: () => void }).destroy();
      }
      if (this.buffered > 4 * 1048576) (stream as unknown as { pause: () => void }).pause();
      this.wake();
    });
    stream.on('end', () => {
      this.ended = true;
      this.wake();
    });
    stream.on('error', (e: Error) => {
      this.error = this.error ?? new ArchiveError(`Corrupt archive: ${e.message}`);
      this.ended = true;
      this.wake();
    });
    stream.on('close', () => {
      this.ended = true;
      this.wake();
    });
  }

  private wake() {
    const w = this.waiter;
    this.waiter = null;
    w?.();
  }

  private async fill(n: number): Promise<void> {
    while (this.buffered < n && !this.ended) {
      (this.stream as unknown as { resume: () => void }).resume();
      await new Promise<void>((r) => {
        this.waiter = r;
      });
    }
    if (this.error) throw this.error;
  }

  async read(n: number): Promise<Buffer> {
    await this.fill(n);
    const take = Math.min(n, this.buffered);
    const out = Buffer.concat(this.chunks);
    this.chunks = out.length > take ? [out.subarray(take)] : [];
    this.buffered -= take;
    return out.subarray(0, take);
  }

  async skip(n: number): Promise<void> {
    let left = n;
    while (left > 0) {
      const got = await this.read(Math.min(left, 1048576));
      if (got.length === 0) throw new ArchiveError('Corrupt archive: unexpected end of data.');
      left -= got.length;
    }
  }
}

function tarString(buf: Buffer, start: number, len: number): string {
  const slice = buf.subarray(start, start + len);
  const end = slice.indexOf(0);
  return slice.subarray(0, end < 0 ? slice.length : end).toString('utf8');
}

function tarOctal(buf: Buffer, start: number, len: number): number {
  const s = tarString(buf, start, len).trim();
  if (!s) return 0;
  if (buf[start] & 0x80) throw new ArchiveError('Base-256 tar sizes are not supported.');
  const n = parseInt(s, 8);
  if (!Number.isFinite(n) || n < 0) throw new ArchiveError('Corrupt tar header.');
  return n;
}

export async function inspectTarGz(filePath: string): Promise<ArchiveInspection> {
  const cfg = getLabConfig();
  const gunzip = createGunzip();
  fs.createReadStream(filePath).on('error', (e) => gunzip.destroy(e)).pipe(gunzip);
  const reader = new ByteReader(gunzip, cfg.maxArchiveUncompressedBytes + 1024 * 1024);

  const entries: ArchiveEntry[] = [];
  const captured = new Map<string, Buffer>();
  let totalUncompressed = 0;
  let longName: string | null = null;
  let paxPath: string | null = null;
  let zeroBlocks = 0;

  try {
    for (;;) {
      const header = await reader.read(512);
      if (header.length === 0) break;
      if (header.length < 512) throw new ArchiveError('Corrupt tar archive: truncated header.');
      if (header.every((b) => b === 0)) {
        zeroBlocks += 1;
        if (zeroBlocks >= 2) break;
        continue;
      }
      zeroBlocks = 0;

      let name = tarString(header, 0, 100);
      const prefix = tarString(header, 345, 155);
      if (prefix && header.subarray(257, 262).toString() === 'ustar') name = `${prefix}/${name}`;
      const size = tarOctal(header, 124, 12);
      const typeflag = String.fromCharCode(header[156] || 48);
      const padded = Math.ceil(size / 512) * 512;

      if (typeflag === 'L' || typeflag === 'x' || typeflag === 'g') {
        if (size > 1048576) throw new ArchiveError('Corrupt tar archive: oversized extended header.');
        const body = (await reader.read(padded)).subarray(0, size);
        if (typeflag === 'L') longName = tarString(body, 0, body.length);
        else if (typeflag === 'x') {
          const m = /\d+ path=([^\n]+)\n/.exec(body.toString('utf8'));
          if (m) paxPath = m[1];
        }
        continue;
      }

      if (longName) name = longName;
      if (paxPath) name = paxPath;
      longName = null;
      paxPath = null;

      if (typeflag === '1' || typeflag === '2') {
        throw new ArchiveError(`Unsafe archive: link entry "${name.slice(0, 80)}".`);
      }
      if (typeflag !== '0' && typeflag !== '5' && typeflag !== '7') {
        throw new ArchiveError(`Unsupported tar entry type "${typeflag}" for "${name.slice(0, 80)}".`);
      }

      const safeName = validateEntryName(name);
      if (typeflag === '5') {
        await reader.skip(padded);
        continue;
      }

      totalUncompressed += size;
      checkTotals(entries.length + 1, totalUncompressed);
      entries.push({ name: safeName, size, compressedSize: 0 });

      const kind = wantsCapture(safeName);
      const keep = kind === 'metadata' ? (size <= METADATA_MAX_BYTES ? size : 0) : kind === 'weights' ? Math.min(size, HEADER_PEEK_BYTES) : 0;
      if (keep > 0) {
        const head = await reader.read(keep);
        captured.set(safeName, head);
        await reader.skip(padded - head.length);
      } else {
        await reader.skip(padded);
      }
    }
  } finally {
    gunzip.destroy();
  }
  return { type: 'tar.gz', entries, captured };
}
