// Pure TypeScript ZIP unpacker + local file/folder/binary processor.
// Supports STORE (method 0) and DEFLATE (method 8) via native DecompressionStream,
// preserves nested folder trees (e.g. MyBB themes: theme.xml, images/, jscripts/, inc/),
// and encodes binary assets (PNG/JPG/GIF/WEBP/ICO/fonts) cleanly as data URIs.

export interface PreparedUploadFile {
  path: string;
  content: string;
  isBinary: boolean;
  rawSize: number;
}

export interface PrepareUploadResult {
  files: PreparedUploadFile[];
  skipped: { name: string; reason: string }[];
  sourceLabel: string;
}

export const MAX_TEXT_CHARS = 440_000; // Fits safely inside Firestore 450KB rule
export const MAX_BINARY_RAW_BYTES = 315_000; // ~420KB Base64 data URI
export const MAX_UPLOAD_FILES = 120;

const BINARY_EXT_MIME: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  ico: 'image/x-icon',
  bmp: 'image/bmp',
  avif: 'image/avif',
  woff: 'font/woff',
  woff2: 'font/woff2',
  ttf: 'font/ttf',
  otf: 'font/otf',
  eot: 'application/vnd.ms-fontobject',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  pdf: 'application/pdf'
};

const TEXT_EXTS = new Set([
  'xml', 'php', 'phtml', 'html', 'htm', 'xhtml', 'css', 'scss', 'sass', 'less',
  'js', 'jsx', 'mjs', 'cjs', 'ts', 'tsx', 'json', 'tpl', 'twig', 'blade',
  'txt', 'md', 'markdown', 'svg', 'sql', 'sh', 'bash', 'yml', 'yaml', 'toml',
  'ini', 'cfg', 'conf', 'env', 'htaccess', 'gitignore', 'py', 'rb', 'go',
  'rs', 'kt', 'java', 'c', 'cpp', 'h', 'hpp', 'cs', 'csv', 'tsv', 'log', 'lock'
]);

const IGNORED_SEGMENT_RE = /^(?:__macosx|\.git|node_modules|\.ds_store|thumbs\.db|desktop\.ini)$/i;

export function getBinaryMimeFromPath(path: string): string | null {
  const base = path.split('/').pop() || '';
  const dot = base.lastIndexOf('.');
  if (dot < 0) return null;
  const ext = base.slice(dot + 1).toLowerCase();
  return BINARY_EXT_MIME[ext] || null;
}

export function isProbablyBinary(path: string, bytes: Uint8Array): boolean {
  if (getBinaryMimeFromPath(path)) return true;
  const base = (path.split('/').pop() || '').toLowerCase();
  const dot = base.lastIndexOf('.');
  if (dot >= 0 && TEXT_EXTS.has(base.slice(dot + 1))) return false;
  if (base === '.htaccess' || base === '.gitignore' || base === 'license' || base === 'readme') {
    return false;
  }
  const sampleLen = Math.min(bytes.length, 1024);
  for (let i = 0; i < sampleLen; i++) {
    if (bytes[i] === 0) return true;
  }
  return false;
}

export function sanitizeRepoPath(rawPath: string): string {
  const segments = rawPath
    .replace(/\\/g, '/')
    .split('/')
    .map((seg) => seg.trim())
    .filter((seg) => seg.length > 0 && seg !== '.' && seg !== '..')
    .filter((seg) => !IGNORED_SEGMENT_RE.test(seg))
    .map((seg) =>
      seg
        .replace(/[^a-zA-Z0-9._-]/g, '-')
        .replace(/-{2,}/g, '-')
        .replace(/^-+/, '')
    )
    .filter((seg) => seg.length > 0);

  if (segments.length === 0) return '';
  let joined = segments.join('/');
  if (joined.length > 195) {
    const fileName = segments[segments.length - 1];
    joined = `${joined.slice(0, Math.max(10, 194 - fileName.length))}/${fileName}`.slice(0, 195);
  }
  return joined;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

async function inflateRaw(compressed: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Bu tarayıcı ZIP açmayı (DecompressionStream) desteklemiyor.');
  }
  const ds = new DecompressionStream('deflate-raw');
  const writer = ds.writable.getWriter();
  const safeCopy = new Uint8Array(compressed.byteLength);
  safeCopy.set(compressed);
  writer.write(safeCopy);
  writer.close();

  const reader = ds.readable.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      total += value.byteLength;
    }
  }
  const out = new Uint8Array(total);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.byteLength;
  }
  return out;
}

