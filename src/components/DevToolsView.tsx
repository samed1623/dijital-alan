import { useEffect, useMemo, useState } from 'react';
import {
  BookMarked,
  Bookmark,
  Braces,
  Check,
  Copy,
  ExternalLink,
  KeyRound,
  Play,
  Plus,
  RefreshCw,
  Regex,
  Send,
  Sparkles,
  Terminal,
  Trash2
} from 'lucide-react';
import {
  RESOURCE_CATEGORY_META,
  type DevResource,
  type Repo,
  type ResourceCategory
} from '../types';
import { playTap } from '../utils/sound';
import {
  CodePlayground,
  type CommitFromLabPayload,
  type PlaygroundPayload
} from './CodePlayground';
import { CheatSheets } from './CheatSheets';
import { ApiTester } from './ApiTester';
import type { CodeShotPayload } from './CodeShotModal';

export type ToolTab =
  | 'playground'
  | 'api'
  | 'sheets'
  | 'json'
  | 'regex'
  | 'encode'
  | 'gen'
  | 'resources';

interface DevToolsViewProps {
  resources: DevResource[];
  ownedRepos?: Repo[];
  currentUid: string | null;
  seeding: boolean;
  onOpenNewResource: () => void;
  onDeleteResource: (res: DevResource) => Promise<void>;
  onSeedLibrary: () => Promise<void>;
  onNotify: (msg: string) => void;
  requestedTab?: ToolTab | null;
  onConsumeRequestedTab?: () => void;
  playgroundPayload?: PlaygroundPayload | null;
  onConsumePlaygroundPayload?: () => void;
  onCommitToRepo?: (payload: CommitFromLabPayload) => Promise<void>;
  onCodeShot?: (payload: CodeShotPayload) => void;
  onSaveAsSnippet?: (data: {
    title: string;
    code: string;
    language: string;
  }) => Promise<void>;
}

const REGEX_PRESETS = [
  { name: 'E-posta', pattern: '[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}', flags: 'g' },
  { name: 'URL', pattern: 'https?:\\/\\/[^\\s]+', flags: 'g' },
  { name: 'Hex Renk', pattern: '#[0-9a-fA-F]{6}\\b', flags: 'g' },
  { name: 'SemVer', pattern: '\\bv?\\d+\\.\\d+\\.\\d+\\b', flags: 'g' }
];

function generateUuidV4(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function generateSecretToken(len = 32): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-';
  const arr = new Uint8Array(len);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => chars[b % chars.length]).join('');
}

