import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Camera,
  Check,
  Columns2,
  Copy,
  Download,
  Eye,
  FileCode2,
  FileText,
  FolderOpen,
  Maximize2,
  Minimize2,
  Monitor,
  Play,
  RotateCcw,
  Save,
  Smartphone,
  Terminal,
  Trash2,
  Zap
} from 'lucide-react';
import { playCommitSuccess, playTap } from '../utils/sound';
import { MarkdownView } from './MarkdownView';
import { RichCodeEditor } from './RichCodeEditor';
import type { CodeShotPayload } from './CodeShotModal';

export interface PlaygroundPayload {
  mode: 'web' | 'js' | 'md';
  code: string;
  title?: string;
}

interface CodePlaygroundProps {
  incoming?: PlaygroundPayload | null;
  onConsumeIncoming?: () => void;
  onCodeShot?: (payload: CodeShotPayload) => void;
  onSaveAsSnippet?: (data: {
    title: string;
    code: string;
    language: string;
  }) => Promise<void>;
  onNotify: (msg: string) => void;
}

interface ConsoleEntry {
  kind: 'log' | 'warn' | 'error' | 'info' | 'table';
  text: string;
  time: string;
}

interface WebFiles {
  html: string;
  css: string;
  js: string;
}

interface SavedLabProject {
  id: string;
  name: string;
  mode: 'web' | 'js' | 'md';
  web: WebFiles;
  js: string;
  md: string;
  updatedAt: string;
}

const DRAFT_KEY = 'samedhub-kodlab-draft-v2';
const SAVED_KEY = 'samedhub-kodlab-saved-v1';

const WEB_TEMPLATES: { name: string; files: WebFiles }[] = [
  {
    name: '3D İnteraktif Kart',
    files: {
      html: `<div class="stage">
  <div class="card" id="card">
    <span class="pill">SamedHub Pro Lab</span>
    <h2>Canlı 3D Kart</h2>
    <p id="status">Tıklama: 0 · Dokun ve eğ!</p>
    <button id="btn">Sayaç +1</button>
  </div>
</div>`,
      css: `body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  background: radial-gradient(circle at 20% 20%, #172434, #0d1117 70%);
  font-family: system-ui, sans-serif;
  color: #f0f6fc;
}
.card {
  width: 245px;
  padding: 24px;
  border-radius: 22px;
  background: rgba(22, 27, 34, 0.92);
  border: 1px solid rgba(88, 166, 255, 0.35);
  box-shadow: 0 22px 45px rgba(0, 0, 0, 0.45);
  text-align: center;
  transition: transform 0.25s cubic-bezier(.34,1.56,.64,1);
}
.pill {
  display: inline-block;
  padding: 4px 10px;
  border-radius: 99px;
  background: rgba(63, 185, 80, 0.16);
  color: #3fb950;
  font-size: 11px;
  font-weight: 700;
}
h2 { margin: 12px 0 6px; font-size: 19px; }
p { margin: 0 0 16px; color: #8b949e; font-size: 13px; }
button {
  border: 0;
  border-radius: 12px;
  padding: 10px 18px;
  background: #3fb950;
  color: #08130b;
  font-weight: 700;
  cursor: pointer;
}
button:active { transform: scale(0.94); }`,
      js: `let count = 0;
const card = document.getElementById('card');
const status = document.getElementById('status');
const btn = document.getElementById('btn');

btn.addEventListener('click', () => {
  count++;
  status.textContent = 'Tıklama: ' + count + ' · Harika gidiyor!';
  card.style.transform = 'scale(1.04) rotate(' + (count % 2 === 0 ? -2 : 2) + 'deg)';
  setTimeout(() => (card.style.transform = 'none'), 220);
  console.log('Sayaç güncellendi:', count);
});

console.info('Web Stüdyo hazır!');`
    }
  },
  {
    name: 'Neon Parçacık Canvas',
    files: {
      html: `<canvas id="sky"></canvas>
<div class="hud">Dokun veya gezdir · Parçacık: <b id="pcount">0</b></div>`,
      css: `body { margin: 0; background: #090d14; overflow: hidden; font-family: ui-monospace, monospace; }
canvas { display: block; width: 100vw; height: 100vh; }
.hud {
  position: fixed;
  top: 12px;
  left: 12px;
  padding: 6px 12px;
  border-radius: 99px;
  background: rgba(13, 17, 23, 0.78);
  border: 1px solid #30363d;
  color: #79c0ff;
  font-size: 11px;
}`,
      js: `const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
const pcount = document.getElementById('pcount');
const dots = [];
const colors = ['#3fb950', '#58a6ff', '#e3b341', '#f18e33'];

function spawn(x, y, n = 6) {
  for (let i = 0; i < n; i++) {
    dots.push({
      x, y,
      vx: (Math.random() - 0.5) * 4.5,
      vy: (Math.random() - 0.5) * 4.5,
      r: 2 + Math.random() * 3.5,
      life: 1,
      c: colors[Math.floor(Math.random() * colors.length)]
    });
  }
}

window.addEventListener('pointermove', (e) => spawn(e.clientX, e.clientY, 3));
window.addEventListener('pointerdown', (e) => spawn(e.clientX, e.clientY, 14));
spawn(160, 120, 24);

function loop() {
  canvas.width = innerWidth;
  canvas.height = innerHeight;
  ctx.fillStyle = 'rgba(9, 13, 20, 0.28)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (let i = dots.length - 1; i >= 0; i--) {
    const d = dots[i];
    d.x += d.vx;
    d.y += d.vy;
    d.life -= 0.015;
    if (d.life <= 0) { dots.splice(i, 1); continue; }
    ctx.globalAlpha = d.life;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fillStyle = d.c;
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  pcount.textContent = String(dots.length);
  requestAnimationFrame(loop);
}
loop();`
    }
  },
  {
    name: 'Canlı Pomodoro',
    files: {
      html: `<div class="box">
  <span class="tag">ODAK MODU</span>
  <div id="clock">25:00</div>
  <div class="row">
    <button id="toggle">Başlat</button>
    <button id="reset" class="ghost">Sıfırla</button>
  </div>
</div>`,
      css: `body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #0d1117; color: #f0f6fc; font-family: system-ui, sans-serif; }
.box { text-align: center; padding: 24px 28px; border-radius: 22px; background: #161b22; border: 1px solid #30363d; }
.tag { font-size: 11px; letter-spacing: 1px; color: #e3b341; font-weight: 700; }
#clock { font-size: 46px; font-weight: 800; font-family: ui-monospace, monospace; margin: 10px 0 18px; color: #3fb950; }
.row { display: flex; gap: 10px; justify-content: center; }
button { border: 0; border-radius: 12px; padding: 9px 18px; background: #3fb950; color: #08130b; font-weight: 700; cursor: pointer; }
button.ghost { background: #21262d; color: #c9d1d9; }`,
      js: `let sec = 25 * 60;
let timer = null;
const clock = document.getElementById('clock');
const toggle = document.getElementById('toggle');
const reset = document.getElementById('reset');

function render() {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  clock.textContent = m + ':' + s;
}

toggle.onclick = () => {
  if (timer) {
    clearInterval(timer);
    timer = null;
    toggle.textContent = 'Devam Et';
    console.log('Duraklatıldı:', clock.textContent);
  } else {
    toggle.textContent = 'Duraklat';
    timer = setInterval(() => {
      if (sec > 0) sec--;
      render();
    }, 1000);
    console.log('Odak sayacı başladı!');
  }
};

reset.onclick = () => {
  clearInterval(timer);
  timer = null;
  sec = 25 * 60;
  toggle.textContent = 'Başlat';
  render();
};`
    }
  }
];