function findEocdOffset(view: DataView): number {
  const minOffset = Math.max(0, view.byteLength - 65557);
  for (let i = view.byteLength - 22; i >= minOffset; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      return i;
    }
  }
  return -1;
}

async function extractZipEntries(
  buffer: ArrayBuffer
): Promise<{ rawPath: string; bytes: Uint8Array }[]> {
  const view = new DataView(buffer);
  const fullBytes = new Uint8Array(buffer);
  const eocdOffset = findEocdOffset(view);
  if (eocdOffset < 0) {
    throw new Error('Geçerli bir ZIP arşivi değil.');
  }

  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);
  const decoder = new TextDecoder('utf-8', { fatal: false });
  const results: { rawPath: string; bytes: Uint8Array }[] = [];

  let ptr = cdOffset;
  for (let idx = 0; idx < totalEntries && ptr + 46 <= view.byteLength; idx++) {
    if (view.getUint32(ptr, true) !== 0x02014b50) break;

    const method = view.getUint16(ptr + 10, true);
    const compressedSize = view.getUint32(ptr + 20, true);
    const nameLen = view.getUint16(ptr + 28, true);
    const extraLen = view.getUint16(ptr + 30, true);
    const commentLen = view.getUint16(ptr + 32, true);
    const localHeaderOffset = view.getUint32(ptr + 42, true);

    const nameBytes = fullBytes.subarray(ptr + 46, ptr + 46 + nameLen);
    const rawPath = decoder.decode(nameBytes);
    ptr += 46 + nameLen + extraLen + commentLen;

    // Skip directories and OS metadata junk
    if (!rawPath || rawPath.endsWith('/')) continue;
    const segments = rawPath.replace(/\\/g, '/').split('/');
    if (segments.some((s) => IGNORED_SEGMENT_RE.test(s))) continue;

    if (localHeaderOffset + 30 > view.byteLength) continue;
    if (view.getUint32(localHeaderOffset, true) !== 0x04034b50) continue;

    const lhNameLen = view.getUint16(localHeaderOffset + 26, true);
    const lhExtraLen = view.getUint16(localHeaderOffset + 28, true);
    const dataStart = localHeaderOffset + 30 + lhNameLen + lhExtraLen;
    const dataEnd = dataStart + compressedSize;
    if (dataEnd > fullBytes.byteLength) continue;

    const compressed = fullBytes.subarray(dataStart, dataEnd);
    let data: Uint8Array;
    if (method === 0) {
      data = compressed;
    } else if (method === 8) {
      data = await inflateRaw(compressed);
    } else {
      continue;
    }

    results.push({ rawPath, bytes: data });
    if (results.length >= MAX_UPLOAD_FILES + 40) break;
  }

  // Strip a redundant single root folder if every entry shares it (e.g. mybb-theme/theme.xml -> theme.xml)
  if (results.length >= 1) {
    const firstParts = results.map((r) => r.rawPath.replace(/\\/g, '/').split('/'));
    const commonRoot = firstParts[0][0];
    if (
      commonRoot &&
      firstParts.every((parts) => parts.length > 1 && parts[0] === commonRoot)
    ) {
      for (let i = 0; i < results.length; i++) {
        results[i].rawPath = firstParts[i].slice(1).join('/');
      }
    }
  }

  return results;
}

