import { useEffect, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  History,
  Plus,
  Send,
  Terminal,
  Trash2
} from 'lucide-react';
import { playCommitSuccess, playTap } from '../utils/sound';

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

interface HeaderPair {
  id: string;
  key: string;
  value: string;
}

interface ApiResponseState {
  status: number;
  statusText: string;
  durationMs: number;
  sizeBytes: number;
  bodyText: string;
  isJson: boolean;
  headers: [string, string][];
}

interface HistoryEntry {
  method: HttpMethod;
  url: string;
  status: number;
  durationMs: number;
  at: string;
}

interface ApiTesterProps {
  onNotify: (msg: string) => void;
}

const METHOD_COLORS: Record<HttpMethod, string> = {
  GET: '#3FB950',
  POST: '#58A6FF',
  PUT: '#E3B341',
  PATCH: '#F18E33',
  DELETE: '#F85149'
};

const PRESETS: {
  name: string;
  method: HttpMethod;
  url: string;
  body?: string;
}[] = [
  {
    name: 'GitHub Profil',
    method: 'GET',
    url: 'https://api.github.com/users/samed1623'
  },
  {
    name: 'JSONPlaceholder',
    method: 'GET',
    url: 'https://jsonplaceholder.typicode.com/posts/1'
  },
  {
    name: 'POST Test',
    method: 'POST',
    url: 'https://jsonplaceholder.typicode.com/posts',
    body: JSON.stringify(
      {
        title: 'SamedHub Mini Postman',
        body: 'Mobilden gönderilen test isteği',
        userId: 1
      },
      null,
      2
    )
  },
  {
    name: 'Sağlık Kontrolü',
    method: 'GET',
    url: `${typeof window !== 'undefined' ? window.location.origin : 'https://samedbinay.cloud.run'}/healthz`
  }
];

const HISTORY_KEY = 'samedhub-api-history-v1';