const JS_TEMPLATES: { name: string; code: string }[] = [
  {
    name: 'Async / Table',
    code: `// Top-level async/await & console.table destekli!
console.time("analiz");

const projeler = [
  { ad: "SamedHub", dil: "TypeScript", yildiz: 48 },
  { ad: "MobilUI", dil: "CSS", yildiz: 29 },
  { ad: "FastAPI-Kit", dil: "Python", yildiz: 34 }
];

console.table(projeler);

await new Promise((r) => setTimeout(r, 120));
const toplam = projeler.reduce((acc, p) => acc + p.yildiz, 0);
console.log("Toplam yıldız:", toplam);
console.timeEnd("analiz");`
  },
  {
    name: 'Algoritma Benchmark',
    code: `// Memoize Fibonacci hız testi
console.time("memoFib(40)");
const cache = new Map([[0, 0], [1, 1]]);

function fib(n) {
  if (cache.has(n)) return cache.get(n);
  const val = fib(n - 1) + fib(n - 2);
  cache.set(n, val);
  return val;
}

const sonuc = fib(40);
console.log("fib(40) =", sonuc.toLocaleString("tr-TR"));
console.timeEnd("memoFib(40)");`
  },
  {
    name: 'Şifre & İstatistik',
    code: `function gucluSifre(uzunluk = 16) {
  const havuz = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%";
  let out = "";
  for (let i = 0; i < uzunluk; i++) {
    out += havuz[Math.floor(Math.random() * havuz.length)];
  }
  return out;
}

const ornekler = Array.from({ length: 4 }, (_, i) => ({
  no: i + 1,
  sifre: gucluSifre(14)
}));
console.table(ornekler);`
  }
];