function encodeRawEntry(
  rawPath: string,
  bytes: Uint8Array,
  skipped: { name: string; reason: string }[]
): PreparedUploadFile | null {
  const safePath = sanitizeRepoPath(rawPath);
  if (!safePath) return null;

  const binary = isProbablyBinary(safePath, bytes);
  if (binary) {
    if (bytes.byteLength > MAX_BINARY_RAW_BYTES) {
      skipped.push({
        name: safePath,
        reason: `${Math.round(bytes.byteLength / 1024)}KB (görsel/ikili sınır 300KB)`
      });
      return null;
    }
    const mime = getBinaryMimeFromPath(safePath) || 'application/octet-stream';
    const dataUri = `data:${mime};base64,${bytesToBase64(bytes)}`;
    if (dataUri.length > MAX_TEXT_CHARS) {
      skipped.push({ name: safePath, reason: 'Boyut sınırını aştı' });
      return null;
    }
    return {
      path: safePath,
      content: dataUri,
      isBinary: true,
      rawSize: bytes.byteLength
    };
  }

  const decoder = new TextDecoder('utf-8', { fatal: false });
  const text = decoder.decode(bytes);
  if (text.length > MAX_TEXT_CHARS) {
    skipped.push({
      name: safePath,
      reason: `${Math.round(text.length / 1024)}KB (metin sınır 440KB)`
    });
    return null;
  }

  return {
    path: safePath,
    content: text,
    isBinary: false,
    rawSize: bytes.byteLength
  };
}

export async function prepareUploadedFiles(
  fileList: FileList | File[]
): Promise<PrepareUploadResult> {
  const rawFiles = Array.from(fileList);
  const prepared: PreparedUploadFile[] = [];
  const skipped: { name: string; reason: string }[] = [];
  const seenPaths = new Set<string>();

  const sourceLabel =
    rawFiles.length === 1 && rawFiles[0].name.toLowerCase().endsWith('.zip')
      ? rawFiles[0].name
      : rawFiles.length === 1
        ? rawFiles[0].name
        : `${rawFiles.length} dosya`;

  // Strip common top folder when uploading via webkitdirectory
  const relPaths = rawFiles.map((f) => {
    const withRel = f as File & { webkitRelativePath?: string };
    return withRel.webkitRelativePath && withRel.webkitRelativePath.includes('/')
      ? withRel.webkitRelativePath
      : f.name;
  });
  let stripFolderPrefix = '';
  if (rawFiles.length > 1) {
    const split = relPaths.map((p) => p.replace(/\\/g, '/').split('/'));
    const root = split[0][0];
    if (root && split.every((parts) => parts.length > 1 && parts[0] === root)) {
      stripFolderPrefix = `${root}/`;
    }
  }

  for (let idx = 0; idx < rawFiles.length; idx++) {
    if (prepared.length >= MAX_UPLOAD_FILES) {
      skipped.push({
        name: rawFiles[idx].name,
        reason: `Tek seferde en fazla ${MAX_UPLOAD_FILES} dosya yüklenebilir`
      });
      continue;
    }

    const file = rawFiles[idx];
    const lowerName = file.name.toLowerCase();

    if (lowerName.endsWith('.zip')) {
      try {
        const buf = await file.arrayBuffer();
        const zipEntries = await extractZipEntries(buf);
        if (zipEntries.length === 0) {
          skipped.push({ name: file.name, reason: 'ZIP içinde okunabilir dosya bulunamadı' });
          continue;
        }
        for (const ze of zipEntries) {
          if (prepared.length >= MAX_UPLOAD_FILES) {
            skipped.push({
              name: ze.rawPath,
              reason: `Tek seferde en fazla ${MAX_UPLOAD_FILES} dosya yüklenebilir`
            });
            continue;
          }
          const item = encodeRawEntry(ze.rawPath, ze.bytes, skipped);
          if (item && !seenPaths.has(item.path)) {
            seenPaths.add(item.path);
            prepared.push(item);
          }
        }
      } catch (err) {
        skipped.push({
          name: file.name,
          reason: err instanceof Error ? err.message : 'ZIP açılamadı'
        });
      }
      continue;
    }

    let relPath = relPaths[idx].replace(/\\/g, '/');
    if (stripFolderPrefix && relPath.startsWith(stripFolderPrefix)) {
      relPath = relPath.slice(stripFolderPrefix.length);
    }
    if (relPath.split('/').some((s) => IGNORED_SEGMENT_RE.test(s))) {
      continue;
    }

    const buf = await file.arrayBuffer();
    const item = encodeRawEntry(relPath, new Uint8Array(buf), skipped);
    if (item && !seenPaths.has(item.path)) {
      seenPaths.add(item.path);
      prepared.push(item);
    }
  }

  return { files: prepared, skipped, sourceLabel };
}
