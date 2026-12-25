export interface Token {
  type: 'plain' | 'keyword' | 'string' | 'comment' | 'number' | 'func';
  text: string;
}

const KEYWORDS = new Set([
  'import', 'export', 'from', 'default', 'const', 'let', 'var', 'function',
  'return', 'if', 'else', 'for', 'while', 'async', 'await', 'try', 'catch',
  'new', 'class', 'interface', 'type', 'extends', 'implements', 'true',
  'false', 'null', 'undefined', 'def', 'in', 'not', 'and', 'or', 'print',
  'fun', 'val', 'package', 'fn', 'pub', 'struct', 'impl', 'match', 'go',
  'func', 'defer', 'range', 'switch', 'case', 'break'
]);

const TOKEN_RE =
  /(\/\/.*$|#.*$|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b(?=\s*\()|\b[A-Za-z_][A-Za-z0-9_]*\b)/gm;

export function tokenizeLine(line: string): Token[] {
  const tokens: Token[] = [];
  let lastIndex = 0;
  TOKEN_RE.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = TOKEN_RE.exec(line)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'plain', text: line.slice(lastIndex, match.index) });
    }
    const text = match[0];
    if (text.startsWith('//') || text.startsWith('#')) {
      tokens.push({ type: 'comment', text });
    } else if (
      text.startsWith('"') ||
      text.startsWith("'") ||
      text.startsWith('`')
    ) {
      tokens.push({ type: 'string', text });
    } else if (/^\d/.test(text)) {
      tokens.push({ type: 'number', text });
    } else if (KEYWORDS.has(text)) {
      tokens.push({ type: 'keyword', text });
    } else if (line[match.index + text.length] === '(') {
      tokens.push({ type: 'func', text });
    } else {
      tokens.push({ type: 'plain', text });
    }
    lastIndex = match.index + text.length;
  }

  if (lastIndex < line.length) {
    tokens.push({ type: 'plain', text: line.slice(lastIndex) });
  }
  return tokens.length > 0 ? tokens : [{ type: 'plain', text: ' ' }];
}

export function detectLanguageFromPath(path: string): string {
  const lower = path.toLowerCase();
  if (lower.endsWith('.ts') || lower.endsWith('.tsx')) return 'TypeScript';
  if (lower.endsWith('.js') || lower.endsWith('.jsx') || lower.endsWith('.mjs'))
    return 'JavaScript';
  if (lower.endsWith('.py')) return 'Python';
  if (
    lower.endsWith('.html') ||
    lower.endsWith('.htm') ||
    lower.endsWith('.css') ||
    lower.endsWith('.scss') ||
    lower.endsWith('.less')
  )
    return 'HTML/CSS';
  if (lower.endsWith('.php') || lower.endsWith('.phtml')) return 'PHP';
  if (lower.endsWith('.xml') || lower.endsWith('.svg')) return 'XML';
  if (lower.endsWith('.tpl') || lower.endsWith('.twig')) return 'Template';
  if (lower.endsWith('.json')) return 'JSON';
  if (lower.endsWith('.yml') || lower.endsWith('.yaml') || lower.endsWith('.toml') || lower.endsWith('.ini'))
    return 'Config';
  if (
    lower.endsWith('.png') ||
    lower.endsWith('.jpg') ||
    lower.endsWith('.jpeg') ||
    lower.endsWith('.gif') ||
    lower.endsWith('.webp') ||
    lower.endsWith('.ico') ||
    lower.endsWith('.bmp')
  )
    return 'Görsel';
  if (
    lower.endsWith('.woff') ||
    lower.endsWith('.woff2') ||
    lower.endsWith('.ttf') ||
    lower.endsWith('.otf') ||
    lower.endsWith('.eot')
  )
    return 'Font';
  if (lower.endsWith('.kt') || lower.endsWith('.kts')) return 'Kotlin';
  if (lower.endsWith('.go')) return 'Go';
  if (lower.endsWith('.rs')) return 'Rust';
  if (lower.endsWith('.sh') || lower.endsWith('.bash')) return 'Bash';
  if (lower.endsWith('.sql')) return 'SQL';
  if (lower.endsWith('.md')) return 'Markdown';
  return 'Metin';
}

export function generateShortSha(): string {
  const chars = '0123456789abcdef';
  let out = '';
  for (let i = 0; i < 7; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function computeLineDiff(
  prevContent: string,
  nextContent: string
): { additions: number; deletions: number; patch: string } {
  const prevLines = prevContent ? prevContent.split('\n') : [];
  const nextLines = nextContent ? nextContent.split('\n') : [];

  // Compact LCS-based line diff (bounded for mobile speed)
  const maxTrack = 160;
  const a = prevLines.slice(0, maxTrack);
  const b = nextLines.slice(0, maxTrack);
  const m = a.length;
  const n = b.length;

  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    new Array<number>(n + 1).fill(0)
  );
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) dp[i][j] = dp[i + 1][j + 1] + 1;
      else dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const diffLines: string[] = [];
  let i = 0;
  let j = 0;
  let additions = 0;
  let deletions = 0;

  while (i < m && j < n) {
    if (a[i] === b[j]) {
      diffLines.push(` ${a[i]}`);
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      diffLines.push(`-${a[i]}`);
      deletions++;
      i++;
    } else {
      diffLines.push(`+${b[j]}`);
      additions++;
      j++;
    }
  }
  while (i < m) {
    diffLines.push(`-${a[i++]}`);
    deletions++;
  }
  while (j < n) {
    diffLines.push(`+${b[j++]}`);
    additions++;
  }

  // Keep changed lines plus 1 line of context around edits
  const changed = diffLines.map((l) => l.startsWith('+') || l.startsWith('-'));
  const compact: string[] = [];
  for (let k = 0; k < diffLines.length; k++) {
    const nearChange =
      changed[k] ||
      (k > 0 && changed[k - 1]) ||
      (k + 1 < diffLines.length && changed[k + 1]);
    if (nearChange) compact.push(diffLines[k]);
  }

  const patch = (compact.length > 0 ? compact : diffLines.slice(0, 20))
    .join('\n')
    .slice(0, 7600);

  return { additions, deletions, patch };
}

export function formatRelativeTimeTr(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return 'Az önce';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 45) return 'Az önce';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins} dk önce`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} sa önce`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} gün önce`;
  return new Date(ts).toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'short'
  });
}