const MD_TEMPLATES: { name: string; code: string }[] = [
  {
    name: 'README Şablonu',
    code: `# SamedHub Kod Lab Pro

Canlı **HTML / CSS / JS**, **Async Konsol** ve **Markdown / SVG** destekli geliştirici editörü.

## Hızlı Kısayollar
- \`Ctrl/Cmd + Enter\` → Anında çalıştır
- \`Tab\` / \`Shift + Tab\` → Akıllı girinti
- Mobil sembol çubuğu → Tek dokunuşla \`{}\`, \`()\`, \`=>\`, \`console.log()\`

\`\`\`ts
export const hazir = true;
\`\`\``
  },
  {
    name: 'SVG Diyagram',
    code: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 180">
  <rect width="420" height="180" rx="20" fill="#0d1117" stroke="#30363d"/>
  <rect x="24" y="64" width="104" height="52" rx="12" fill="#161b22" stroke="#3fb950" stroke-width="2"/>
  <text x="76" y="95" fill="#f0f6fc" font-size="13" text-anchor="middle" font-family="monospace">Kod Yaz</text>
  <path d="M132 90 L156 90" stroke="#58a6ff" stroke-width="2.5"/>
  <rect x="160" y="64" width="104" height="52" rx="12" fill="#161b22" stroke="#58a6ff" stroke-width="2"/>
  <text x="212" y="95" fill="#f0f6fc" font-size="13" text-anchor="middle" font-family="monospace">Sandbox</text>
  <path d="M268 90 L292 90" stroke="#e3b341" stroke-width="2.5"/>
  <rect x="296" y="64" width="100" height="52" rx="12" fill="#161b22" stroke="#e3b341" stroke-width="2"/>
  <text x="346" y="95" fill="#f0f6fc" font-size="13" text-anchor="middle" font-family="monospace">Canlı!</text>
</svg>`
  }
];

function splitFullHtmlToWebFiles(fullHtml: string): WebFiles {
  const styleMatch = fullHtml.match(/<style[^>]*>([\s\S]*?)<\/style>/i);
  const scriptMatch = fullHtml.match(/<script[^>]*>([\s\S]*?)<\/script>/i);
  const bodyMatch = fullHtml.match(/<body[^>]*>([\s\S]*?)<\/body>/i);

  const css = styleMatch ? styleMatch[1].trim() : '';
  const js = scriptMatch ? scriptMatch[1].trim() : '';
  let html = bodyMatch ? bodyMatch[1] : fullHtml;
  html = html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .trim();

  return { html, css, js };
}

function buildConsoleBridgeScript(runId: string): string {
  const safeId = JSON.stringify(runId);
  return `
    const __RUN_ID = ${safeId};
    const __timers = {};
    const __send = (kind, text) => parent.postMessage({ source: 'samedhub-runner', runId: __RUN_ID, kind, text }, '*');
    const __fmt = (v) => {
      if (typeof v === 'string') return v;
      if (v instanceof Error) return v.name + ': ' + v.message;
      try { return JSON.stringify(v, null, 2); } catch { return String(v); }
    };
    console.log = (...a) => __send('log', a.map(__fmt).join(' '));
    console.info = (...a) => __send('info', a.map(__fmt).join(' '));
    console.warn = (...a) => __send('warn', a.map(__fmt).join(' '));
    console.error = (...a) => __send('error', a.map(__fmt).join(' '));
    console.time = (label = 'default') => { __timers[label] = performance.now(); };
    console.timeEnd = (label = 'default') => {
      const t = __timers[label];
      if (t !== undefined) {
        __send('info', label + ': ' + (performance.now() - t).toFixed(2) + ' ms');
        delete __timers[label];
      }
    };
    console.table = (data) => {
      if (Array.isArray(data) && data.length > 0 && typeof data[0] === 'object' && data[0] !== null) {
        const keys = Array.from(new Set(data.flatMap((row) => Object.keys(row || {}))));
        const header = '| ' + keys.join(' | ') + ' |';
        const sep = '| ' + keys.map(() => '---').join(' | ') + ' |';
        const rows = data.map((row) => '| ' + keys.map((k) => String(row?.[k] ?? '')).join(' | ') + ' |');
        __send('table', [header, sep, ...rows].join('\\n'));
      } else {
        __send('log', __fmt(data));
      }
    };
    window.addEventListener('error', (ev) => {
      __send('error', (ev.message || 'Çalışma zamanı hatası') + (ev.lineno ? ' (satır ' + ev.lineno + ')' : ''));
    });
    window.addEventListener('unhandledrejection', (ev) => {
      __send('error', 'Promise hatası: ' + __fmt(ev.reason));
    });
  `;
}

function buildWebStudioDocument(files: WebFiles, runId: string): string {
  const safeUserJs = files.js.replace(/<\/script>/gi, '<\\/script>');
  return `<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<style>${files.css}</style>
</head>
<body>
${files.html}
<script>${buildConsoleBridgeScript(runId)}<\/script>
<script>
try {
${safeUserJs}
} catch (err) {
  console.error(err && err.message ? err.message : String(err));
}
<\/script>
</body>
</html>`;
}

function buildStandaloneExportHtml(files: WebFiles): string {
  const safeUserJs = files.js.replace(/<\/script>/gi, '<\\/script>');
  return `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>SamedHub Kod Lab Çıktısı</title>
  <style>
${files.css}
  </style>
</head>
<body>
${files.html}
  <script>
${safeUserJs}
  <\/script>
</body>
</html>`;
}

function buildAsyncJsRunnerHtml(code: string, runId: string): string {
  const safeCode = JSON.stringify(code);
  return `<!DOCTYPE html><html><body><script>
    ${buildConsoleBridgeScript(runId)}
    (async () => {
      const __start = performance.now();
      try {
        const AsyncFn = Object.getPrototypeOf(async function(){}).constructor;
        const fn = new AsyncFn(${safeCode});
        const res = await fn();
        if (res !== undefined) __send('log', '↳ ' + __fmt(res));
        __send('info', 'Tamamlandı (' + (performance.now() - __start).toFixed(1) + ' ms)');
      } catch (err) {
        __send('error', err && err.message ? err.message : String(err));
      }
    })();
  <\/script></body></html>`;
}

export function CodePlayground({
  incoming,
  onConsumeIncoming,
  onCodeShot,
  onSaveAsSnippet,
  onNotify
}: CodePlaygroundProps) {
  const initialDraft = useMemo(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) {
        return JSON.parse(raw) as {
          mode?: 'web' | 'js' | 'md';
          web?: WebFiles;
          js?: string;
          md?: string;
        };
      }
    } catch {
      // ignore
    }
    return null;
  }, []);

  const [mode, setMode] = useState<'web' | 'js' | 'md'>(
    initialDraft?.mode || 'web'
  );
  const [webTab, setWebTab] = useState<'html' | 'css' | 'js'>('html');
  const [webFiles, setWebFiles] = useState<WebFiles>(
    initialDraft?.web || WEB_TEMPLATES[0].files
  );
  const [jsCode, setJsCode] = useState(
    initialDraft?.js || JS_TEMPLATES[0].code
  );
  const [mdCode, setMdCode] = useState(
    initialDraft?.md || MD_TEMPLATES[0].code
  );

  const [autoRun, setAutoRun] = useState(true);
  const [viewportMode, setViewportMode] = useState<'full' | 'mobile'>('full');
  const [splitLayout, setSplitLayout] = useState(false);
  const [expandedPreview, setExpandedPreview] = useState(false);

  const [webPreviewSrc, setWebPreviewSrc] = useState('');
  const [jsRunnerSrc, setJsRunnerSrc] = useState('');
  const [logs, setLogs] = useState<ConsoleEntry[]>([]);
  const [logFilter, setLogFilter] = useState<'all' | 'log' | 'warn' | 'error'>('all');
  const [copied, setCopied] = useState(false);

  const [savedProjects, setSavedProjects] = useState<SavedLabProject[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_KEY);
      if (raw) return JSON.parse(raw) as SavedLabProject[];
    } catch {
      // ignore
    }
    return [];
  });
  const [showSavedDrawer, setShowSavedDrawer] = useState(false);
  const [saveName, setSaveName] = useState('');

  const activeRunIdRef = useRef<string>('');

  // Auto-save draft to localStorage
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(
          DRAFT_KEY,
          JSON.stringify({ mode, web: webFiles, js: jsCode, md: mdCode })
        );
      } catch {
        // ignore quota
      }
    }, 400);
    return () => window.clearTimeout(timer);
  }, [mode, webFiles, jsCode, mdCode]);

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify(savedProjects.slice(0, 12)));
    } catch {
      // ignore
    }
  }, [savedProjects]);

  const executeWeb = useCallback((files: WebFiles) => {
    const id = `web_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    activeRunIdRef.current = id;
    setLogs([]);
    setWebPreviewSrc(buildWebStudioDocument(files, id));
  }, []);

  const executeJs = useCallback((codeToRun: string) => {
    const id = `js_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    activeRunIdRef.current = id;
    setLogs([]);
    setJsRunnerSrc(buildAsyncJsRunnerHtml(codeToRun, id));
  }, []);

  // Auto-run Web Studio with smooth debounce
  useEffect(() => {
    if (mode !== 'web' || !autoRun) return;
    const t = window.setTimeout(() => {
      executeWeb(webFiles);
    }, 420);
    return () => window.clearTimeout(t);
  }, [mode, autoRun, webFiles, executeWeb]);

  // Ensure initial web preview loads once when entering web mode
  useEffect(() => {
    if (mode === 'web' && !webPreviewSrc) {
      executeWeb(webFiles);
    }
  }, [mode, webPreviewSrc, webFiles, executeWeb]);

  // Handle incoming code from CodeViewer or SnippetLibrary
  useEffect(() => {
    if (!incoming) return;
    setMode(incoming.mode);
    if (incoming.mode === 'web') {
      const split = splitFullHtmlToWebFiles(incoming.code);
      setWebFiles(split);
      setWebTab('html');
      executeWeb(split);
    } else if (incoming.mode === 'md') {
      setMdCode(incoming.code);
    } else {
      setJsCode(incoming.code);
      executeJs(incoming.code);
    }
    onConsumeIncoming?.();
  }, [incoming, onConsumeIncoming, executeWeb, executeJs]);

  // Listen to isolated sandbox console messages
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
      const time = new Date().toLocaleTimeString('tr-TR', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
      setLogs((prev) => [
        ...prev.slice(-80),
        {
          kind: data.kind || 'log',
          text: String(data.text ?? ''),
          time
        }
      ]);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const handleRun = useCallback(() => {
    playCommitSuccess();
    if (mode === 'web') {
      executeWeb(webFiles);
      onNotify('Web Stüdyo çalıştırıldı');
    } else if (mode === 'md') {
      onNotify('Önizleme güncel');
    } else {
      executeJs(jsCode);
    }
  }, [mode, webFiles, jsCode, executeWeb, executeJs, onNotify]);

  const activeCode =
    mode === 'web' ? webFiles[webTab] : mode === 'md' ? mdCode : jsCode;

  const activeEditorLang =
    mode === 'web' ? webTab : mode === 'md' ? 'md' : 'js';

  const setActiveCode = (next: string) => {
    if (mode === 'web') {
      setWebFiles((prev) => ({ ...prev, [webTab]: next }));
    } else if (mode === 'md') {
      setMdCode(next);
    } else {
      setJsCode(next);
    }
  };

  const handleCopy = async () => {
    playTap(600);
    try {
      const payload =
        mode === 'web' ? buildStandaloneExportHtml(webFiles) : activeCode;
      await navigator.clipboard.writeText(payload);
      setCopied(true);
      onNotify(mode === 'web' ? 'Tam HTML kopyalandı' : 'Kod kopyalandı');
      setTimeout(() => setCopied(false), 1500);
    } catch {
      onNotify('Kopyalanamadı');
    }
  };

  const handleDownloadCode = () => {
    playTap(580);
    const ext = mode === 'web' ? 'html' : mode === 'md' ? 'md' : 'js';
    const content =
      mode === 'web' ? buildStandaloneExportHtml(webFiles) : activeCode;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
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

  const handleSaveWorkspace = () => {
    const label =
      saveName.trim() ||
      `Çalışma #${savedProjects.length + 1} (${mode.toUpperCase()})`;
    const entry: SavedLabProject = {
      id: `lab_${Date.now()}`,
      name: label,
      mode,
      web: webFiles,
      js: jsCode,
      md: mdCode,
      updatedAt: new Date().toLocaleTimeString('tr-TR', {
        hour: '2-digit',
        minute: '2-digit'
      })
    };
    setSavedProjects((prev) => [entry, ...prev.slice(0, 11)]);
    setSaveName('');
    playCommitSuccess();
    onNotify(`"${label}" kaydedildi`);
  };

  const handleSaveToCloudSnippet = async () => {
    if (!onSaveAsSnippet) return;
    playTap(600);
    const code =
      mode === 'web' ? buildStandaloneExportHtml(webFiles) : activeCode;
    const language =
      mode === 'web'
        ? 'HTML/CSS'
        : mode === 'md'
          ? 'Markdown'
          : 'JavaScript';
    const title =
      saveName.trim() ||
      (mode === 'web'
        ? 'Kod Lab Web Tasarımı'
        : mode === 'md'
          ? 'Kod Lab Markdown Notu'
          : 'Kod Lab JS Parçacığı');
    await onSaveAsSnippet({ title, code, language });
  };

  const filteredLogs = useMemo(() => {
    if (logFilter === 'all') return logs;
    if (logFilter === 'log')
      return logs.filter(
        (l) => l.kind === 'log' || l.kind === 'info' || l.kind === 'table'
      );
    return logs.filter((l) => l.kind === logFilter);
  }, [logs, logFilter]);

  const errorCount = logs.filter((l) => l.kind === 'error').length;
  const isSvgDoc = mode === 'md' && mdCode.trim().toLowerCase().startsWith('<svg');

  return (
    <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 space-y-3.5 animate-spring">
      {/* Top Mode & Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--bg)] p-1 text-xs">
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
            <span>Web Stüdyo</span>
          </button>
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
            <span>JS / Async</span>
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
            <span>MD / SVG</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {mode === 'web' && (
            <button
              type="button"
              onClick={() => {
                playTap(520);
                setAutoRun((v) => !v);
                onNotify(!autoRun ? 'Canlı otomatik çalıştırma açık' : 'Manuel çalıştırma modu');
              }}
              className="btn-spring inline-flex h-9 items-center gap-1 rounded-xl border px-2.5 text-xs font-semibold"
              style={{
                borderColor: autoRun ? 'var(--accent)' : 'var(--border)',
                backgroundColor: autoRun
                  ? 'color-mix(in srgb, var(--accent) 14%, var(--bg))'
                  : 'var(--bg)',
                color: autoRun ? 'var(--accent)' : 'var(--muted)'
              }}
              title="Yazarken otomatik çalıştır"
            >
              <Zap className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Canlı</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              playTap(500);
              setShowSavedDrawer((v) => !v);
            }}
            className="btn-spring inline-flex h-9 items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs font-medium text-[var(--fg)]"
            title="Kayıtlı çalışmalarım"
          >
            <FolderOpen className="h-3.5 w-3.5 text-[var(--star)]" />
            <span className="mono text-[11px]">{savedProjects.length}</span>
          </button>

          {onCodeShot && (
            <button
              type="button"
              onClick={() => {
                playTap(600);
                onCodeShot({
                  title:
                    mode === 'web'
                      ? webTab === 'html'
                        ? 'index.html'
                        : webTab === 'css'
                          ? 'style.css'
                          : 'script.js'
                      : mode === 'md'
                        ? 'README.md'
                        : 'playground.js',
                  language:
                    mode === 'web'
                      ? webTab.toUpperCase()
                      : mode === 'md'
                        ? 'Markdown'
                        : 'JavaScript',
                  code: activeCode
                });
              }}
              className="btn-spring inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--link)]"
              aria-label="Kod kartı PNG oluştur"
              title="Kod kartı PNG oluştur"
            >
              <Camera className="h-3.5 w-3.5" />
            </button>
          )}

          {onSaveAsSnippet && (
            <button
              type="button"
              onClick={handleSaveToCloudSnippet}
              className="btn-spring inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--accent)]"
              aria-label="Snippet kütüphanesine kaydet"
              title="Snippet olarak buluta kaydet"
            >
              <BookmarkPlus className="h-3.5 w-3.5" />
            </button>
          )}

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
              title="Çalıştır (Ctrl/Cmd + Enter)"
            >
              <Play className="h-3.5 w-3.5" fill="currentColor" />
              <span>Çalıştır</span>
            </button>
          )}
        </div>
      </div>

      {/* Saved Workspaces Drawer */}
      {showSavedDrawer && (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3.5 space-y-2.5 animate-spring">
          <div className="flex items-center gap-2">
            <input
              type="text"
              maxLength={50}
              value={saveName}
              onChange={(e) => setSaveName(e.target.value)}
              placeholder="Çalışma adı (örn: 3D Kart Denemesi)"
              className="flex-1 min-h-[36px] rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs text-[var(--fg)] outline-none focus:border-[var(--accent)]"
            />
            <button
              type="button"
              onClick={handleSaveWorkspace}
              className="btn-spring inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-fg)]"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Kaydet</span>
            </button>
          </div>

          {savedProjects.length === 0 ? (
            <p className="text-[11px] text-[var(--muted)] m-0">
              Henüz kayıtlı çalışma yok. Mevcut kodunu adlandırıp tek tıkla saklayabilirsin.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {savedProjects.map((proj) => (
                <div
                  key={proj.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2"
                >
                  <button
                    type="button"
                    onClick={() => {
                      playTap(540);
                      setMode(proj.mode);
                      setWebFiles(proj.web);
                      setJsCode(proj.js);
                      setMdCode(proj.md);
                      if (proj.mode === 'web') executeWeb(proj.web);
                      else if (proj.mode === 'js') executeJs(proj.js);
                      setShowSavedDrawer(false);
                      onNotify(`"${proj.name}" yüklendi`);
                    }}
                    className="flex-1 min-w-0 text-left"
                  >
                    <div className="text-xs font-semibold text-[var(--fg)] truncate">
                      {proj.name}
                    </div>
                    <div className="mono text-[10px] text-[var(--muted)]">
                      {proj.mode.toUpperCase()} · {proj.updatedAt}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playTap(360);
                      setSavedProjects((prev) =>
                        prev.filter((p) => p.id !== proj.id)
                      );
                    }}
                    className="btn-spring text-[var(--danger)] p-1"
                    aria-label="Çalışmayı sil"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Templates Row + Layout Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap pb-0.5">
          <span className="text-[11px] text-[var(--muted)] mr-0.5">Şablon:</span>
          {mode === 'web'
            ? WEB_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.name}
                  type="button"
                  onClick={() => {
                    playTap(520);
                    setWebFiles(tpl.files);
                    executeWeb(tpl.files);
                  }}
                  className="btn-spring rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs text-[var(--muted)] hover:text-[var(--fg)]"
                >
                  {tpl.name}
                </button>
              ))
            : mode === 'md'
              ? MD_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.name}
                    type="button"
                    onClick={() => {
                      playTap(520);
                      setMdCode(tpl.code);
                    }}
                    className="btn-spring rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs text-[var(--muted)] hover:text-[var(--fg)]"
                  >
                    {tpl.name}
                  </button>
                ))
              : JS_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.name}
                    type="button"
                    onClick={() => {
                      playTap(520);
                      setJsCode(tpl.code);
                      executeJs(tpl.code);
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
              if (mode === 'web') {
                setWebFiles(WEB_TEMPLATES[0].files);
                executeWeb(WEB_TEMPLATES[0].files);
              } else if (mode === 'md') {
                setMdCode(MD_TEMPLATES[0].code);
              } else {
                setJsCode(JS_TEMPLATES[0].code);
                executeJs(JS_TEMPLATES[0].code);
              }
              onNotify('Editör sıfırlandı');
            }}
            className="btn-spring inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 py-1 text-xs text-[var(--muted)]"
            title="Şablona sıfırla"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            playTap(520);
            setSplitLayout((s) => !s);
          }}
          className="btn-spring hidden md:inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-[11px] font-medium"
          style={{ color: splitLayout ? 'var(--accent)' : 'var(--muted)' }}
          title="Yan yana görünüm"
        >
          <Columns2 className="h-3.5 w-3.5" />
          <span>{splitLayout ? 'Yan Yana' : 'Alt Alta'}</span>
        </button>
      </div>

      {/* Main Workspace Grid (Stacked on mobile, optional Split on desktop) */}
      <div
        className={`grid gap-3.5 ${
          splitLayout ? 'grid-cols-1 md:grid-cols-2 items-start' : 'grid-cols-1'
        }`}
      >
        {/* Editor Column */}
        <div className="space-y-2 min-w-0">
          {/* Web Studio 3-File Tabs */}
          {mode === 'web' && (
            <div className="flex items-center gap-1.5">
              {(
                [
                  ['html', 'index.html', '#E34C26'],
                  ['css', 'style.css', '#58A6FF'],
                  ['js', 'script.js', '#F1E05A']
                ] as const
              ).map(([tabId, fileName, dot]) => {
                const active = webTab === tabId;
                const lineCount = webFiles[tabId].split('\n').length;
                return (
                  <button
                    key={tabId}
                    type="button"
                    onClick={() => {
                      playTap(540);
                      setWebTab(tabId);
                    }}
                    className="btn-spring flex-1 inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-semibold"
                    style={{
                      borderColor: active ? dot : 'var(--border)',
                      backgroundColor: active ? 'var(--surface-2)' : 'var(--bg)',
                      color: active ? 'var(--fg)' : 'var(--muted)'
                    }}
                  >
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: dot }}
                    />
                    <span className="mono truncate">{fileName}</span>
                    <span className="mono text-[10px] opacity-65">
                      {lineCount}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <RichCodeEditor
            value={activeCode}
            onChange={setActiveCode}
            language={activeEditorLang}
            minHeight={splitLayout ? 340 : mode === 'web' ? 250 : 230}
            onRun={handleRun}
            onQuickSave={handleSaveWorkspace}
            placeholder="Kodunu buraya yaz..."
          />
        </div>

        {/* Output / Preview Column */}
        <div className="space-y-3 min-w-0">
          {mode === 'web' && (
            <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg)]">
              <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)] px-3 py-1.5 text-[11px] text-[var(--muted)]">
                <div className="flex items-center gap-1.5">
                  <FileCode2 className="h-3.5 w-3.5 text-[var(--accent)]" />
                  <span>Canlı Önizleme</span>
                  {errorCount > 0 && (
                    <span className="rounded-full bg-[var(--danger)]/15 px-1.5 py-0.5 mono text-[10px] font-bold text-[var(--danger)]">
                      {errorCount} hata
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      playTap(520);
                      setViewportMode((m) => (m === 'full' ? 'mobile' : 'full'));
                    }}
                    className="btn-spring inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 text-[10px] text-[var(--fg)]"
                    title="Mobil / Masaüstü çerçevesi"
                  >
                    {viewportMode === 'mobile' ? (
                      <>
                        <Smartphone className="h-3 w-3 text-[var(--link)]" />
                        <span>375px</span>
                      </>
                    ) : (
                      <>
                        <Monitor className="h-3 w-3 text-[var(--muted)]" />
                        <span>Tam</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      playTap(520);
                      setExpandedPreview((v) => !v);
                    }}
                    className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)]"
                    aria-label="Önizleme boyutunu değiştir"
                  >
                    {expandedPreview ? (
                      <Minimize2 className="h-3 w-3" />
                    ) : (
                      <Maximize2 className="h-3 w-3" />
                    )}
                  </button>
                </div>
              </div>

              <div className="bg-[#090d14] flex justify-center">
                <iframe
                  title="Web Stüdyo Canlı Önizleme"
                  sandbox="allow-scripts"
                  srcDoc={webPreviewSrc}
                  className={`border-0 bg-[#0d1117] transition-all ${
                    expandedPreview ? 'h-[430px]' : splitLayout ? 'h-[310px]' : 'h-64'
                  } ${
                    viewportMode === 'mobile'
                      ? 'w-[375px] max-w-full border-x border-[var(--border)]'
                      : 'w-full'
                  }`}
                />
              </div>
            </div>
          )}

          {mode === 'md' && (
            <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg)]">
              <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface-2)] px-3 py-1.5 text-[11px] text-[var(--muted)]">
                <span>
                  {isSvgDoc ? 'Canlı SVG Önizleme' : 'Canlı Markdown Önizleme'}
                </span>
                <span className="mono text-[var(--star)]">
                  {isSvgDoc ? 'diagram.svg' : 'README.md'}
                </span>
              </div>
              {isSvgDoc ? (
                <iframe
                  title="SVG Önizleme"
                  sandbox=""
                  srcDoc={`<!DOCTYPE html><html><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#0d1117;padding:12px;">${mdCode}</body></html>`}
                  className="h-60 w-full border-0 bg-[#0d1117]"
                />
              ) : (
                <div className="p-4 max-h-[380px] overflow-y-auto">
                  <MarkdownView content={mdCode} />
                </div>
              )}
            </div>
          )}

          {/* Integrated Console Drawer (Active in BOTH Web Studio & JS/Async modes!) */}
          {mode !== 'md' && (
            <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg)]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)] px-3 py-1.5 text-[11px] text-[var(--muted)]">
                <div className="flex items-center gap-1.5">
                  <Terminal className="h-3.5 w-3.5 text-[var(--accent)]" />
                  <span>
                    {mode === 'web' ? 'Önizleme Konsolu' : 'Async JS Konsolu'} (
                    {logs.length})
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  {(
                    [
                      ['all', 'Tümü'],
                      ['log', 'Log'],
                      ['warn', 'Uyarı'],
                      ['error', 'Hata']
                    ] as const
                  ).map(([fId, fLabel]) => (
                    <button
                      key={fId}
                      type="button"
                      onClick={() => setLogFilter(fId)}
                      className="rounded-md px-1.5 py-0.5 text-[10px] font-semibold"
                      style={{
                        backgroundColor:
                          logFilter === fId ? 'var(--bg)' : 'transparent',
                        color:
                          logFilter === fId
                            ? fId === 'error'
                              ? 'var(--danger)'
                              : 'var(--fg)'
                            : 'var(--muted)'
                      }}
                    >
                      {fLabel}
                    </button>
                  ))}

                  {logs.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setLogs([])}
                      className="ml-1 inline-flex items-center gap-0.5 text-[var(--muted)] hover:text-[var(--fg)]"
                      aria-label="Konsolu temizle"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>

              <div
                className={`code-scroll overflow-y-auto p-3 mono text-xs space-y-1.5 ${
                  mode === 'web' ? 'min-h-[82px] max-h-40' : 'min-h-[140px] max-h-64'
                }`}
              >
                {filteredLogs.length === 0 ? (
                  <p className="text-[var(--muted)] m-0">
                    {mode === 'web'
                      ? 'Web uygulamasındaki console.log ve çalışma zamanı hataları burada canlı görünür.'
                      : 'Kodu çalıştırmak için Çalıştır butonuna dokun (veya Ctrl/Cmd + Enter).'}
                  </p>
                ) : (
                  filteredLogs.map((entry, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-2 border-b border-[var(--border)]/40 pb-1 last:border-b-0 last:pb-0"
                    >
                      <span className="text-[10px] text-[var(--muted)]/60 shrink-0 pt-0.5">
                        {entry.time}
                      </span>
                      <pre
                        className="m-0 flex-1 whitespace-pre-wrap break-words font-inherit"
                        style={{
                          color:
                            entry.kind === 'error'
                              ? 'var(--danger)'
                              : entry.kind === 'warn'
                                ? 'var(--star)'
                                : entry.kind === 'info'
                                  ? 'var(--accent)'
                                  : entry.kind === 'table'
                                    ? 'var(--link)'
                                    : 'var(--fg)'
                        }}
                      >
                        {entry.text}
                      </pre>
                    </div>
                  ))
                )}
              </div>

              {mode === 'js' && jsRunnerSrc && (
                <iframe
                  title="Async JS Sandbox Runner"
                  sandbox="allow-scripts"
                  srcDoc={jsRunnerSrc}
                  className="hidden"
                />
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