export function ApiTester({ onNotify }: ApiTesterProps) {
  const [method, setMethod] = useState<HttpMethod>('GET');
  const [url, setUrl] = useState(PRESETS[0].url);
  const [headers, setHeaders] = useState<HeaderPair[]>([
    { id: 'h1', key: 'Accept', value: 'application/json' }
  ]);
  const [body, setBody] = useState(
    '{\n  "proje": "SamedHub",\n  "test": true\n}'
  );
  const [subTab, setSubTab] = useState<'headers' | 'body' | 'history'>('headers');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [response, setResponse] = useState<ApiResponseState | null>(null);
  const [respTab, setRespTab] = useState<'body' | 'headers'>('body');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>(() => {
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      if (raw) return JSON.parse(raw) as HistoryEntry[];
    } catch {
      // ignore
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, 8)));
    } catch {
      // ignore
    }
  }, [history]);

  const supportsBody = method === 'POST' || method === 'PUT' || method === 'PATCH';

  const buildCurl = () => {
    const parts = [`curl -X ${method} '${url.trim()}'`];
    for (const h of headers) {
      if (h.key.trim()) {
        parts.push(`-H '${h.key.trim()}: ${h.value.trim()}'`);
      }
    }
    if (supportsBody && body.trim()) {
      parts.push(`-H 'Content-Type: application/json'`);
      parts.push(`-d '${body.replace(/'/g, "'\\''")}'`);
    }
    return parts.join(' \\\n  ');
  };

  const copyValue = async (key: string, text: string, label: string) => {
    playTap(600);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onNotify(`${label} kopyalandı`);
      setTimeout(() => setCopiedKey((k) => (k === key ? null : k)), 1500);
    } catch {
      onNotify('Kopyalanamadı');
    }
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const targetUrl = url.trim();
    if (!/^https?:\/\/.+/.test(targetUrl)) {
      setError('Geçerli bir http:// veya https:// URL adresi gir.');
      return;
    }

    setError(null);
    setLoading(true);
    playTap(580);

    const hdrs: Record<string, string> = {};
    for (const h of headers) {
      if (h.key.trim()) hdrs[h.key.trim()] = h.value.trim();
    }
    if (supportsBody && !Object.keys(hdrs).some((k) => k.toLowerCase() === 'content-type')) {
      hdrs['Content-Type'] = 'application/json';
    }

    const start = performance.now();
    try {
      const res = await fetch(targetUrl, {
        method,
        headers: hdrs,
        body: supportsBody ? body : undefined
      });
      const durationMs = Math.round(performance.now() - start);
      const rawText = await res.text();
      const sizeBytes = new TextEncoder().encode(rawText).length;

      let formatted = rawText;
      let isJson = false;
      try {
        const parsed = JSON.parse(rawText);
        formatted = JSON.stringify(parsed, null, 2);
        isJson = true;
      } catch {
        // non-JSON text
      }

      const respHeaders: [string, string][] = [];
      res.headers.forEach((v, k) => respHeaders.push([k, v]));

      setResponse({
        status: res.status,
        statusText: res.statusText || (res.ok ? 'OK' : 'Hata'),
        durationMs,
        sizeBytes,
        bodyText: formatted,
        isJson,
        headers: respHeaders
      });

      setHistory((prev) => [
        {
          method,
          url: targetUrl,
          status: res.status,
          durationMs,
          at: new Date().toLocaleTimeString('tr-TR', {
            hour: '2-digit',
            minute: '2-digit'
          })
        },
        ...prev.filter((h) => !(h.method === method && h.url === targetUrl)).slice(0, 7)
      ]);
      playCommitSuccess();
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? `İstek başarısız: ${err.message} (CORS veya ağ engeli olabilir)`
          : 'İstek gönderilemedi.'
      );
    } finally {
      setLoading(false);
    }
  };

  const statusColor = !response
    ? 'var(--muted)'
    : response.status >= 200 && response.status < 300
      ? 'var(--accent)'
      : response.status >= 300 && response.status < 400
        ? 'var(--star)'
        : 'var(--danger)';

  return (
    <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 space-y-4 animate-spring">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-[var(--fg)]">
            Mini Postman — API İstek Test Aracı
          </h2>
          <p className="text-[11px] text-[var(--muted)] m-0">
            GET/POST/PUT/DELETE istekleri at, yanıt süresini ve JSON çıktısını incele.
          </p>
        </div>
        <button
          type="button"
          onClick={() => copyValue('curl', buildCurl(), 'cURL komutu')}
          className="btn-spring inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs font-medium text-[var(--fg)]"
        >
          {copiedKey === 'curl' ? (
            <Check className="h-3.5 w-3.5 text-[var(--accent)]" />
          ) : (
            <Terminal className="h-3.5 w-3.5 text-[var(--link)]" />
          )}
          <span>cURL Kopyala</span>
        </button>
      </div>

      {/* Quick Presets */}
      <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap pb-0.5">
        <span className="text-[11px] text-[var(--muted)] mr-1">Hazır:</span>
        {PRESETS.map((p) => (
          <button
            key={p.name}
            type="button"
            onClick={() => {
              playTap(520);
              setMethod(p.method);
              setUrl(p.url);
              if (p.body) {
                setBody(p.body);
                setSubTab('body');
              }
            }}
            className="btn-spring inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs text-[var(--muted)] hover:text-[var(--fg)]"
          >
            <span
              className="mono text-[10px] font-bold"
              style={{ color: METHOD_COLORS[p.method] }}
            >
              {p.method}
            </span>
            <span>{p.name}</span>
          </button>
        ))}
      </div>

      {/* Request Bar */}
      <form onSubmit={handleSend} className="flex flex-col sm:flex-row gap-2">
        <div className="flex gap-2 flex-1 min-w-0">
          <select
            value={method}
            onChange={(e) => setMethod(e.target.value as HttpMethod)}
            aria-label="HTTP Metodu"
            className="mono min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-xs font-bold outline-none"
            style={{ color: METHOD_COLORS[method] }}
          >
            {(['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as HttpMethod[]).map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <input
            type="url"
            required
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://api.example.com/v1/..."
            className="mono flex-1 min-w-0 min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--fg)] outline-none focus:border-[var(--link)]"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="btn-spring inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)] disabled:opacity-60"
        >
          <Send className="h-3.5 w-3.5" />
          <span>{loading ? 'Gönderiliyor...' : 'Gönder'}</span>
        </button>
      </form>

      {/* Request Config Sub-tabs */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-1.5 text-xs">
          {(
            [
              ['headers', `Başlıklar (${headers.length})`],
              ['body', 'JSON Gövde'],
              ['history', `Geçmiş (${history.length})`]
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                playTap(500);
                setSubTab(id);
              }}
              className="btn-spring rounded-lg border px-2.5 py-1 font-medium"
              style={{
                borderColor: subTab === id ? 'var(--accent)' : 'var(--border)',
                backgroundColor: subTab === id ? 'var(--surface-2)' : 'var(--bg)',
                color: subTab === id ? 'var(--fg)' : 'var(--muted)'
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {subTab === 'headers' && (
          <div className="space-y-2">
            {headers.map((h) => (
              <div key={h.id} className="flex items-center gap-2">
                <input
                  type="text"
                  value={h.key}
                  onChange={(e) =>
                    setHeaders((prev) =>
                      prev.map((item) =>
                        item.id === h.id ? { ...item, key: e.target.value } : item
                      )
                    )
                  }
                  placeholder="Header adı"
                  className="mono w-2/5 min-h-[36px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs text-[var(--fg)] outline-none"
                />
                <input
                  type="text"
                  value={h.value}
                  onChange={(e) =>
                    setHeaders((prev) =>
                      prev.map((item) =>
                        item.id === h.id ? { ...item, value: e.target.value } : item
                      )
                    )
                  }
                  placeholder="Değer"
                  className="mono flex-1 min-h-[36px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs text-[var(--fg)] outline-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    setHeaders((prev) => prev.filter((item) => item.id !== h.id))
                  }
                  className="btn-spring inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--danger)]"
                  aria-label="Başlığı sil"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                setHeaders((prev) => [
                  ...prev,
                  { id: `h_${Date.now()}`, key: '', value: '' }
                ])
              }
              className="btn-spring inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs text-[var(--link)]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Header Ekle</span>
            </button>
          </div>
        )}

        {subTab === 'body' && (
          <div className="space-y-1.5">
            {!supportsBody && (
              <p className="text-[11px] text-[var(--star)] m-0">
                Not: {method} isteklerinde gövde gönderilmez. POST, PUT veya PATCH seçebilirsin.
              </p>
            )}
            <textarea
              rows={5}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              spellCheck={false}
              className="mono w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 text-xs leading-relaxed text-[var(--fg)] outline-none focus:border-[var(--link)]"
            />
          </div>
        )}

        {subTab === 'history' && (
          <div className="space-y-1.5">
            {history.length === 0 ? (
              <p className="text-xs text-[var(--muted)] m-0">
                Henüz gönderilmiş istek yok.
              </p>
            ) : (
              history.map((h, i) => (
                <button
                  key={`${h.method}-${h.url}-${i}`}
                  type="button"
                  onClick={() => {
                    playTap(520);
                    setMethod(h.method);
                    setUrl(h.url);
                  }}
                  className="btn-spring w-full flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-left text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <History className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" />
                    <span
                      className="mono text-[11px] font-bold shrink-0"
                      style={{ color: METHOD_COLORS[h.method] }}
                    >
                      {h.method}
                    </span>
                    <span className="mono text-[var(--fg)] truncate">{h.url}</span>
                  </div>
                  <span className="mono text-[11px] text-[var(--muted)] shrink-0">
                    {h.status} · {h.durationMs}ms
                  </span>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-3 py-2 text-xs text-[var(--danger)]"
        >
          {error}
        </div>
      )}

      {/* Response Panel */}
      {response && (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] overflow-hidden animate-spring">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-2 text-xs">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className="mono rounded-md px-2 py-0.5 text-[11px] font-bold"
                style={{
                  color: statusColor,
                  backgroundColor: 'var(--bg)'
                }}
              >
                {response.status} {response.statusText}
              </span>
              <span className="inline-flex items-center gap-1 mono text-[11px] text-[var(--muted)]">
                <Clock className="h-3 w-3" />
                {response.durationMs} ms
              </span>
              <span className="mono text-[11px] text-[var(--muted)]">
                {response.sizeBytes >= 1024
                  ? `${(response.sizeBytes / 1024).toFixed(1)} KB`
                  : `${response.sizeBytes} B`}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setRespTab('body')}
                className="rounded-md px-2 py-0.5 text-[11px] font-medium"
                style={{
                  color: respTab === 'body' ? 'var(--fg)' : 'var(--muted)',
                  backgroundColor: respTab === 'body' ? 'var(--bg)' : 'transparent'
                }}
              >
                Gövde
              </button>
              <button
                type="button"
                onClick={() => setRespTab('headers')}
                className="rounded-md px-2 py-0.5 text-[11px] font-medium"
                style={{
                  color: respTab === 'headers' ? 'var(--fg)' : 'var(--muted)',
                  backgroundColor: respTab === 'headers' ? 'var(--bg)' : 'transparent'
                }}
              >
                Headers ({response.headers.length})
              </button>
              <button
                type="button"
                onClick={() => copyValue('resp', response.bodyText, 'Yanıt')}
                className="btn-spring inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)]"
                aria-label="Yanıtı kopyala"
              >
                {copiedKey === 'resp' ? (
                  <Check className="h-3 w-3 text-[var(--accent)]" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
              </button>
            </div>
          </div>

          {respTab === 'body' ? (
            <pre className="code-scroll m-0 max-h-72 overflow-auto p-3.5 mono text-xs leading-relaxed text-[var(--fg)] whitespace-pre-wrap break-words">
              {response.bodyText || '(Boş yanıt)'}
            </pre>
          ) : (
            <div className="max-h-64 overflow-auto divide-y divide-[var(--border)]/60 p-3 mono text-xs">
              {response.headers.map(([k, v]) => (
                <div key={k} className="flex items-start justify-between gap-3 py-1.5">
                  <span className="text-[var(--link)] shrink-0">{k}</span>
                  <span className="text-[var(--muted)] break-all text-right">{v}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
