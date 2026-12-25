import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Eye,
  FileText,
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  Terminal,
  Trash2
} from 'lucide-react';
import { playCommitSuccess, playTap } from '../utils/sound';
import { MarkdownView } from './MarkdownView';

export interface PlaygroundPayload {
  mode: 'web' | 'js' | 'md';
  code: string;
  title?: string;
}

interface CodePlaygroundProps {
  incoming?: PlaygroundPayload | null;
  onConsumeIncoming?: () => void;
  onNotify: (msg: string) => void;
}

interface ConsoleEntry {
  kind: 'log' | 'warn' | 'error' | 'info';
  text: string;
}

const WEB_TEMPLATES: { name: string; code: string }[] = [
  {
    name: 'Animasyonlu Kart',
    code: `<!DOCTYPE html>
<html lang="tr">
<head>
<style>
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #0d1117; font-family: system-ui, sans-serif; color: #f0f6fc; }
  .card { width: 240px; padding: 22px; border-radius: 20px; background: #161b22; border: 1px solid #30363d; text-align: center; transition: transform .3s cubic-bezier(.34,1.56,.64,1); cursor: pointer; }
  .card:active { transform: scale(.94) rotate(-1deg); }
  .badge { display: inline-block; padding: 4px 10px; border-radius: 99px; background: rgba(63,185,80,.18); color: #3fb950; font-size: 12px; font-weight: 600; }
  button { margin-top: 14px; border: 0; border-radius: 12px; padding: 10px 18px; background: #3fb950; color: #08130b; font-weight: 700; cursor: pointer; }
</style>
</head>
<body>
  <div class="card" id="box">
    <span class="badge">Canlı Önizleme</span>
    <h2 style="margin:12px 0 6px;font-size:18px;">SamedHub Lab</h2>
    <p id="cnt" style="margin:0;color:#8b949e;font-size:13px;">Tıklama: 0</p>
    <button onclick="artir()">Tıkla +1</button>
  </div>
  <script>
    let n = 0;
    function artir() {
      n++;
      document.getElementById('cnt').textContent = 'Tıklama: ' + n;
    }
  </script>
</body>
</html>`
  },
  {
    name: 'Canvas Dalga',
    code: `<!DOCTYPE html>
<html>
<body style="margin:0;background:#0d1117;overflow:hidden;">
<canvas id="c" style="display:block;width:100vw;height:100vh;"></canvas>
<script>
  const c = document.getElementById('c');
  const ctx = c.getContext('2d');
  let t = 0;
  function draw() {
    c.width = innerWidth; c.height = innerHeight;
    ctx.clearRect(0, 0, c.width, c.height);
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      for (let x = 0; x <= c.width; x += 6) {
        const y = c.height / 2 + Math.sin(x * 0.015 + t + k) * (24 + k * 10);
        x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.strokeStyle = ['#3fb950', '#58a6ff', '#e3b341'][k];
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    t += 0.04;
    requestAnimationFrame(draw);
  }
  draw();
</script>
</body>
</html>`
  }
];

const JS_TEMPLATES: { name: string; code: string }[] = [
  {
    name: 'Algoritma Testi',
    code: `// Fibonacci & Dizi İstatistikleri
function fib(n) {
  const arr = [0, 1];
  for (let i = 2; i < n; i++) arr.push(arr[i - 1] + arr[i - 2]);
  return arr.slice(0, n);
}

const seri = fib(10);
console.log("İlk 10 Fibonacci:", seri.join(", "));
console.log("Toplam:", seri.reduce((a, b) => a + b, 0));`
  },
  {
    name: 'Veri Gruplama',
    code: `const repolar = [
  { ad: "mobil-ui", dil: "TypeScript", yildiz: 14 },
  { ad: "api-kit", dil: "Go", yildiz: 9 },
  { ad: "oyun-motor", dil: "TypeScript", yildiz: 21 }
];

const tsToplam = repolar
  .filter((r) => r.dil === "TypeScript")
  .reduce((acc, r) => acc + r.yildiz, 0);

console.log("TypeScript toplam yıldız:", tsToplam);
console.log("En popüler:", repolar.sort((a, b) => b.yildiz - a.yildiz)[0].ad);`
  }
];