function hexToRgb(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 'Geçersiz';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgb(${r}, ${g}, ${b})`;
}

function decodeBase64Url(segment: string): string {
  const padded = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const bin = atob(padded + '='.repeat(padLen));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function DevToolsView({
  resources,
  ownedRepos = [],
  currentUid,
  seeding,
  onOpenNewResource,
  onDeleteResource,
  onSeedLibrary,
  onNotify,
  requestedTab,
  onConsumeRequestedTab,
  playgroundPayload,
  onConsumePlaygroundPayload,
  onCommitToRepo,
  onCodeShot,
  onSaveAsSnippet
}: DevToolsViewProps) {
  const [tab, setTab] = useState<ToolTab>('playground');

  useEffect(() => {
    if (requestedTab) {
      setTab(requestedTab);
      onConsumeRequestedTab?.();
    }
  }, [requestedTab, onConsumeRequestedTab]);

  // JSON tool
  const [jsonInput, setJsonInput] = useState(
    '{"proje":"SamedHub","surum":"3.0","moduller":["kod-lab","kopya-kagitlari","snippet","repolar"],"aktif":true}'
  );
  const [jsonError, setJsonError] = useState<string | null>(null);

  // Regex tool
  const [regexPattern, setRegexPattern] = useState(REGEX_PRESETS[0].pattern);
  const [regexFlags, setRegexFlags] = useState('g');
  const [regexSample, setRegexSample] = useState(
    'İletişim: dev@samedhub.io veya bilgi@ornek.com — sürüm v3.0.0, renk #3FB950, link https://samedhub.io'
  );

  // Encode/Decode + JWT tool
  const [encodeInput, setEncodeInput] = useState('Merhaba Yazılımcı Dünyası!');
  const [encodeOutput, setEncodeOutput] = useState('');
  const [jwtInput, setJwtInput] = useState(
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJzYW1lZDE2MjMiLCJyb2xlIjoiZGV2ZWxvcGVyIiwiaWF0IjoxNzY2NjUwMDAwfQ.demo-signature'
  );

  // Generators
  const [uuidVal, setUuidVal] = useState(() => generateUuidV4());
  const [tokenVal, setTokenVal] = useState(() => generateSecretToken(32));
  const [hashInput, setHashInput] = useState('samedhub-v3');
  const [hashOutput, setHashOutput] = useState('');
  const [colorHex, setColorHex] = useState('#3FB950');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Resources filter
  const [resFilter, setResFilter] = useState<ResourceCategory | 'all'>('all');

  const copyText = async (key: string, text: string, label: string) => {
    playTap(620);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onNotify(`${label} kopyalandı`);
      setTimeout(() => setCopiedKey((k) => (k === key ? null : k)), 1500);
    } catch {
      onNotify('Kopyalanamadı');
    }
  };

  const handleJsonFormat = (spaces: number) => {
    playTap(560);
    try {
      const parsed = JSON.parse(jsonInput);
      setJsonInput(JSON.stringify(parsed, null, spaces));
      setJsonError(null);
      onNotify(spaces > 0 ? 'JSON biçimlendirildi' : 'JSON sıkıştırıldı');
    } catch (err: unknown) {
      setJsonError(err instanceof Error ? err.message : 'Geçersiz JSON');
    }
  };

  const regexResult = useMemo(() => {
    if (!regexPattern) {
      return {
        matches: [] as string[],
        error: null as string | null,
        parts: [{ text: regexSample, hit: false }]
      };
    }
    try {
      const safeFlags = regexFlags.includes('g') ? regexFlags : `${regexFlags}g`;
      const re = new RegExp(regexPattern, safeFlags);
      const matches: string[] = [];
      const parts: { text: string; hit: boolean }[] = [];
      let last = 0;
      let m: RegExpExecArray | null;
      let guard = 0;
      while ((m = re.exec(regexSample)) !== null && guard < 100) {
        guard++;
        if (m.index > last) {
          parts.push({ text: regexSample.slice(last, m.index), hit: false });
        }
        parts.push({ text: m[0], hit: true });
        matches.push(m[0]);
        last = m.index + m[0].length;
        if (m[0].length === 0) re.lastIndex++;
      }
      if (last < regexSample.length) {
        parts.push({ text: regexSample.slice(last), hit: false });
      }
      return { matches, error: null, parts };
    } catch (err: unknown) {
      return {
        matches: [],
        error: err instanceof Error ? err.message : 'Geçersiz Regex',
        parts: [{ text: regexSample, hit: false }]
      };
    }
  }, [regexPattern, regexFlags, regexSample]);

  const jwtDecoded = useMemo(() => {
    const trimmed = jwtInput.trim();
    if (!trimmed) return null;
    const segments = trimmed.split('.');
    if (segments.length < 2) return { error: 'Geçerli bir JWT 3 parçadan (header.payload.sig) oluşur.' };
    try {
      const header = JSON.stringify(JSON.parse(decodeBase64Url(segments[0])), null, 2);
      const payload = JSON.stringify(JSON.parse(decodeBase64Url(segments[1])), null, 2);
      return { header, payload, error: null };
    } catch {
      return { error: 'JWT başlık veya gövdesi çözümlenemedi.' };
    }
  }, [jwtInput]);

  const runEncode = (mode: 'b64e' | 'b64d' | 'urle' | 'urld') => {
    playTap(560);
    try {
      if (mode === 'b64e') {
        const bytes = new TextEncoder().encode(encodeInput);
        let bin = '';
        bytes.forEach((b) => (bin += String.fromCharCode(b)));
        setEncodeOutput(btoa(bin));
      } else if (mode === 'b64d') {
        const bin = atob(encodeInput.trim());
        const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
        setEncodeOutput(new TextDecoder().decode(bytes));
      } else if (mode === 'urle') {
        setEncodeOutput(encodeURIComponent(encodeInput));
      } else {
        setEncodeOutput(decodeURIComponent(encodeInput));
      }
    } catch {
      setEncodeOutput('Hata: Girdi bu dönüşüm için geçersiz.');
    }
  };

  const computeSha256 = async () => {
    playTap(600);
    try {
      const data = new TextEncoder().encode(hashInput);
      const buf = await crypto.subtle.digest('SHA-256', data);
      const hex = Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      setHashOutput(hex);
    } catch {
      setHashOutput('Tarayıcı Web Crypto API desteklemiyor.');
    }
  };

  const filteredResources = useMemo(() => {
    if (resFilter === 'all') return resources;
    return resources.filter((r) => r.category === resFilter);
  }, [resources, resFilter]);

  return (
    <div className="space-y-4 animate-spring">
      {/* Header */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
        <div className="space-y-1">
          <p className="mono text-xs text-[var(--link)]">Laboratuvar &amp; Referans</p>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--fg)]">
            Kod Lab, Kopya Kağıtları &amp; Araçlar
          </h1>
          <p className="text-xs sm:text-sm text-[var(--muted)]">
            Tarayıcıda canlı kod çalıştır, Git/Terminal/HTTP/Big-O referanslarına bak,
            JSON/Regex/JWT/Hash araçlarını ve kaynak arşivini kullan.
          </p>
        </div>

        {/* Tool Switcher Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 whitespace-nowrap">
          {(
            [
              ['playground', 'Kod Lab', Play],
              ['api', 'API Test', Send],
              ['sheets', 'Kopya Kağıtları', BookMarked],
              ['json', 'JSON', Braces],
              ['regex', 'Regex', Regex],
              ['encode', 'Base64 / JWT', Terminal],
              ['gen', 'UUID & Hash', KeyRound],
              ['resources', `Kaynaklar (${resources.length})`, Bookmark]
            ] as const
          ).map(([id, label, Icon]) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  playTap(520);
                  setTab(id);
                }}
                className="btn-spring inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold"
                style={{
                  borderColor: active ? 'var(--accent)' : 'var(--border)',
                  backgroundColor: active ? 'var(--surface-2)' : 'var(--bg)',
                  color: active ? 'var(--fg)' : 'var(--muted)'
                }}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* TAB: CODE PLAYGROUND */}
      {tab === 'playground' && (
        <CodePlayground
          incoming={playgroundPayload}
          onConsumeIncoming={onConsumePlaygroundPayload}
          ownedRepos={ownedRepos}
          onCommitToRepo={onCommitToRepo}
          onCodeShot={onCodeShot}
          onSaveAsSnippet={onSaveAsSnippet}
          onNotify={onNotify}
        />
      )}

      {/* TAB: MINI POSTMAN API TESTER */}
      {tab === 'api' && <ApiTester onNotify={onNotify} />}

      {/* TAB: CHEAT SHEETS */}
      {tab === 'sheets' && <CheatSheets onNotify={onNotify} />}

      {/* TAB: JSON */}
      {tab === 'json' && (
        <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3 animate-spring">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[var(--fg)]">
              JSON Biçimlendirici &amp; Doğrulayıcı
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleJsonFormat(2)}
                className="btn-spring min-h-[34px] rounded-xl bg-[var(--accent)] px-3 py-1 text-xs font-semibold text-[var(--accent-fg)]"
              >
                Biçimlendir
              </button>
              <button
                type="button"
                onClick={() => handleJsonFormat(0)}
                className="btn-spring min-h-[34px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-1 text-xs font-medium text-[var(--fg)]"
              >
                Sıkıştır
              </button>
              <button
                type="button"
                onClick={() => copyText('json', jsonInput, 'JSON')}
                className="btn-spring min-h-[34px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs text-[var(--fg)]"
              >
                {copiedKey === 'json' ? (
                  <Check className="h-3.5 w-3.5 text-[var(--accent)]" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </div>

          {jsonError && (
            <div
              role="alert"
              className="rounded-xl border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-3 py-2 mono text-xs text-[var(--danger)]"
            >
              {jsonError}
            </div>
          )}

          <textarea
            rows={10}
            value={jsonInput}
            onChange={(e) => {
              setJsonInput(e.target.value);
              setJsonError(null);
            }}
            spellCheck={false}
            className="mono w-full rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3.5 text-xs leading-relaxed text-[var(--fg)] outline-none focus:border-[var(--link)]"
          />
        </section>
      )}

      {/* TAB: REGEX */}
      {tab === 'regex' && (
        <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3.5 animate-spring">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[var(--fg)]">
              Canlı Regex Laboratuvarı
            </h2>
            <span className="mono text-xs text-[var(--accent)]">
              {regexResult.matches.length} eşleşme
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {REGEX_PRESETS.map((p) => (
              <button
                key={p.name}
                type="button"
                onClick={() => {
                  playTap(540);
                  setRegexPattern(p.pattern);
                  setRegexFlags(p.flags);
                }}
                className="btn-spring rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs text-[var(--muted)] hover:text-[var(--fg)]"
              >
                {p.name}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={regexPattern}
              onChange={(e) => setRegexPattern(e.target.value)}
              placeholder="Desen..."
              className="mono flex-1 min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--fg)] outline-none focus:border-[var(--link)]"
            />
            <input
              type="text"
              value={regexFlags}
              onChange={(e) =>
                setRegexFlags(e.target.value.replace(/[^gimsuy]/g, ''))
              }
              maxLength={4}
              aria-label="Regex bayrakları"
              className="mono w-16 min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-center text-xs text-[var(--accent)] outline-none"
            />
          </div>

          {regexResult.error && (
            <div className="rounded-xl border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-3 py-2 text-xs text-[var(--danger)]">
              {regexResult.error}
            </div>
          )}

          <textarea
            rows={3}
            value={regexSample}
            onChange={(e) => setRegexSample(e.target.value)}
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 text-xs leading-relaxed text-[var(--fg)] outline-none focus:border-[var(--link)]"
          />

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3.5 text-xs leading-6 text-[var(--fg)] break-words">
            {regexResult.parts.map((part, idx) =>
              part.hit ? (
                <mark
                  key={idx}
                  className="rounded px-1 py-0.5 font-semibold"
                  style={{
                    backgroundColor: 'rgba(63,185,80,0.28)',
                    color: 'var(--fg)'
                  }}
                >
                  {part.text}
                </mark>
              ) : (
                <span key={idx}>{part.text}</span>
              )
            )}
          </div>
        </section>
      )}

      {/* TAB: BASE64 / URL / JWT */}
      {tab === 'encode' && (
        <div className="space-y-4 animate-spring">
          <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3.5">
            <h2 className="text-sm font-semibold text-[var(--fg)]">
              Base64 &amp; URL Dönüştürücü
            </h2>
            <textarea
              rows={3}
              value={encodeInput}
              onChange={(e) => setEncodeInput(e.target.value)}
              placeholder="Metin veya kodlanmış veri gir..."
              className="mono w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 text-xs text-[var(--fg)] outline-none focus:border-[var(--link)]"
            />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => runEncode('b64e')}
                className="btn-spring min-h-[38px] rounded-xl bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-fg)]"
              >
                Base64 Kodla
              </button>
              <button
                type="button"
                onClick={() => runEncode('b64d')}
                className="btn-spring min-h-[38px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs font-medium text-[var(--fg)]"
              >
                Base64 Çöz
              </button>
              <button
                type="button"
                onClick={() => runEncode('urle')}
                className="btn-spring min-h-[38px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs font-medium text-[var(--fg)]"
              >
                URL Kodla
              </button>
              <button
                type="button"
                onClick={() => runEncode('urld')}
                className="btn-spring min-h-[38px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs font-medium text-[var(--fg)]"
              >
                URL Çöz
              </button>
            </div>
            {encodeOutput && (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3 space-y-2">
                <div className="flex items-center justify-between text-[11px] text-[var(--muted)]">
                  <span>Çıktı</span>
                  <button
                    type="button"
                    onClick={() => copyText('enc', encodeOutput, 'Çıktı')}
                    className="btn-spring inline-flex items-center gap-1 text-[var(--link)]"
                  >
                    <Copy className="h-3 w-3" />
                    <span>Kopyala</span>
                  </button>
                </div>
                <p className="mono text-xs text-[var(--fg)] break-all m-0">
                  {encodeOutput}
                </p>
              </div>
            )}
          </section>

          {/* Local JWT Inspector */}
          <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[var(--fg)]">
                JWT Çözücü (Tarayıcı İçi)
              </h2>
              <span className="text-[11px] text-[var(--muted)]">
                Yalnızca önizleme · imza doğrulamaz
              </span>
            </div>
            <textarea
              rows={2}
              value={jwtInput}
              onChange={(e) => setJwtInput(e.target.value)}
              spellCheck={false}
              placeholder="JWT token yapıştır..."
              className="mono w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 text-xs text-[var(--fg)] outline-none focus:border-[var(--link)]"
            />
            {jwtDecoded?.error ? (
              <div className="rounded-xl border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-3 py-2 text-xs text-[var(--danger)]">
                {jwtDecoded.error}
              </div>
            ) : jwtDecoded ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3 space-y-1">
                  <div className="text-[11px] font-semibold text-[var(--link)]">
                    HEADER
                  </div>
                  <pre className="m-0 mono text-xs text-[var(--fg)] overflow-x-auto">
                    {jwtDecoded.header}
                  </pre>
                </div>
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3 space-y-1">
                  <div className="text-[11px] font-semibold text-[var(--accent)]">
                    PAYLOAD
                  </div>
                  <pre className="m-0 mono text-xs text-[var(--fg)] overflow-x-auto">
                    {jwtDecoded.payload}
                  </pre>
                </div>
              </div>
            ) : null}
          </section>
        </div>
      )}

      {/* TAB: UUID, TOKEN, SHA-256 & COLOR */}
      {tab === 'gen' && (
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 animate-spring">
          <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[var(--fg)]">
                UUID v4 &amp; Token
              </h2>
              <button
                type="button"
                onClick={() => {
                  playTap(580);
                  setUuidVal(generateUuidV4());
                  setTokenVal(generateSecretToken(32));
                }}
                className="btn-spring inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)]"
                aria-label="Yenile"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="space-y-2">
              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-2.5 flex items-center justify-between gap-2">
                <span className="mono text-[11px] text-[var(--fg)] truncate">
                  {uuidVal}
                </span>
                <button
                  type="button"
                  onClick={() => copyText('uuid', uuidVal, 'UUID')}
                  className="btn-spring shrink-0 text-[var(--link)] text-xs"
                >
                  {copiedKey === 'uuid' ? (
                    <Check className="h-3.5 w-3.5 text-[var(--accent)]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-2.5 flex items-center justify-between gap-2">
                <span className="mono text-[11px] text-[var(--fg)] truncate">
                  {tokenVal}
                </span>
                <button
                  type="button"
                  onClick={() => copyText('tok', tokenVal, 'Token')}
                  className="btn-spring shrink-0 text-[var(--link)] text-xs"
                >
                  {copiedKey === 'tok' ? (
                    <Check className="h-3.5 w-3.5 text-[var(--accent)]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3">
            <h2 className="text-sm font-semibold text-[var(--fg)]">
              SHA-256 &amp; Renk
            </h2>
            <div className="flex gap-2">
              <input
                type="text"
                value={hashInput}
                onChange={(e) => setHashInput(e.target.value)}
                placeholder="Hash metni..."
                className="mono flex-1 min-h-[38px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs text-[var(--fg)] outline-none"
              />
              <button
                type="button"
                onClick={computeSha256}
                className="btn-spring rounded-xl bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-fg)]"
              >
                Hash
              </button>
            </div>
            {hashOutput && (
              <button
                type="button"
                onClick={() => copyText('sha', hashOutput, 'SHA-256')}
                className="w-full text-left rounded-xl border border-[var(--border)] bg-[var(--bg)] p-2.5 mono text-[11px] text-[var(--muted)] break-all"
              >
                {hashOutput}
              </button>
            )}

            <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--border)]">
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={colorHex}
                  onChange={(e) => setColorHex(e.target.value)}
                  className="h-8 w-8 cursor-pointer rounded-lg border-0 bg-transparent"
                  aria-label="Renk seç"
                />
                <div className="mono text-[11px]">
                  <div className="text-[var(--fg)] font-semibold">
                    {colorHex.toUpperCase()}
                  </div>
                  <div className="text-[var(--muted)]">{hexToRgb(colorHex)}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => copyText('col', colorHex.toUpperCase(), 'HEX renk')}
                className="btn-spring rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs text-[var(--fg)]"
              >
                Kopyala
              </button>
            </div>
          </div>
        </section>
      )}

      {/* TAB: DEVELOPER RESOURCES */}
      {tab === 'resources' && (
        <section className="space-y-3.5 animate-spring">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap">
              <button
                type="button"
                onClick={() => setResFilter('all')}
                className="btn-spring min-h-[32px] rounded-full border px-3 py-1 text-xs font-medium"
                style={{
                  borderColor:
                    resFilter === 'all' ? 'var(--accent)' : 'var(--border)',
                  backgroundColor:
                    resFilter === 'all' ? 'var(--surface-2)' : 'var(--surface)',
                  color: resFilter === 'all' ? 'var(--fg)' : 'var(--muted)'
                }}
              >
                Tümü
              </button>
              {(Object.keys(RESOURCE_CATEGORY_META) as ResourceCategory[]).map(
                (cat) => {
                  const meta = RESOURCE_CATEGORY_META[cat];
                  const active = resFilter === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setResFilter(cat)}
                      className="btn-spring min-h-[32px] rounded-full border px-3 py-1 text-xs font-medium"
                      style={{
                        borderColor: active ? meta.fg : 'var(--border)',
                        backgroundColor: active ? meta.bg : 'var(--surface)',
                        color: active ? meta.fg : 'var(--muted)'
                      }}
                    >
                      {meta.text}
                    </button>
                  );
                }
              )}
            </div>

            <button
              type="button"
              onClick={onOpenNewResource}
              className="btn-spring inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-[var(--accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-fg)]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Kaynak Ekle</span>
            </button>
          </div>

          {filteredResources.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)]/60 p-7 text-center space-y-3">
              <Bookmark className="mx-auto h-8 w-8 text-[var(--muted)]" />
              <p className="text-xs text-[var(--muted)]">
                Henüz kayıtlı geliştirici kaynağı yok.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={onOpenNewResource}
                  className="btn-spring rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)]"
                >
                  + İlk Kaynağı Ekle
                </button>
                {resources.length === 0 && (
                  <button
                    type="button"
                    disabled={seeding}
                    onClick={onSeedLibrary}
                    className="btn-spring inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs font-semibold text-[var(--fg)]"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[var(--star)]" />
                    <span>{seeding ? 'Kuruluyor...' : 'Hazır Kütüphaneyi Kur'}</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filteredResources.map((res) => {
                const meta =
                  RESOURCE_CATEGORY_META[res.category] ||
                  RESOURCE_CATEGORY_META.dokuman;
                const isOwner = Boolean(currentUid && res.ownerId === currentUid);
                return (
                  <article
                    key={res.id}
                    className="repo-card rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <a
                          href={res.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--link)] no-underline hover:underline"
                        >
                          <span>{res.title}</span>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                        </a>
                        <span
                          className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold"
                          style={{ backgroundColor: meta.bg, color: meta.fg }}
                        >
                          {meta.text}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--muted)] leading-relaxed">
                        {res.note}
                      </p>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-[var(--muted)] pt-2 border-t border-[var(--border)]/70">
                      <span className="truncate mono">
                        {res.url.replace(/^https?:\/\//, '')}
                      </span>
                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => onDeleteResource(res)}
                          className="btn-spring text-[var(--danger)] p-1 shrink-0"
                          aria-label="Kaynağı sil"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
