import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Activity,
  BookmarkPlus,
  Camera,
  Check,
  ChevronRight,
  Columns2,
  Copy,
  Download,
  Eye,
  FileCode2,
  FileText,
  FolderOpen,
  GitCommitHorizontal,
  Link2,
  Maximize2,
  Minimize2,
  Monitor,
  Package,
  Play,
  RotateCcw,
  Save,
  Smartphone,
  Square,
  Terminal,
  Trash2,
  X,
  Zap
} from 'lucide-react';
import type { Repo } from '../types';
import { playCommitSuccess, playTap } from '../utils/sound';
import { stripTypeScriptTypes } from '../utils/tsStrip';
import { encodeLabShare, type SharedLabState } from '../utils/labShare';
import { MarkdownView } from './MarkdownView';
import { RichCodeEditor, type EditorLanguage } from './RichCodeEditor';
import type { CodeShotPayload } from './CodeShotModal';

export interface PlaygroundPayload {
  mode: 'web' | 'js' | 'py' | 'md';
  code: string;
  title?: string;
  tsMode?: boolean;
  sharedState?: SharedLabState;
}

export interface CommitFromLabPayload {
  repoId: string;
  path: string;
  content: string;
  language: string;
  commitMessage: string;
}

interface CodePlaygroundProps {
  incoming?: PlaygroundPayload | null;
  onConsumeIncoming?: () => void;
  ownedRepos?: Repo[];
  onCommitToRepo?: (payload: CommitFromLabPayload) => Promise<void>;
  onCodeShot?: (payload: CodeShotPayload) => void;
  onSaveAsSnippet?: (data: {
    title: string;
    code: string;
    language: string;
  }) => Promise<void>;
  onNotify: (msg: string) => void;
}

interface ConsoleEntry {
  kind: 'log' | 'warn' | 'error' | 'info' | 'table' | 'repl';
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
  mode: 'web' | 'js' | 'py' | 'md';
  web: WebFiles;
  js: string;
  py: string;
  md: string;
  tsMode: boolean;
  cdnLibs: string[];
  updatedAt: string;
}

interface CdnLibDef {
  id: string;
  name: string;
  scriptUrl: string;
}

const CDN_LIBS: CdnLibDef[] = [
  {
    id: 'tailwind',
    name: 'Tailwind CSS',
    scriptUrl: 'https://cdn.tailwindcss.com'
  },
  {
    id: 'chartjs',
    name: 'Chart.js',
    scriptUrl: 'https://cdn.jsdelivr.net/npm/chart.js@4.4.7/dist/chart.umd.min.js'
  },
  {
    id: 'confetti',
    name: 'Confetti',
    scriptUrl: 'https://cdn.jsdelivr.net/npm/canvas-confetti@1.9.3/dist/confetti.browser.min.js'
  },
  {
    id: 'threejs',
    name: 'Three.js',
    scriptUrl: 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.min.js'
  },
  {
    id: 'gsap',
    name: 'GSAP',
    scriptUrl: 'https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js'
  }
];

const DRAFT_KEY = 'samedhub-kodlab-draft-v3';
const SAVED_KEY = 'samedhub-kodlab-saved-v2';

const WEB_TEMPLATES: { name: string; libs?: string[]; files: WebFiles }[] = [
  {
    name: '3D İnteraktif Kart',
    libs: ['confetti'],
    files: {
      html: `<div class="stage">
  <div class="card" id="card">
    <span class="pill">SamedHub Ultra</span>
    <h2>Canlı 3D Kart</h2>
    <p id="status">Tıklama: 0 · Dokun ve patlat!</p>
    <button id="btn">Kutla +1</button>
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
  status.textContent = 'Tıklama: ' + count + ' · Süper!';
  card.style.transform = 'scale(1.04) rotate(' + (count % 2 === 0 ? -2 : 2) + 'deg)';
  setTimeout(() => (card.style.transform = 'none'), 220);
  if (typeof confetti === 'function') {
    confetti({ particleCount: 40, spread: 60, origin: { y: 0.7 } });
  }
  console.log('Sayaç güncellendi:', count);
});

console.info('Web Stüdyo hazır! Alttaki REPL satırına count yazıp deneyebilirsin.');`
    }
  },
  {
    name: 'Chart.js Grafik',
    libs: ['chartjs'],
    files: {
      html: `<div class="wrap">
  <h3>Haftalık Kodlama İstatistiği</h3>
  <canvas id="grafik"></canvas>
</div>`,
      css: `body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #0d1117; color: #f0f6fc; font-family: system-ui, sans-serif; padding: 14px; box-sizing: border-box; }
.wrap { width: 100%; max-width: 380px; background: #161b22; border: 1px solid #30363d; border-radius: 20px; padding: 16px; }
h3 { margin: 0 0 12px; font-size: 14px; color: #79c0ff; }`,
      js: `const ctx = document.getElementById('grafik');
new Chart(ctx, {
  type: 'bar',
  data: {
    labels: ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'],
    datasets: [{
      label: 'Commit',
      data: [5, 9, 6, 14, 11, 18, 13],
      backgroundColor: '#3fb950',
      borderRadius: 8
    }]
  },
  options: {
    plugins: { legend: { display: false } },
    scales: {
      y: { ticks: { color: '#8b949e' }, grid: { color: '#21262d' } },
      x: { ticks: { color: '#8b949e' }, grid: { display: false } }
    }
  }
});
console.log('Chart.js grafiği çizildi!');`
    }
  },
  {
    name: 'Neon Parçacık',
    libs: [],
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
    name: 'Yılan Oyunu 🐍',
    libs: [],
    files: {
      html: `<div class="game">
  <div class="bar">
    <span>🐍 Neon Yılan</span>
    <span>Skor: <b id="score">0</b></span>
  </div>
  <canvas id="c" width="240" height="240"></canvas>
  <div class="pad">
    <button data-d="U">▲</button>
    <div class="mid">
      <button data-d="L">◀</button>
      <button data-d="D">▼</button>
      <button data-d="R">▶</button>
    </div>
  </div>
</div>`,
      css: `body { margin: 0; min-height: 100dvh; display: grid; place-items: center; background: #0d1117; color: #f0f6fc; font-family: system-ui, sans-serif; padding: 12px; box-sizing: border-box; }
.game { display: flex; flex-direction: column; align-items: center; gap: 12px; width: 100%; }
.bar { width: min(86vw, 56dvh, 420px); display: flex; justify-content: space-between; font-size: clamp(13px, 2.2vw, 17px); color: #79c0ff; }
canvas { width: min(86vw, 56dvh, 420px); height: min(86vw, 56dvh, 420px); image-rendering: pixelated; background: #161b22; border: 1.5px solid #30363d; border-radius: 14px; }
.pad { display: flex; flex-direction: column; align-items: center; gap: 8px; }
.mid { display: flex; gap: 8px; }
button { width: clamp(48px, 14vw, 68px); height: clamp(40px, 10vw, 50px); border-radius: 12px; border: 1px solid #30363d; background: #161b22; color: #3fb950; font-size: 18px; font-weight: 700; cursor: pointer; touch-action: manipulation; }
button:active { background: #3fb950; color: #08130b; }`,
      js: `const ctx = document.getElementById('c').getContext('2d');
const scoreEl = document.getElementById('score');
const S = 15, N = 16;
let snake = [{x: 8, y: 8}, {x: 7, y: 8}, {x: 6, y: 8}];
let dir = {x: 1, y: 0}, food = {x: 12, y: 8}, score = 0;

function spawnFood() {
  food = { x: Math.floor(Math.random() * N), y: Math.floor(Math.random() * N) };
}
function setDir(k) {
  if (k === 'U' && dir.y !== 1) dir = {x: 0, y: -1};
  if (k === 'D' && dir.y !== -1) dir = {x: 0, y: 1};
  if (k === 'L' && dir.x !== 1) dir = {x: -1, y: 0};
  if (k === 'R' && dir.x !== -1) dir = {x: 1, y: 0};
}
document.querySelectorAll('button[data-d]').forEach(b => b.onclick = () => setDir(b.dataset.d));
window.addEventListener('keydown', e => {
  const m = {ArrowUp:'U', ArrowDown:'D', ArrowLeft:'L', ArrowRight:'R'};
  if (m[e.key]) { e.preventDefault(); setDir(m[e.key]); }
});

setInterval(() => {
  const head = { x: (snake[0].x + dir.x + N) % N, y: (snake[0].y + dir.y + N) % N };
  if (snake.some(p => p.x === head.x && p.y === head.y)) {
    console.warn('Oyun bitti! Final skor:', score);
    snake = [{x: 8, y: 8}, {x: 7, y: 8}, {x: 6, y: 8}];
    dir = {x: 1, y: 0}; score = 0; scoreEl.textContent = '0';
    return;
  }
  snake.unshift(head);
  if (head.x === food.x && head.y === food.y) {
    score += 10; scoreEl.textContent = String(score); spawnFood();
    console.log('Elma yendi! Skor:', score);
  } else snake.pop();

  ctx.fillStyle = '#161b22';
  ctx.fillRect(0, 0, 240, 240);
  ctx.fillStyle = '#f85149';
  ctx.beginPath();
  ctx.arc(food.x * S + S/2, food.y * S + S/2, 6, 0, Math.PI * 2);
  ctx.fill();
  snake.forEach((p, i) => {
    ctx.fillStyle = i === 0 ? '#56d364' : '#2ea043';
    ctx.fillRect(p.x * S + 1, p.y * S + 1, S - 2, S - 2);
  });
}, 145);`
    }
  }
];