const MD_TEMPLATES: { name: string; code: string }[] = [
  {
    name: 'README Şablonu',
    code: `# Proje Adı\n\nKısa ve net proje açıklaması.\n\n## Özellikler\n- Mobil öncelikli arayüz\n- Hızlı kurulum ve sıfır bağımlılık\n\n## Kurulum\n\`\`\`bash\nbun install\nbun run dev\n\`\`\``
  },
  {
    name: 'Sürüm Notu',
    code: `# v5.0.0 — Mega Güncelleme\n\n## Yenilikler\n- Pull Request ve tek tıkla Merge\n- Carbon tarzı PNG Kod Kartı\n- Mini Postman API test aracı\n\n> Detaylar için **SamedHub** dokümanına göz at.`
  }
];

function buildJsRunnerHtml(code: string, runId: string): string {
  const safeCode = JSON.stringify(code);
  const safeId = JSON.stringify(runId);
  return `<!DOCTYPE html><html><body><script>
    const RUN_ID = ${safeId};
    const send = (kind, text) => parent.postMessage({ source: 'samedhub-runner', runId: RUN_ID, kind, text }, '*');
    const fmt = (v) => {
      if (typeof v === 'string') return v;
      try { return JSON.stringify(v, null, 2); } catch { return String(v); }
    };
    console.log = (...args) => send('log', args.map(fmt).join(' '));
    console.warn = (...args) => send('warn', args.map(fmt).join(' '));
    console.error = (...args) => send('error', args.map(fmt).join(' '));
    const start = performance.now();
    try {
      const fn = new Function(${safeCode});
      const res = fn();
      if (res !== undefined) send('log', '↳ ' + fmt(res));
      send('info', 'Tamamlandı (' + (performance.now() - start).toFixed(1) + ' ms)');
    } catch (err) {
      send('error', err && err.message ? err.message : String(err));
    }
  <\/script></body></html>`;
}

