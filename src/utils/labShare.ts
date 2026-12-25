// Compact URL-safe encoder/decoder for sharing live Kod Lab playgrounds via ?lab=...

export interface SharedLabState {
  m: 'web' | 'js' | 'py' | 'md';
  w?: { html: string; css: string; js: string };
  j?: string;
  p?: string;
  d?: string;
  ts?: boolean;
  libs?: string[];
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(str: string): Uint8Array<ArrayBuffer> {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const bin = atob(padded + '='.repeat(padLen));
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function encodeLabShare(state: SharedLabState): Promise<string> {
  const json = JSON.stringify(state);
  const raw = new TextEncoder().encode(json);

  if (typeof CompressionStream !== 'undefined') {
    try {
      const cs = new CompressionStream('deflate-raw');
      const writer = cs.writable.getWriter();
      writer.write(raw);
      writer.close();
      const compressed = new Uint8Array(
        await new Response(cs.readable).arrayBuffer()
      );
      return `z.${bytesToBase64Url(compressed)}`;
    } catch {
      // Fallback to raw base64url
    }
  }
  return `r.${bytesToBase64Url(raw)}`;
}

export async function decodeLabShare(
  token: string
): Promise<SharedLabState | null> {
  if (!token || token.length > 16000) return null;
  try {
    if (token.startsWith('z.') && typeof DecompressionStream !== 'undefined') {
      const bytes = base64UrlToBytes(token.slice(2));
      const ds = new DecompressionStream('deflate-raw');
      const writer = ds.writable.getWriter();
      writer.write(bytes);
      writer.close();
      const text = await new Response(ds.readable).text();
      return JSON.parse(text) as SharedLabState;
    }
    const clean = token.startsWith('r.') ? token.slice(2) : token;
    const bytes = base64UrlToBytes(clean);
    const text = new TextDecoder().decode(bytes);
    return JSON.parse(text) as SharedLabState;
  } catch {
    return null;
  }
}