const JS_TEMPLATES: { name: string; ts: boolean; code: string }[] = [
  {
    name: 'TypeScript Tipli',
    ts: true,
    code: `interface RepoStats {
  ad: string;
  dil: string;
  yildiz: number;
}

const projeler: RepoStats[] = [
  { ad: "SamedHub", dil: "TypeScript", yildiz: 64 },
  { ad: "KodLab-Py", dil: "Python", yildiz: 41 },
  { ad: "MobilKit", dil: "CSS", yildiz: 33 }
];

function toplamYildiz(liste: RepoStats[]): number {
  return liste.reduce((acc, p) => acc + p.yildiz, 0);
}

console.table(projeler);
console.log("Toplam yıldız:", toplamYildiz(projeler));`
  },
  {
    name: 'Async Benchmark',
    ts: false,
    code: `console.time("memoFib(40)");
const cache = new Map([[0, 0], [1, 1]]);

function fib(n) {
  if (cache.has(n)) return cache.get(n);
  const val = fib(n - 1) + fib(n - 2);
  cache.set(n, val);
  return val;
}

await new Promise((r) => setTimeout(r, 80));
console.log("fib(40) =", fib(40).toLocaleString("tr-TR"));
console.timeEnd("memoFib(40)");`
  }
];

const PY_TEMPLATES: { name: string; code: string }[] = [
  {
    name: 'Atan Kalp 💓',
    code: `import os, time

kalp_kucuk = """
    *****     *****
  ********* *********
 *********************
  *******************
    ***************
      ***********
        *******
          ***
           *
"""

kalp_buyuk = """
   *******       *******
 ***********   ***********
***************************
***************************
 *************************
   *********************
     *****************
       *************
         *********
           *****
             *
"""

nabiz = 0
while True:
  nabiz += 1
  os.system("clear")
  print(f"💓 SamedHub Canlı Nabız · #{nabiz}")
  print(kalp_buyuk if nabiz % 2 == 1 else kalp_kucuk)
  time.sleep(0.35)`
  },
  {
    name: '3D Donut 🍩',
    code: `import math, os, time

A = 0.0
B = 0.0
W, H = 34, 15
TONLAR = ".,-~:;=!*#$@"

while True:
  ekran = [" "] * (W * H)
  zbuf = [0.0] * (W * H)
  cosA, sinA = math.cos(A), math.sin(A)
  cosB, sinB = math.cos(B), math.sin(B)

  j = 0.0
  while j < 6.28:
    ct, st = math.cos(j), math.sin(j)
    i = 0.0
    while i < 6.28:
      cp, sp = math.cos(i), math.sin(i)
      h = ct + 2.0
      D = 1.0 / (sp * h * sinA + st * cosA + 5.0)
      t = sp * h * cosA - st * sinA
      x = int(W / 2 + 13 * D * (cp * h * cosB - t * sinB))
      y = int(H / 2 + 7 * D * (cp * h * sinB + t * cosB))
      o = x + W * y
      N = int(8 * ((st * sinA - sp * ct * cosA) * cosB - sp * ct * sinA - st * cosA - cp * ct * sinB))
      if 0 <= y < H and 0 <= x < W and D > zbuf[o]:
        zbuf[o] = D
        ekran[o] = TONLAR[N if N > 0 else 0]
      i += 0.16
    j += 0.28

  satirlar = ["".join(ekran[r * W:(r + 1) * W]) for r in range(H)]
  os.system("clear")
  print("🍩 3D Dönen Donut (Durdur ile kes)\\n" + "\\n".join(satirlar))
  A += 0.14
  B += 0.09
  time.sleep(0.08)`
  },
  {
    name: 'Matrix Yağmuru 🟢',
    code: `import os, random, time

W, H = 34, 12
KARAKTER = "01#@$%&*+=:;<>[]/"
damlalar = [random.randint(-H, H) for _ in range(W)]
iz = [[" "] * W for _ in range(H)]

kare = 0
while True:
  kare += 1
  for x in range(W):
    y = damlalar[x]
    if 0 <= y < H:
      iz[y][x] = random.choice(KARAKTER)
    if 0 <= y - 4 < H:
      iz[y - 4][x] = " "
    damlalar[x] += 1
    if damlalar[x] - 5 > H:
      damlalar[x] = random.randint(-6, 0)

  os.system("clear")
  govde = "\\n".join("".join(s) for s in iz)
  print(f"🟢 MATRIX · Kare #{kare} (Durdur ile kes)\\n" + govde)
  time.sleep(0.11)`
  },
  {
    name: 'Sıralama Görsel 📊',
    code: `import os, random, time

dizi = random.sample(range(2, 16), 10)
adim = 0
takas = 0

def ciz(a_i=-1, b_i=-1, bitti=False):
  os.system("clear")
  baslik = "✅ Sıralama Tamamlandı!" if bitti else f"📊 Kabarcık Sıralama · Adım {adim}"
  satirlar = [baslik, "-" * 30]
  for idx, val in enumerate(dizi):
    isaret = "◀" if idx in (a_i, b_i) else " "
    cubuk = "█" * val
    satirlar.append(f"{val:2d} | {cubuk:<15} {isaret}")
  satirlar.append("-" * 30)
  satirlar.append(f"Toplam takas: {takas}")
  print("\\n".join(satirlar))

ciz()
time.sleep(0.35)

n = len(dizi)
for i in range(n):
  degisti = False
  for j in range(0, n - i - 1):
    adim += 1
    if dizi[j] > dizi[j + 1]:
      dizi[j], dizi[j + 1] = dizi[j + 1], dizi[j]
      takas += 1
      degisti = True
      ciz(j, j + 1)
      time.sleep(0.12)
  if not degisti:
    break

ciz(bitti=True)`
  },
  {
    name: 'Mandelbrot 🌀',
    code: `TONLAR = " .:-=+*#%@"
W, H = 36, 16

satirlar = ["🌀 Mandelbrot Fraktalı (Python 3.12)"]
for py in range(H):
  y0 = (py / (H - 1)) * 2.4 - 1.2
  satir = []
  for px in range(W):
    x0 = (px / (W - 1)) * 3.0 - 2.1
    x = y = 0.0
    it = 0
    while x * x + y * y <= 4.0 and it < 24:
      x, y = x * x - y * y + x0, 2.0 * x * y + y0
      it += 1
    satir.append(TONLAR[it * (len(TONLAR) - 1) // 24])
  satirlar.append("".join(satir))

print("\\n".join(satirlar))`
  },
  {
    name: 'Asal & İstatistik 📈',
    code: `import statistics

def asal_bul(limit):
  elek = [True] * (limit + 1)
  for n in range(2, int(limit ** 0.5) + 1):
    if elek[n]:
      for kat in range(n * n, limit + 1, n):
        elek[kat] = False
  return [i for i in range(2, limit + 1) if elek[i]]

asallar = asal_bul(100)
print(f"100'e kadar {len(asallar)} asal sayı bulundu:")
print(asallar)
print("-" * 34)
print(f"Ortalama : {statistics.mean(asallar):.2f}")
print(f"Medyan   : {statistics.median(asallar)}")
print(f"Toplam   : {sum(asallar)}")`
  }
];