export function CodePlayground({
  incoming,
  onConsumeIncoming,
  onNotify
}: CodePlaygroundProps) {
  const [mode, setMode] = useState<'web' | 'js' | 'md'>('js');
  const [webCode, setWebCode] = useState(WEB_TEMPLATES[0].code);
  const [jsCode, setJsCode] = useState(JS_TEMPLATES[0].code);
  const [mdCode, setMdCode] = useState(MD_TEMPLATES[0].code);
  const [webPreviewSrc, setWebPreviewSrc] = useState(WEB_TEMPLATES[0].code);
  const [expandedWeb, setExpandedWeb] = useState(false);
  const [jsRunnerSrc, setJsRunnerSrc] = useState('');
  const [logs, setLogs] = useState<ConsoleEntry[]>([]);
  const [copied, setCopied] = useState(false);
  const activeRunIdRef = useRef<string>('');

  // Handle incoming code from SnippetLibrary or CodeViewer
  useEffect(() => {
    if (!incoming) return;
    setMode(incoming.mode);
    if (incoming.mode === 'web') {
      setWebCode(incoming.code);
      setWebPreviewSrc(incoming.code);
    } else if (incoming.mode === 'md') {
      setMdCode(incoming.code);
    } else {
      setJsCode(incoming.code);
      runJsCode(incoming.code);
    }
    onConsumeIncoming?.();
  }, [incoming, onConsumeIncoming]);

  // Listen to isolated sandbox console output
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      const data = e.data;
      if (
        !data ||
        typeof data !== 'object' ||
        data.source !== 'samedhub-runner' ||
        data.runId !== activeRunIdRef.current
      ) {
        return;
      }
      setLogs((prev) => [
        ...prev.slice(-60),
        { kind: data.kind || 'log', text: String(data.text ?? '') }
      ]);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const runJsCode = (codeToRun: string) => {
    const id = `run_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    activeRunIdRef.current = id;
    setLogs([]);
    setJsRunnerSrc(buildJsRunnerHtml(codeToRun, id));
  };

  const handleRun = () => {
    playCommitSuccess();
    if (mode === 'web') {
      setWebPreviewSrc(webCode);
      onNotify('Web önizleme güncellendi');
    } else if (mode === 'md') {
      onNotify('Markdown canlı önizleme güncel');
    } else {
      runJsCode(jsCode);
    }
  };

  const activeCode = mode === 'web' ? webCode : mode === 'md' ? mdCode : jsCode;
  const templates = useMemo(
    () =>
      mode === 'web'
        ? WEB_TEMPLATES
        : mode === 'md'
          ? MD_TEMPLATES
          : JS_TEMPLATES,
    [mode]
  );

  const handleCopy = async () => {
    playTap(600);
    try {
      await navigator.clipboard.writeText(activeCode);
      setCopied(true);
      onNotify('Kod kopyalandı');
      setTimeout(() => setCopied(false), 1500);
    } catch {
      onNotify('Kopyalanamadı');
    }
  };

  const handleDownloadCode = () => {
    playTap(580);
    const ext = mode === 'web' ? 'html' : mode === 'md' ? 'md' : 'js';
    const blob = new Blob([activeCode], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `samedhub-lab.${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    onNotify(`samedhub-lab.${ext} indirildi`);
  };

  return (
    <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 space-y-3.5 animate-spring">
      {/* Mode Switch + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--bg)] p-1 text-xs">
          <button
            type="button"
            onClick={() => {
              playTap(520);
              setMode('js');
            }}
            className="btn-spring inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-semibold"
            style={{
              backgroundColor: mode === 'js' ? 'var(--surface-2)' : 'transparent',
              color: mode === 'js' ? 'var(--fg)' : 'var(--muted)'
            }}
          >
            <Terminal className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span>JS</span>
          </button>
          <button
            type="button"
            onClick={() => {
              playTap(540);
              setMode('web');
            }}
            className="btn-spring inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-semibold"
            style={{
              backgroundColor: mode === 'web' ? 'var(--surface-2)' : 'transparent',
              color: mode === 'web' ? 'var(--fg)' : 'var(--muted)'
            }}
          >
            <Eye className="h-3.5 w-3.5 text-[var(--link)]" />
            <span>HTML/CSS</span>
          </button>
          <button
            type="button"
            onClick={() => {
              playTap(560);
              setMode('md');
            }}
            className="btn-spring inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-semibold"
            style={{
              backgroundColor: mode === 'md' ? 'var(--surface-2)' : 'transparent',
              color: mode === 'md' ? 'var(--fg)' : 'var(--muted)'
            }}
          >
            <FileText className="h-3.5 w-3.5 text-[var(--star)]" />
            <span>Markdown</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleDownloadCode}
            className="btn-spring inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)]"
            aria-label="Dosya indir"
            title="Dosya olarak indir"
          >
            <Download className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="btn-spring inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)]"
            aria-label="Kodu kopyala"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-[var(--accent)]" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
          </button>
          {mode !== 'md' && (
            <button
              type="button"
              onClick={handleRun}
              className="btn-spring inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-fg)]"
            >
              <Play className="h-3.5 w-3.5" fill="currentColor" />
              <span>Çalıştır</span>
            </button>
          )}
        </div>
      </div>

      {/* Template Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap pb-0.5">
        <span className="text-[11px] text-[var(--muted)] mr-1">Şablon:</span>
        {templates.map((tpl) => (
          <button
            key={tpl.name}
            type="button"
            onClick={() => {
              playTap(500);
              if (mode === 'web') {
                setWebCode(tpl.code);
                setWebPreviewSrc(tpl.code);
              } else if (mode === 'md') {
                setMdCode(tpl.code);
              } else {
                setJsCode(tpl.code);
                runJsCode(tpl.code);
              }
            }}
            className="btn-spring rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs text-[var(--muted)] hover:text-[var(--fg)]"
          >
            {tpl.name}
          </button>
        ))}
        <button
          type="button"
          onClick={() => {
            playTap(420);
            if (mode === 'web') setWebCode(WEB_TEMPLATES[0].code);
            else if (mode === 'md') setMdCode(MD_TEMPLATES[0].code);
            else setJsCode(JS_TEMPLATES[0].code);
          }}
          className="btn-spring inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 py-1 text-xs text-[var(--muted)]"
          title="Sıfırla"
        >
          <RotateCcw className="h-3 w-3" />
        </button>
      </div>

      {/* Editor */}
      <textarea
        rows={mode === 'web' ? 10 : 8}
        value={activeCode}
        onChange={(e) => {
          if (mode === 'web') setWebCode(e.target.value);
          else if (mode === 'md') setMdCode(e.target.value);
          else setJsCode(e.target.value);
        }}
        spellCheck={false}
        className="mono w-full rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3.5 text-xs leading-relaxed text-[var(--fg)] outline-none focus:border-[var(--accent)]"
      />

      {/* Output Area */}
      {mode === 'web' ? (
        <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg)]">
          <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface-2)] px-3 py-1.5 text-[11px] text-[var(--muted)]">
            <span>İzole Canlı Önizleme</span>
            <div className="flex items-center gap-2">
              <span className="mono text-[var(--accent)]">sandbox</span>
              <button
                type="button"
                onClick={() => {
                  playTap(520);
                  setExpandedWeb((v) => !v);
                }}
                className="inline-flex items-center gap-1 text-[var(--fg)]"
                aria-label="Önizleme boyutunu değiştir"
              >
                {expandedWeb ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </div>
          <iframe
            title="Canlı HTML Önizleme"
            sandbox="allow-scripts"
            srcDoc={webPreviewSrc}
            className={`w-full border-0 bg-[#0d1117] transition-all ${expandedWeb ? 'h-[420px]' : 'h-60'}`}
          />
        </div>
      ) : mode === 'md' ? (
        <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg)]">
          <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface-2)] px-3 py-1.5 text-[11px] text-[var(--muted)]">
            <span>Canlı Markdown Önizleme</span>
            <span className="mono text-[var(--star)]">README.md</span>
          </div>
          <div className="p-4">
            <MarkdownView content={mdCode} />
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg)]">
          <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface-2)] px-3 py-1.5 text-[11px] text-[var(--muted)]">
            <span>Konsol Çıktısı</span>
            {logs.length > 0 && (
              <button
                type="button"
                onClick={() => setLogs([])}
                className="inline-flex items-center gap-1 text-[var(--muted)] hover:text-[var(--fg)]"
              >
                <Trash2 className="h-3 w-3" />
                <span>Temizle</span>
              </button>
            )}
          </div>
          <div className="min-h-[104px] max-h-56 overflow-y-auto p-3 mono text-xs space-y-1.5">
            {logs.length === 0 ? (
              <p className="text-[var(--muted)] m-0">
                Çıktıyı görmek için yukarıdan <strong>Çalıştır</strong> butonuna dokun.
              </p>
            ) : (
              logs.map((entry, idx) => (
                <div
                  key={idx}
                  className="whitespace-pre-wrap break-words"
                  style={{
                    color:
                      entry.kind === 'error'
                        ? 'var(--danger)'
                        : entry.kind === 'warn'
                          ? 'var(--star)'
                          : entry.kind === 'info'
                            ? 'var(--accent)'
                            : 'var(--fg)'
                  }}
                >
                  {entry.text}
                </div>
              ))
            )}
          </div>
          {jsRunnerSrc && (
            <iframe
              title="JS Sandbox Runner"
              sandbox="allow-scripts"
              srcDoc={jsRunnerSrc}
              className="hidden"
            />
          )}
        </div>
      )}
    </section>
  );
}