const MD_TEMPLATES: { name: string; code: string }[] = [
  {
    name: 'README Şablonu',
    code: `# SamedHub Kod Lab Ultra

Gerçek **Python 3**, **TypeScript**, **Web Stüdyo (Tailwind / Chart.js / Three.js)** ve **Canlı REPL Konsolu** tek ekranda.

## Kısayollar
- \`Ctrl/Cmd + Enter\` → Çalıştır
- \`Ctrl/Cmd + F\` → Bul ve Değiştir
- \`Ctrl/Cmd + Z\` → Geri Al`
  },
  {
    name: 'SVG Diyagram',
    code: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 180">
  <rect width="420" height="180" rx="20" fill="#0d1117" stroke="#30363d"/>
  <rect x="24" y="64" width="104" height="52" rx="12" fill="#161b22" stroke="#3fb950" stroke-width="2"/>
  <text x="76" y="95" fill="#f0f6fc" font-size="13" text-anchor="middle" font-family="monospace">Python/TS</text>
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

function buildConsoleBridgeScript(runId: string, enablePerf = false): string {
  const safeId = JSON.stringify(runId);
  const perfCode = enablePerf
    ? `
    let __frames = 0;
    let __lastPerf = performance.now();
    function __tickPerf() {
      __frames++;
      const now = performance.now();
      if (now - __lastPerf >= 900) {
        const fps = Math.round((__frames * 1000) / (now - __lastPerf));
        const nodes = document.body ? document.body.getElementsByTagName('*').length : 0;
        parent.postMessage({ source: 'samedhub-perf', runId: __RUN_ID, fps, nodes }, '*');
        __frames = 0;
        __lastPerf = now;
      }
      requestAnimationFrame(__tickPerf);
    }
    requestAnimationFrame(__tickPerf);
  `
    : '';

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
    window.addEventListener('message', (ev) => {
      const msg = ev.data;
      if (!msg || msg.source !== 'samedhub-repl') return;
      try {
        const val = (0, eval)(msg.code);
        __send('repl', '← ' + __fmt(val));
      } catch (err) {
        __send('error', err && err.message ? err.message : String(err));
      }
    });
    ${perfCode}
  `;
}

function buildCdnScriptTags(cdnLibs: string[]): string {
  return cdnLibs
    .map((id) => CDN_LIBS.find((l) => l.id === id))
    .filter((l): l is CdnLibDef => Boolean(l))
    .map((l) => `<script src="${l.scriptUrl}"><\/script>`)
    .join('\n');
}

function buildWebStudioDocument(
  files: WebFiles,
  cdnLibs: string[],
  runId: string
): string {
  const safeUserJs = files.js.replace(/<\/script>/gi, '<\\/script>');
  const cdnTags = buildCdnScriptTags(cdnLibs);
  return `<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
${cdnTags}
<style>${files.css}</style>
</head>
<body>
${files.html}
<script>${buildConsoleBridgeScript(runId, true)}<\/script>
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

function buildStandaloneExportHtml(files: WebFiles, cdnLibs: string[]): string {
  const safeUserJs = files.js.replace(/<\/script>/gi, '<\\/script>');
  const cdnTags = buildCdnScriptTags(cdnLibs);
  return `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>SamedHub Kod Lab Çıktısı</title>
  ${cdnTags}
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
    ${buildConsoleBridgeScript(runId, false)}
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
  ownedRepos = [],
  onCommitToRepo,
  onCodeShot,
  onSaveAsSnippet,
  onNotify
}: CodePlaygroundProps) {
  const initialDraft = useMemo(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) {
        return JSON.parse(raw) as Partial<{
          mode: 'web' | 'js' | 'py' | 'md';
          web: WebFiles;
          js: string;
          py: string;
          md: string;
          tsMode: boolean;
          cdnLibs: string[];
        }>;
      }
    } catch {
      // ignore
    }
    return null;
  }, []);

  const [mode, setMode] = useState<'web' | 'js' | 'py' | 'md'>(
    initialDraft?.mode || 'web'
  );
  const [webTab, setWebTab] = useState<'html' | 'css' | 'js'>('html');
  const [webFiles, setWebFiles] = useState<WebFiles>(
    initialDraft?.web || WEB_TEMPLATES[0].files
  );
  const [jsCode, setJsCode] = useState(
    initialDraft?.js || JS_TEMPLATES[0].code
  );
  const [tsMode, setTsMode] = useState<boolean>(initialDraft?.tsMode ?? true);
  const [pyCode, setPyCode] = useState(
    initialDraft?.py || PY_TEMPLATES[0].code
  );
  const [mdCode, setMdCode] = useState(
    initialDraft?.md || MD_TEMPLATES[0].code
  );
  const [cdnLibs, setCdnLibs] = useState<string[]>(
    initialDraft?.cdnLibs || ['confetti']
  );

  const [autoRun, setAutoRun] = useState(true);
  const [showCdnBar, setShowCdnBar] = useState(false);
  const [viewportMode, setViewportMode] = useState<'full' | 'mobile'>('full');
  const [splitLayout, setSplitLayout] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : false
  );
  const [autoFullscreen, setAutoFullscreen] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('samedhub-kodlab-autofullscreen');
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });
  const [outputFullscreen, setOutputFullscreen] = useState(false);
  const [fsShowWebConsole, setFsShowWebConsole] = useState(false);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 390,
    h: typeof window !== 'undefined' ? window.innerHeight : 844
  }));
  const [perfStats, setPerfStats] = useState<{ fps: number; nodes: number } | null>(null);

  const [webPreviewSrc, setWebPreviewSrc] = useState('');
  const [jsRunnerSrc, setJsRunnerSrc] = useState('');
  const [pyReady, setPyReady] = useState(false);
  const [pyRunning, setPyRunning] = useState(false);
  const [pyStatus, setPyStatus] = useState<string>('');
  const [logs, setLogs] = useState<ConsoleEntry[]>([]);
  const [logFilter, setLogFilter] = useState<'all' | 'log' | 'warn' | 'error'>('all');
  const [copied, setCopied] = useState(false);

  // Interactive REPL input state
  const [replInput, setReplInput] = useState('');
  const [replHistory, setReplHistory] = useState<string[]>([]);
  const [replHistPtr, setReplHistPtr] = useState(-1);

  // Saved workspaces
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

  // Commit to Repo inline drawer
  const [showCommitDrawer, setShowCommitDrawer] = useState(false);
  const [targetRepoId, setTargetRepoId] = useState('');
  const [commitPath, setCommitPath] = useState('src/kod-lab.html');
  const [commitMsg, setCommitMsg] = useState('Kod Lab’dan eklendi');
  const [committing, setCommitting] = useState(false);

  const activeRunIdRef = useRef<string>('');
  const webIframeRef = useRef<HTMLIFrameElement | null>(null);
  const jsIframeRef = useRef<HTMLIFrameElement | null>(null);
  const pyWorkerRef = useRef<Worker | null>(null);
  const pyRunningRef = useRef(false);
  const fsStageRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const syncViewport = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener('resize', syncViewport);
    window.addEventListener('orientationchange', syncViewport);
    return () => {
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('samedhub-kodlab-autofullscreen', autoFullscreen ? '1' : '0');
    } catch {
      // ignore
    }
  }, [autoFullscreen]);

  const deviceLabel =
    viewport.w < 640 ? 'Mobil' : viewport.w < 1024 ? 'Tablet' : 'Masaüstü';
  const orientationLabel = viewport.w >= viewport.h ? 'Yatay' : 'Dikey';

  const enterNativeFullscreen = useCallback((el: HTMLElement | null) => {
    if (!el) return;
    const target = el as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    try {
      if (target.requestFullscreen) {
        const res = target.requestFullscreen();
        if (res && typeof res.catch === 'function') res.catch(() => {});
      } else if (target.webkitRequestFullscreen) {
        target.webkitRequestFullscreen();
      }
    } catch {
      // CSS 100dvh fixed overlay acts as seamless fullscreen on iOS Safari & restricted iframes
    }
  }, []);

  const exitNativeFullscreen = useCallback(() => {
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    try {
      if (doc.fullscreenElement && doc.exitFullscreen) {
        doc.exitFullscreen().catch(() => {});
      } else if (doc.webkitFullscreenElement && doc.webkitExitFullscreen) {
        doc.webkitExitFullscreen();
      }
    } catch {
      // ignore
    }
  }, []);

  const openOutputFullscreen = useCallback(() => {
    setOutputFullscreen(true);
    window.requestAnimationFrame(() => {
      enterNativeFullscreen(fsStageRef.current);
    });
  }, [enterNativeFullscreen]);

  const closeOutputFullscreen = useCallback(() => {
    setOutputFullscreen(false);
    setFsShowWebConsole(false);
    exitNativeFullscreen();
  }, [exitNativeFullscreen]);

  useEffect(() => {
    if (!outputFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeOutputFullscreen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [outputFullscreen, closeOutputFullscreen]);

  // Auto-save draft
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(
          DRAFT_KEY,
          JSON.stringify({
            mode,
            web: webFiles,
            js: jsCode,
            py: pyCode,
            md: mdCode,
            tsMode,
            cdnLibs
          })
        );
      } catch {
        // ignore quota
      }
    }, 400);
    return () => window.clearTimeout(timer);
  }, [mode, webFiles, jsCode, pyCode, mdCode, tsMode, cdnLibs]);

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify(savedProjects.slice(0, 12)));
    } catch {
      // ignore
    }
  }, [savedProjects]);

  const appendLog = useCallback(
    (kind: ConsoleEntry['kind'], text: string) => {
      const time = new Date().toLocaleTimeString('tr-TR', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
      setLogs((prev) => [...prev.slice(-85), { kind, text, time }]);
    },
    []
  );

  const spawnPyWorker = useCallback(() => {
    if (pyWorkerRef.current) {
      pyWorkerRef.current.terminate();
      pyWorkerRef.current = null;
    }
    setPyReady(false);
    setPyRunning(false);
    pyRunningRef.current = false;
    setPyStatus('Python 3.12 hazırlanıyor...');

    const worker = new Worker('/py-worker.js?v=2');
    worker.onmessage = (ev: MessageEvent) => {
      const data = ev.data;
      if (!data || typeof data !== 'object') return;
      if (data.type === 'status') {
        setPyStatus(String(data.text || ''));
      } else if (data.type === 'ready') {
        setPyReady(true);
        setPyStatus('Python 3.12 hazır');
      } else if (data.type === 'running') {
        const active = Boolean(data.running);
        pyRunningRef.current = active;
        setPyRunning(active);
      } else if (data.type === 'clear') {
        setLogs([]);
      } else if (data.type === 'error') {
        setPyStatus('Python başlatma hatası');
        pyRunningRef.current = false;
        setPyRunning(false);
        appendLog('error', String(data.text || 'Python motoru başlatılamadı.'));
      } else if (data.type === 'out') {
        appendLog(data.kind || 'log', String(data.text ?? ''));
      }
    };
    worker.onerror = (err) => {
      setPyStatus('Python Worker hatası');
      pyRunningRef.current = false;
      setPyRunning(false);
      appendLog('error', err.message || 'Python arka plan motorunda hata oluştu.');
    };
    pyWorkerRef.current = worker;
    return worker;
  }, [appendLog]);

  // Terminate worker cleanly on unmount
  useEffect(() => {
    return () => {
      pyWorkerRef.current?.terminate();
      pyWorkerRef.current = null;
    };
  }, []);

  // Prewarm Python Web Worker when user opens Python 3 tab
  useEffect(() => {
    if (mode === 'py' && !pyWorkerRef.current) {
      spawnPyWorker();
    }
  }, [mode, spawnPyWorker]);

  const handleStopPython = useCallback(() => {
    playTap(340);
    spawnPyWorker();
    appendLog('info', 'Program durduruldu.');
    onNotify('Python programı durduruldu');
  }, [spawnPyWorker, appendLog, onNotify]);

  const executeWeb = useCallback(
    (files: WebFiles, libs: string[]) => {
      const id = `web_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      activeRunIdRef.current = id;
      setLogs([]);
      setPerfStats(null);
      setWebPreviewSrc(buildWebStudioDocument(files, libs, id));
    },
    []
  );

  const executeJs = useCallback((codeToRun: string, isTs: boolean) => {
    const id = `js_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    activeRunIdRef.current = id;
    setLogs([]);
    const runnable = isTs ? stripTypeScriptTypes(codeToRun) : codeToRun;
    setJsRunnerSrc(buildAsyncJsRunnerHtml(runnable, id));
  }, []);

  const executePy = useCallback(
    (codeToRun: string, isRepl = false) => {
      if (!isRepl) setLogs([]);
      let worker = pyWorkerRef.current;
      // If an infinite loop is currently running, restart the worker cleanly before new run
      if (!worker || (!isRepl && pyRunningRef.current)) {
        worker = spawnPyWorker();
      }
      worker.postMessage({
        source: 'samedhub-py-cmd',
        code: codeToRun,
        isRepl
      });
    },
    [spawnPyWorker]
  );

  // Auto-run Web Studio with debounce
  useEffect(() => {
    if (mode !== 'web' || !autoRun) return;
    const t = window.setTimeout(() => {
      executeWeb(webFiles, cdnLibs);
    }, 450);
    return () => window.clearTimeout(t);
  }, [mode, autoRun, webFiles, cdnLibs, executeWeb]);

  useEffect(() => {
    if (mode === 'web' && !webPreviewSrc) {
      executeWeb(webFiles, cdnLibs);
    }
  }, [mode, webPreviewSrc, webFiles, cdnLibs, executeWeb]);

  // Handle incoming code from CodeViewer, SnippetLibrary, or ?lab=... shared link
  useEffect(() => {
    if (!incoming) return;
    if (incoming.sharedState) {
      const s = incoming.sharedState;
      setMode(s.m);
      if (s.w) setWebFiles(s.w);
      if (s.j !== undefined) setJsCode(s.j);
      if (s.p !== undefined) setPyCode(s.p);
      if (s.d !== undefined) setMdCode(s.d);
      if (s.ts !== undefined) setTsMode(s.ts);
      if (s.libs) setCdnLibs(s.libs);
      if (s.m === 'web' && s.w) executeWeb(s.w, s.libs || []);
      else if (s.m === 'js' && s.j !== undefined) executeJs(s.j, Boolean(s.ts));
      else if (s.m === 'py' && s.p !== undefined) executePy(s.p);
      onConsumeIncoming?.();
      return;
    }

    setMode(incoming.mode);
    if (incoming.mode === 'web') {
      const split = splitFullHtmlToWebFiles(incoming.code);
      setWebFiles(split);
      setWebTab('html');
      executeWeb(split, cdnLibs);
    } else if (incoming.mode === 'py') {
      setPyCode(incoming.code);
      executePy(incoming.code);
    } else if (incoming.mode === 'md') {
      setMdCode(incoming.code);
    } else {
      const useTs = Boolean(incoming.tsMode);
      setTsMode(useTs);
      setJsCode(incoming.code);
      executeJs(incoming.code, useTs);
    }
    onConsumeIncoming?.();
  }, [incoming, onConsumeIncoming, cdnLibs, executeWeb, executeJs, executePy]);

  // Listen to Web Studio & JS/TS sandbox iframe messages
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      const data = e.data;
      if (!data || typeof data !== 'object') return;

      if (
        data.source === 'samedhub-runner' &&
        data.runId === activeRunIdRef.current
      ) {
        appendLog(data.kind || 'log', String(data.text ?? ''));
      } else if (
        data.source === 'samedhub-perf' &&
        data.runId === activeRunIdRef.current
      ) {
        setPerfStats({ fps: Number(data.fps) || 0, nodes: Number(data.nodes) || 0 });
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [appendLog]);

  const handleRun = useCallback(() => {
    playCommitSuccess();
    if (mode === 'web') {
      executeWeb(webFiles, cdnLibs);
      if (autoFullscreen) openOutputFullscreen();
      else onNotify('Web Stüdyo çalıştırıldı');
    } else if (mode === 'py') {
      executePy(pyCode);
      if (autoFullscreen) openOutputFullscreen();
    } else if (mode === 'md') {
      if (autoFullscreen) openOutputFullscreen();
      else onNotify('Önizleme güncel');
    } else {
      executeJs(jsCode, tsMode);
      if (autoFullscreen) openOutputFullscreen();
    }
  }, [
    mode,
    webFiles,
    cdnLibs,
    pyCode,
    jsCode,
    tsMode,
    autoFullscreen,
    executeWeb,
    executePy,
    executeJs,
    openOutputFullscreen,
    onNotify
  ]);

  const handleReplSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const expr = replInput.trim();
    if (!expr) return;
    playTap(580);
    setReplHistory((prev) => [expr, ...prev.filter((x) => x !== expr).slice(0, 19)]);
    setReplHistPtr(-1);
    setReplInput('');
    appendLog('repl', `${mode === 'py' ? '>>>' : '>'} ${expr}`);

    if (mode === 'py') {
      executePy(expr, true);
    } else if (mode === 'web') {
      webIframeRef.current?.contentWindow?.postMessage(
        { source: 'samedhub-repl', code: expr },
        '*'
      );
    } else if (mode === 'js') {
      const target = jsIframeRef.current?.contentWindow;
      if (target) {
        target.postMessage(
          { source: 'samedhub-repl', code: tsMode ? stripTypeScriptTypes(expr) : expr },
          '*'
        );
      } else {
        executeJs(expr, tsMode);
      }
    }
  };

  const activeCode =
    mode === 'web'
      ? webFiles[webTab]
      : mode === 'py'
        ? pyCode
        : mode === 'md'
          ? mdCode
          : jsCode;

  const activeEditorLang: EditorLanguage =
    mode === 'web'
      ? webTab
      : mode === 'py'
        ? 'py'
        : mode === 'md'
          ? 'md'
          : tsMode
            ? 'ts'
            : 'js';

  const setActiveCode = (next: string) => {
    if (mode === 'web') {
      setWebFiles((prev) => ({ ...prev, [webTab]: next }));
    } else if (mode === 'py') {
      setPyCode(next);
    } else if (mode === 'md') {
      setMdCode(next);
    } else {
      setJsCode(next);
    }
  };

  const getExportContentAndMeta = () => {
    if (mode === 'web') {
      return {
        content: buildStandaloneExportHtml(webFiles, cdnLibs),
        ext: 'html',
        language: 'HTML/CSS',
        defaultPath: 'src/kod-lab.html'
      };
    }
    if (mode === 'py') {
      return {
        content: pyCode,
        ext: 'py',
        language: 'Python',
        defaultPath: 'src/main.py'
      };
    }
    if (mode === 'md') {
      return {
        content: mdCode,
        ext: 'md',
        language: 'Markdown',
        defaultPath: 'docs/notlar.md'
      };
    }
    return {
      content: jsCode,
      ext: tsMode ? 'ts' : 'js',
      language: tsMode ? 'TypeScript' : 'JavaScript',
      defaultPath: tsMode ? 'src/script.ts' : 'src/script.js'
    };
  };

  const handleCopy = async () => {
    playTap(600);
    try {
      const { content } = getExportContentAndMeta();
      await navigator.clipboard.writeText(content);
      setCopied(true);
      onNotify(mode === 'web' ? 'Tam HTML kopyalandı' : 'Kod kopyalandı');
      setTimeout(() => setCopied(false), 1500);
    } catch {
      onNotify('Kopyalanamadı');
    }
  };

  const handleShareLink = async () => {
    playTap(620);
    const payload: SharedLabState = {
      m: mode,
      w: mode === 'web' ? webFiles : undefined,
      j: mode === 'js' ? jsCode : undefined,
      p: mode === 'py' ? pyCode : undefined,
      d: mode === 'md' ? mdCode : undefined,
      ts: mode === 'js' ? tsMode : undefined,
      libs: mode === 'web' ? cdnLibs : undefined
    };
    const token = await encodeLabShare(payload);
    const url = `${window.location.origin}/?lab=${token}`;

    if (typeof navigator !== 'undefined' && 'share' in navigator) {
      try {
        await navigator.share({
          title: 'SamedHub Kod Lab Paylaşımı',
          text: 'Bu canlı kodu SamedHub Kod Lab’da açıp çalıştır:',
          url
        });
        onNotify('Canlı kod linki paylaşıldı!');
        return;
      } catch {
        // fallback to clipboard
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      onNotify('Paylaşılabilir canlı ?lab linki kopyalandı!');
    } catch {
      onNotify('Link oluşturuldu ama kopyalanamadı');
    }
  };

  const handleDownloadCode = () => {
    playTap(580);
    const { content, ext } = getExportContentAndMeta();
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
      py: pyCode,
      md: mdCode,
      tsMode,
      cdnLibs,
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
    const { content, language } = getExportContentAndMeta();
    const title =
      saveName.trim() ||
      `Kod Lab (${language})`;
    await onSaveAsSnippet({ title, code: content, language });
  };

  const openCommitDrawer = () => {
    playTap(560);
    const { defaultPath } = getExportContentAndMeta();
    setCommitPath(defaultPath);
    setCommitMsg(`Kod Lab’dan ${defaultPath} eklendi`);
    if (ownedRepos.length > 0 && !targetRepoId) {
      setTargetRepoId(ownedRepos[0].id);
    }
    setShowCommitDrawer((v) => !v);
    setShowSavedDrawer(false);
  };

  const handleCommitSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onCommitToRepo || !targetRepoId || committing) return;
    const cleanPath = commitPath.trim().replace(/^\/+/, '');
    if (!/^[a-zA-Z0-9._/-]+$/.test(cleanPath)) {
      onNotify('Dosya yolu geçersiz karakter içeriyor');
      return;
    }
    setCommitting(true);
    try {
      const { content, language } = getExportContentAndMeta();
      await onCommitToRepo({
        repoId: targetRepoId,
        path: cleanPath,
        content: content.slice(0, 24500),
        language,
        commitMessage: commitMsg.trim() || `${cleanPath} güncellendi`
      });
      setShowCommitDrawer(false);
    } finally {
      setCommitting(false);
    }
  };

  const toggleCdnLib = (id: string) => {
    playTap(540);
    setCdnLibs((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const filteredLogs = useMemo(() => {
    if (logFilter === 'all') return logs;
    if (logFilter === 'log')
      return logs.filter(
        (l) =>
          l.kind === 'log' ||
          l.kind === 'info' ||
          l.kind === 'table' ||
          l.kind === 'repl'
      );
    return logs.filter((l) => l.kind === logFilter);
  }, [logs, logFilter]);

  const errorCount = logs.filter((l) => l.kind === 'error').length;
  const isSvgDoc = mode === 'md' && mdCode.trim().toLowerCase().startsWith('<svg');

  return (
    <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 space-y-3.5 animate-spring">
      {/* Top Mode & Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--bg)] p-1 text-xs overflow-x-auto max-w-full">
          {(
            [
              ['web', 'Web', Eye, 'var(--link)'],
              ['js', tsMode ? 'TS / JS' : 'JS / TS', Terminal, 'var(--accent)'],
              ['py', 'Python 3', FileCode2, '#3572A5'],
              ['md', 'MD/SVG', FileText, 'var(--star)']
            ] as const
          ).map(([id, label, Icon, col]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                playTap(540);
                setMode(id);
              }}
              className="btn-spring inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-semibold whitespace-nowrap"
              style={{
                backgroundColor: mode === id ? 'var(--surface-2)' : 'transparent',
                color: mode === id ? 'var(--fg)' : 'var(--muted)'
              }}
            >
              <Icon className="h-3.5 w-3.5" style={{ color: col }} />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {mode === 'web' && (
            <>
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

              <button
                type="button"
                onClick={() => {
                  playTap(520);
                  setShowCdnBar((v) => !v);
                }}
                className="btn-spring inline-flex h-9 items-center gap-1 rounded-xl border px-2.5 text-xs font-semibold"
                style={{
                  borderColor:
                    showCdnBar || cdnLibs.length > 0
                      ? 'var(--link)'
                      : 'var(--border)',
                  backgroundColor: 'var(--bg)',
                  color:
                    showCdnBar || cdnLibs.length > 0
                      ? 'var(--link)'
                      : 'var(--muted)'
                }}
                title="Harici CDN kütüphane ekle (Tailwind, Chart.js, Three.js...)"
              >
                <Package className="h-3.5 w-3.5" />
                <span className="mono text-[11px]">{cdnLibs.length}</span>
              </button>
            </>
          )}

          {mode === 'js' && (
            <button
              type="button"
              onClick={() => {
                playTap(540);
                setTsMode((v) => !v);
                onNotify(!tsMode ? 'TypeScript modu aktif' : 'Saf JavaScript modu');
              }}
              className="btn-spring inline-flex h-9 items-center rounded-xl border px-2.5 mono text-xs font-bold"
              style={{
                borderColor: tsMode ? '#3178C6' : 'var(--border)',
                backgroundColor: tsMode
                  ? 'rgba(49, 120, 198, 0.16)'
                  : 'var(--bg)',
                color: tsMode ? '#58A6FF' : 'var(--muted)'
              }}
              title="TypeScript tip dönüştürücüyü aç/kapat"
            >
              {tsMode ? 'TS' : 'JS'}
            </button>
          )}

          <button
            type="button"
            onClick={handleShareLink}
            className="btn-spring inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--link)]"
            aria-label="Canlı kod linki paylaş"
            title="Paylaşılabilir canlı ?lab linki oluştur"
          >
            <Link2 className="h-3.5 w-3.5" />
          </button>

          {onCommitToRepo && (
            <button
              type="button"
              onClick={openCommitDrawer}
              className="btn-spring inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--accent)]"
              aria-label="Repoya commit et"
              title="Doğrudan SamedHub reposuna commit et"
            >
              <GitCommitHorizontal className="h-4 w-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              playTap(500);
              setShowSavedDrawer((v) => !v);
              setShowCommitDrawer(false);
            }}
            className="btn-spring inline-flex h-9 items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2 text-xs font-medium text-[var(--fg)]"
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
                      : mode === 'py'
                        ? 'main.py'
                        : mode === 'md'
                          ? 'README.md'
                          : tsMode
                            ? 'playground.ts'
                            : 'playground.js',
                  language:
                    mode === 'web'
                      ? webTab.toUpperCase()
                      : mode === 'py'
                        ? 'Python'
                        : mode === 'md'
                          ? 'Markdown'
                          : tsMode
                            ? 'TypeScript'
                            : 'JavaScript',
                  code: activeCode
                });
              }}
              className="btn-spring inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)]"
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
              className="btn-spring inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)]"
              aria-label="Snippet olarak kaydet"
              title="Snippet kütüphanesine buluta kaydet"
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

          <button
            type="button"
            onClick={() => {
              playTap(540);
              const next = !autoFullscreen;
              setAutoFullscreen(next);
              onNotify(
                next
                  ? 'Tam ekran çalıştırma açık (cihaza otomatik uyarlanır)'
                  : 'Satır içi çalıştırma modu'
              );
            }}
            className="btn-spring inline-flex min-h-[36px] items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold"
            style={{
              borderColor: autoFullscreen ? 'var(--accent)' : 'var(--border)',
              backgroundColor: autoFullscreen
                ? 'color-mix(in srgb, var(--accent) 14%, var(--bg))'
                : 'var(--bg)',
              color: autoFullscreen ? 'var(--accent)' : 'var(--muted)'
            }}
            title="Çalıştırınca cihaza göre otomatik tam ekran aç"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            <span className="hidden xs:inline sm:inline">Tam Ekran</span>
          </button>

          {mode === 'py' && pyRunning && (
            <button
              type="button"
              onClick={handleStopPython}
              className="btn-spring inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[var(--danger)] px-3 py-1.5 text-xs font-semibold text-white"
              title="Çalışan Python kodunu durdur"
            >
              <Square className="h-3 w-3" fill="currentColor" />
              <span>Durdur</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleRun}
            className="btn-spring inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-fg)]"
            title={
              mode === 'md'
                ? 'Tam ekranda önizle'
                : 'Çalıştır (Ctrl/Cmd + Enter)'
            }
          >
            <Play className="h-3.5 w-3.5" fill="currentColor" />
            <span>{mode === 'md' ? 'Önizle' : 'Çalıştır'}</span>
          </button>
        </div>
      </div>

      {/* CDN Package Manager Bar (Web Studio) */}
      {mode === 'web' && showCdnBar && (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3 space-y-2 animate-spring">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[var(--fg)]">
              Tek Tıkla CDN Kütüphane Ekle
            </span>
            <span className="text-[11px] text-[var(--muted)]">
              Önizleme &amp; dışa aktarmaya otomatik eklenir
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {CDN_LIBS.map((lib) => {
              const active = cdnLibs.includes(lib.id);
              return (
                <button
                  key={lib.id}
                  type="button"
                  onClick={() => toggleCdnLib(lib.id)}
                  className="btn-spring rounded-full border px-3 py-1 text-xs font-semibold"
                  style={{
                    borderColor: active ? 'var(--accent)' : 'var(--border)',
                    backgroundColor: active
                      ? 'color-mix(in srgb, var(--accent) 16%, var(--bg))'
                      : 'var(--surface)',
                    color: active ? 'var(--accent)' : 'var(--muted)'
                  }}
                >
                  {active ? '✓ ' : '+ '}
                  {lib.name}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Commit Directly to SamedHub Repo Drawer */}
      {showCommitDrawer && onCommitToRepo && (
        <form
          onSubmit={handleCommitSubmit}
          className="rounded-2xl border border-[var(--accent)]/40 bg-[var(--bg)] p-3.5 space-y-2.5 animate-spring"
        >
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--fg)]">
              <GitCommitHorizontal className="h-4 w-4 text-[var(--accent)]" />
              <span>Kod Lab’dan Doğrudan Repoya Commit Et</span>
            </span>
            <button
              type="button"
              onClick={() => setShowCommitDrawer(false)}
              className="text-[var(--muted)]"
              aria-label="Kapat"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {ownedRepos.length === 0 ? (
            <p className="text-xs text-[var(--muted)] m-0">
              Önce giriş yapıp en az bir repo oluşturmalısın; sonra buradan tek tıkla commit edebilirsin.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  value={targetRepoId}
                  onChange={(e) => setTargetRepoId(e.target.value)}
                  className="mono min-h-[36px] rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--fg)] outline-none"
                >
                  {ownedRepos.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.isPublic ? 'Açık' : 'Gizli'})
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={commitPath}
                  onChange={(e) => setCommitPath(e.target.value)}
                  placeholder="src/dosya.ts"
                  className="mono min-h-[36px] rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs text-[var(--fg)] outline-none focus:border-[var(--accent)]"
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={commitMsg}
                  onChange={(e) => setCommitMsg(e.target.value)}
                  placeholder="Commit mesajı..."
                  className="flex-1 min-h-[36px] rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs text-[var(--fg)] outline-none focus:border-[var(--accent)]"
                />
                <button
                  type="submit"
                  disabled={committing}
                  className="btn-spring min-h-[36px] rounded-xl bg-[var(--accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-fg)] disabled:opacity-60"
                >
                  {committing ? 'Commit...' : 'Commit Et'}
                </button>
              </div>
            </>
          )}
        </form>
      )}

      {/* Saved Workspaces Drawer */}
      {showSavedDrawer && (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3.5 space-y-2.5 animate-spring">
          <div className="flex items-center gap-2">
            <input
              type="text"
              maxLength={50}
              value={saveName}
              onChange={(e) => setSaveName(e.target.value)}
              placeholder="Çalışma adı (örn: Python Analiz)"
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
                      setPyCode(proj.py || PY_TEMPLATES[0].code);
                      setMdCode(proj.md);
                      setTsMode(Boolean(proj.tsMode));
                      setCdnLibs(proj.cdnLibs || []);
                      if (proj.mode === 'web') executeWeb(proj.web, proj.cdnLibs || []);
                      else if (proj.mode === 'js') executeJs(proj.js, Boolean(proj.tsMode));
                      else if (proj.mode === 'py') executePy(proj.py || PY_TEMPLATES[0].code);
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
                    const nextLibs = tpl.libs || [];
                    setCdnLibs(nextLibs);
                    setWebFiles(tpl.files);
                    executeWeb(tpl.files, nextLibs);
                    if (autoFullscreen) openOutputFullscreen();
                  }}
                  className="btn-spring rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs text-[var(--muted)] hover:text-[var(--fg)]"
                >
                  {tpl.name}
                </button>
              ))
            : mode === 'py'
              ? PY_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.name}
                    type="button"
                    onClick={() => {
                      playTap(520);
                      setPyCode(tpl.code);
                      executePy(tpl.code);
                      if (autoFullscreen) openOutputFullscreen();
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
                        setTsMode(tpl.ts);
                        setJsCode(tpl.code);
                        executeJs(tpl.code, tpl.ts);
                        if (autoFullscreen) openOutputFullscreen();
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
                setCdnLibs(WEB_TEMPLATES[0].libs || []);
                executeWeb(WEB_TEMPLATES[0].files, WEB_TEMPLATES[0].libs || []);
              } else if (mode === 'py') {
                setPyCode(PY_TEMPLATES[0].code);
              } else if (mode === 'md') {
                setMdCode(MD_TEMPLATES[0].code);
              } else {
                setTsMode(JS_TEMPLATES[0].ts);
                setJsCode(JS_TEMPLATES[0].code);
                executeJs(JS_TEMPLATES[0].code, JS_TEMPLATES[0].ts);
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

      {/* Main Workspace Grid */}
      <div
        className={`grid gap-3.5 ${
          splitLayout ? 'grid-cols-1 md:grid-cols-2 items-start' : 'grid-cols-1'
        }`}
      >
        {/* Editor Column */}
        <div className="space-y-2 min-w-0">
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
            minHeight={splitLayout ? 350 : mode === 'web' ? 250 : 240}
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
                <div className="flex items-center gap-2 min-w-0">
                  <FileCode2 className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                  <span className="truncate">Canlı Önizleme</span>
                  {perfStats && (
                    <span className="hidden xs:inline-flex sm:inline-flex items-center gap-1 rounded-md bg-[var(--bg)] border border-[var(--border)] px-1.5 py-0.5 mono text-[10px] text-[var(--accent)]">
                      <Activity className="h-2.5 w-2.5" />
                      {perfStats.fps} FPS · {perfStats.nodes} DOM
                    </span>
                  )}
                  {errorCount > 0 && (
                    <span className="rounded-full bg-[var(--danger)]/15 px-1.5 py-0.5 mono text-[10px] font-bold text-[var(--danger)]">
                      {errorCount} hata
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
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
                      openOutputFullscreen();
                    }}
                    className="btn-spring inline-flex h-6 items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-1.5 text-[10px] font-semibold text-[var(--accent)]"
                    aria-label="Tam ekran aç"
                    title="Cihaza uyumlu tam ekran aç"
                  >
                    <Maximize2 className="h-3 w-3" />
                    <span className="hidden sm:inline">Tam Ekran</span>
                  </button>
                </div>
              </div>

              <div className="bg-[#090d14] flex justify-center">
                {outputFullscreen ? (
                  <div className="flex h-64 w-full flex-col items-center justify-center gap-2 text-xs text-[var(--muted)]">
                    <span>Tam ekran modunda çalışıyor</span>
                    <button
                      type="button"
                      onClick={openOutputFullscreen}
                      className="btn-spring rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-[var(--fg)]"
                    >
                      Tam Ekrana Dön
                    </button>
                  </div>
                ) : (
                  <iframe
                    ref={webIframeRef}
                    title="Web Stüdyo Canlı Önizleme"
                    sandbox="allow-scripts"
                    srcDoc={webPreviewSrc}
                    className={`border-0 bg-[#0d1117] transition-all ${
                      splitLayout ? 'h-[360px]' : 'h-64'
                    } ${
                      viewportMode === 'mobile'
                        ? 'w-[375px] max-w-full border-x border-[var(--border)]'
                        : 'w-full'
                    }`}
                  />
                )}
              </div>
            </div>
          )}

          {mode === 'md' && (
            <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg)]">
              <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface-2)] px-3 py-1.5 text-[11px] text-[var(--muted)]">
                <span>
                  {isSvgDoc ? 'Canlı SVG Önizleme' : 'Canlı Markdown Önizleme'}
                </span>
                <div className="flex items-center gap-2">
                  <span className="mono text-[var(--star)]">
                    {isSvgDoc ? 'diagram.svg' : 'README.md'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      playTap(520);
                      openOutputFullscreen();
                    }}
                    className="btn-spring inline-flex h-6 items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-1.5 text-[10px] font-semibold text-[var(--accent)]"
                    aria-label="Tam ekran önizle"
                    title="Tam ekranda aç"
                  >
                    <Maximize2 className="h-3 w-3" />
                  </button>
                </div>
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

          {/* Integrated Console + Interactive REPL Command Line */}
          {mode !== 'md' && (
            <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg)]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)] px-3 py-1.5 text-[11px] text-[var(--muted)]">
                <div className="flex items-center gap-1.5">
                  <Terminal className="h-3.5 w-3.5 text-[var(--accent)]" />
                  <span>
                    {mode === 'py'
                      ? pyStatus || 'Python 3 Konsolu'
                      : mode === 'web'
                        ? 'Önizleme Konsolu'
                        : tsMode
                          ? 'TypeScript / Async Konsol'
                          : 'Async JS Konsolu'}{' '}
                    ({logs.length})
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

                  <button
                    type="button"
                    onClick={() => {
                      playTap(520);
                      openOutputFullscreen();
                    }}
                    className="ml-1 btn-spring inline-flex h-6 items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-1.5 text-[10px] font-semibold text-[var(--accent)]"
                    aria-label="Konsolu tam ekran aç"
                    title="Çıktıyı cihaza uyumlu tam ekran aç"
                  >
                    <Maximize2 className="h-3 w-3" />
                  </button>
                </div>
              </div>

              <div
                className={`code-scroll overflow-y-auto p-3 mono text-xs space-y-1.5 ${
                  mode === 'web'
                    ? 'min-h-[76px] max-h-40'
                    : mode === 'py'
                      ? 'min-h-[220px] max-h-96'
                      : 'min-h-[140px] max-h-64'
                }`}
              >
                {filteredLogs.length === 0 ? (
                  <p className="text-[var(--muted)] m-0">
                    {mode === 'py'
                      ? pyRunning
                        ? 'Python 3.12 çalışıyor...'
                        : pyReady
                          ? 'Python 3.12 hazır! Çalıştır butonuna dokun veya alttaki >>> REPL satırını kullan.'
                          : `${pyStatus || 'Python 3.12 hazırlanıyor...'} (ilk açılış ~1 sn sürer)`
                      : mode === 'web'
                        ? 'Web uygulamasındaki console.log ve hatalar burada görünür; alttaki REPL’den canlı ifade çalıştırabilirsin.'
                        : 'Kodu çalıştırmak için Çalıştır butonuna dokun (Ctrl/Cmd + Enter).'}
                  </p>
                ) : (
                  filteredLogs.map((entry, idx) => {
                    const isPyAscii = mode === 'py' && entry.kind === 'log';
                    return (
                      <div
                        key={idx}
                        className={
                          isPyAscii
                            ? 'leading-5'
                            : 'flex items-start gap-2 border-b border-[var(--border)]/40 pb-1 last:border-b-0 last:pb-0'
                        }
                      >
                        {!isPyAscii && (
                          <span className="text-[10px] text-[var(--muted)]/60 shrink-0 pt-0.5">
                            {entry.time}
                          </span>
                        )}
                        <pre
                          className={`m-0 flex-1 font-inherit ${
                            isPyAscii
                              ? 'whitespace-pre overflow-x-auto leading-5'
                              : 'whitespace-pre-wrap break-words'
                          }`}
                          style={{
                            color:
                              entry.kind === 'error'
                                ? 'var(--danger)'
                                : entry.kind === 'warn'
                                  ? 'var(--star)'
                                  : entry.kind === 'info'
                                    ? 'var(--accent)'
                                    : entry.kind === 'table' || entry.kind === 'repl'
                                      ? 'var(--link)'
                                      : 'var(--fg)'
                          }}
                        >
                          {entry.text}
                        </pre>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Interactive REPL Command Input */}
              <form
                onSubmit={handleReplSubmit}
                className="flex items-center gap-1.5 border-t border-[var(--border)] bg-[var(--surface-2)]/65 px-2.5 py-1.5"
              >
                <span className="mono text-xs font-bold text-[var(--accent)] shrink-0">
                  {mode === 'py' ? '>>>' : '>'}
                </span>
                <input
                  type="text"
                  value={replInput}
                  onChange={(e) => setReplInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowUp' && replHistory.length > 0) {
                      e.preventDefault();
                      const next = Math.min(replHistPtr + 1, replHistory.length - 1);
                      setReplHistPtr(next);
                      setReplInput(replHistory[next]);
                    } else if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      const next = replHistPtr - 1;
                      setReplHistPtr(next);
                      setReplInput(next >= 0 ? replHistory[next] : '');
                    }
                  }}
                  placeholder={
                    mode === 'py'
                      ? 'Python ifadesi çalıştır (örn: sum(range(101)))'
                      : 'Canlı REPL ifadesi (örn: 2 ** 16 veya document.title)'
                  }
                  className="mono flex-1 min-w-0 bg-transparent text-xs text-[var(--fg)] placeholder:text-[var(--muted)]/70 outline-none"
                />
                <button
                  type="submit"
                  className="btn-spring inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[var(--accent)] text-[var(--accent-fg)]"
                  aria-label="REPL ifadesini çalıştır"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </form>

              {mode === 'js' && jsRunnerSrc && (
                <iframe
                  ref={jsIframeRef}
                  title="Async JS/TS Sandbox Runner"
                  sandbox="allow-scripts"
                  srcDoc={jsRunnerSrc}
                  aria-hidden="true"
                  tabIndex={-1}
                  className="fixed -left-[9999px] top-0 h-px w-px opacity-0 pointer-events-none"
                />
              )}
            </div>
          )}
        </div>
      </div>

      {/* Device-Adaptive Fullscreen Runner Stage (100% x 100dvh via Portal on document.body) */}
      {outputFullscreen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={fsStageRef}
            role="dialog"
            aria-modal="true"
            aria-label="Tam Ekran Çalıştırma Alanı"
            className="fixed inset-0 z-[9999] flex flex-col bg-[#090d14] text-[var(--fg)] fs-stage"
          >
          {/* Sleek Adaptive Fullscreen Top HUD */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface)]/95 px-3 py-2 backdrop-blur-md shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => {
                  playTap(460);
                  closeOutputFullscreen();
                }}
                className="btn-spring inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs font-semibold text-[var(--fg)]"
                aria-label="Tam ekrandan çık"
              >
                <Minimize2 className="h-3.5 w-3.5 text-[var(--accent)]" />
                <span>Koda Dön</span>
              </button>

              <span className="mono hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 py-1 text-[11px] text-[var(--muted)]">
                {viewport.w < 640 ? (
                  <Smartphone className="h-3 w-3 text-[var(--link)]" />
                ) : (
                  <Monitor className="h-3 w-3 text-[var(--link)]" />
                )}
                <span>
                  {deviceLabel} · {orientationLabel} · {viewport.w}×{viewport.h}
                </span>
              </span>

              {mode === 'web' && perfStats && (
                <span className="mono inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 py-1 text-[10px] text-[var(--accent)]">
                  <Activity className="h-3 w-3" />
                  {perfStats.fps} FPS
                </span>
              )}

              {mode === 'py' && (
                <span className="mono text-[11px] text-[var(--muted)] truncate">
                  {pyRunning ? 'Çalışıyor...' : pyStatus || 'Python 3.12'}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {mode === 'web' && (
                <button
                  type="button"
                  onClick={() => {
                    playTap(520);
                    setFsShowWebConsole((v) => !v);
                  }}
                  className="btn-spring inline-flex min-h-[34px] items-center gap-1 rounded-xl border px-2.5 py-1 text-xs font-semibold"
                  style={{
                    borderColor: fsShowWebConsole ? 'var(--accent)' : 'var(--border)',
                    backgroundColor: 'var(--bg)',
                    color: fsShowWebConsole ? 'var(--accent)' : 'var(--muted)'
                  }}
                >
                  <Terminal className="h-3.5 w-3.5" />
                  <span>Konsol ({logs.length})</span>
                </button>
              )}

              {mode === 'py' && pyRunning && (
                <button
                  type="button"
                  onClick={handleStopPython}
                  className="btn-spring inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-[var(--danger)] px-3 py-1 text-xs font-semibold text-white"
                >
                  <Square className="h-3 w-3" fill="currentColor" />
                  <span>Durdur</span>
                </button>
              )}

              {mode !== 'md' && (
                <button
                  type="button"
                  onClick={() => {
                    playCommitSuccess();
                    if (mode === 'web') executeWeb(webFiles, cdnLibs);
                    else if (mode === 'py') executePy(pyCode);
                    else executeJs(jsCode, tsMode);
                  }}
                  className="btn-spring inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3 py-1 text-xs font-semibold text-[var(--accent-fg)]"
                >
                  <Play className="h-3.5 w-3.5" fill="currentColor" />
                  <span className="hidden xs:inline sm:inline">Yeniden</span>
                </button>
              )}
            </div>
          </div>

          {/* Fullscreen Body Content */}
          <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden">
            {mode === 'web' && (
              <>
                <iframe
                  ref={webIframeRef}
                  title="Web Stüdyo Tam Ekran Önizleme"
                  sandbox="allow-scripts"
                  srcDoc={webPreviewSrc}
                  className="flex-1 w-full h-full border-0 bg-[#0d1117]"
                />
                {fsShowWebConsole && (
                  <div className="border-t border-[var(--border)] bg-[var(--bg)] max-h-[36dvh] flex flex-col shrink-0">
                    <div className="code-scroll flex-1 overflow-y-auto p-2.5 mono text-xs space-y-1">
                      {filteredLogs.length === 0 ? (
                        <p className="m-0 text-[var(--muted)]">Henüz konsol çıktısı yok.</p>
                      ) : (
                        filteredLogs.map((entry, idx) => (
                          <div key={idx} className="flex items-start gap-2">
                            <span className="text-[10px] text-[var(--muted)]/60 shrink-0">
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
                                        : entry.kind === 'repl'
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
                  </div>
                )}
              </>
            )}

            {mode === 'md' && (
              isSvgDoc ? (
                <iframe
                  title="SVG Tam Ekran Önizleme"
                  sandbox=""
                  srcDoc={`<!DOCTYPE html><html><body style="margin:0;width:100vw;height:100dvh;display:grid;place-items:center;background:#090d14;padding:16px;box-sizing:border-box;">${mdCode}</body></html>`}
                  className="flex-1 w-full h-full border-0 bg-[#090d14]"
                />
              ) : (
                <div className="code-scroll flex-1 overflow-y-auto p-5 sm:p-8 mx-auto w-full max-w-4xl">
                  <MarkdownView content={mdCode} />
                </div>
              )
            )}

            {(mode === 'py' || mode === 'js') && (
              <>
                <div className="code-scroll flex-1 overflow-auto p-4 sm:p-6 mono flex flex-col justify-center items-center">
                  <div className="w-full max-w-5xl space-y-2">
                    {filteredLogs.length === 0 ? (
                      <p className="text-center text-sm text-[var(--muted)] m-0">
                        {mode === 'py'
                          ? pyRunning
                            ? 'Python 3.12 çalışıyor...'
                            : pyReady
                              ? 'Çıktı bekleniyor...'
                              : `${pyStatus || 'Python 3.12 hazırlanıyor...'}`
                          : 'Çalıştırılıyor...'}
                      </p>
                    ) : (
                      filteredLogs.map((entry, idx) => {
                        const isPyAscii = mode === 'py' && entry.kind === 'log';
                        return (
                          <div
                            key={idx}
                            className={
                              isPyAscii
                                ? 'flex justify-center'
                                : 'flex items-start gap-2 border-b border-[var(--border)]/40 pb-1.5 last:border-b-0'
                            }
                          >
                            {!isPyAscii && (
                              <span className="text-[11px] text-[var(--muted)]/60 shrink-0 pt-0.5">
                                {entry.time}
                              </span>
                            )}
                            <pre
                              className={`m-0 font-inherit ${
                                isPyAscii
                                  ? 'whitespace-pre overflow-x-auto max-w-full'
                                  : 'flex-1 whitespace-pre-wrap break-words text-sm'
                              }`}
                              style={{
                                ...(isPyAscii
                                  ? {
                                      fontSize: 'clamp(11px, 2.5vw, 22px)',
                                      lineHeight: 1.32
                                    }
                                  : {}),
                                color:
                                  entry.kind === 'error'
                                    ? 'var(--danger)'
                                    : entry.kind === 'warn'
                                      ? 'var(--star)'
                                      : entry.kind === 'info'
                                        ? 'var(--accent)'
                                        : entry.kind === 'table' || entry.kind === 'repl'
                                          ? 'var(--link)'
                                          : 'var(--fg)'
                              }}
                            >
                              {entry.text}
                            </pre>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Pinned Fullscreen Interactive REPL */}
                <form
                  onSubmit={handleReplSubmit}
                  className="flex items-center gap-2 border-t border-[var(--border)] bg-[var(--surface)]/95 px-3 py-2.5 shrink-0"
                >
                  <span className="mono text-sm font-bold text-[var(--accent)] shrink-0">
                    {mode === 'py' ? '>>>' : '>'}
                  </span>
                  <input
                    type="text"
                    value={replInput}
                    onChange={(e) => setReplInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowUp' && replHistory.length > 0) {
                        e.preventDefault();
                        const next = Math.min(replHistPtr + 1, replHistory.length - 1);
                        setReplHistPtr(next);
                        setReplInput(replHistory[next]);
                      } else if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        const next = replHistPtr - 1;
                        setReplHistPtr(next);
                        setReplInput(next >= 0 ? replHistory[next] : '');
                      }
                    }}
                    placeholder={
                      mode === 'py'
                        ? 'Python REPL komutu yaz...'
                        : 'JS/TS REPL komutu yaz...'
                    }
                    className="mono flex-1 min-w-0 bg-transparent text-sm text-[var(--fg)] placeholder:text-[var(--muted)]/70 outline-none"
                  />
                  <button
                    type="submit"
                    className="btn-spring inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--accent)] text-[var(--accent-fg)]"
                    aria-label="REPL ifadesini çalıştır"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </form>
              </>
            )}
          </div>
        </div>,
          document.body
        )}
    </section>
  );
}
