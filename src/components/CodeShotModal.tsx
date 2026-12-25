import { useEffect, useRef, useState } from 'react';
import { Camera, Download, Share2, X } from 'lucide-react';
import { tokenizeLine } from '../utils/syntax';
import { playCommitSuccess, playTap } from '../utils/sound';

export interface CodeShotPayload {
  title: string;
  language: string;
  code: string;
}

interface CodeShotModalProps {
  payload: CodeShotPayload | null;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

interface BackdropPreset {
  id: string;
  name: string;
  from: string;
  to: string;
  cardBg: string;
  border: string;
}

const BACKDROPS: BackdropPreset[] = [
  {
    id: 'ocean',
    name: 'Okyanus',
    from: '#0F2942',
    to: '#1E6091',
    cardBg: '#0D1117',
    border: 'rgba(121, 192, 255, 0.28)'
  },
  {
    id: 'emerald',
    name: 'Zümrüt',
    from: '#0D2E22',
    to: '#1B6B4A',
    cardBg: '#0D1117',
    border: 'rgba(63, 185, 80, 0.30)'
  },
  {
    id: 'sunset',
    name: 'Gün Batımı',
    from: '#7C2D12',
    to: '#C2410C',
    cardBg: '#121216',
    border: 'rgba(251, 146, 60, 0.32)'
  },
  {
    id: 'amber',
    name: 'Kehribar',
    from: '#452A08',
    to: '#A16207',
    cardBg: '#111317',
    border: 'rgba(227, 179, 65, 0.32)'
  },
  {
    id: 'slate',
    name: 'Grafit',
    from: '#1F2937',
    to: '#374151',
    cardBg: '#0B0F14',
    border: 'rgba(156, 163, 175, 0.25)'
  }
];

const CANVAS_TOKEN_COLORS: Record<string, string> = {
  keyword: '#FF7B72',
  string: '#79C0FF',
  comment: '#8B949E',
  number: '#E3B341',
  func: '#3FB950',
  plain: '#F0F6FC'
};

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function CodeShotModal({
  payload,
  onClose,
  onNotify
}: CodeShotModalProps) {
  const [presetId, setPresetId] = useState('ocean');
  const [showLineNums, setShowLineNums] = useState(true);
  const [compactPad, setCompactPad] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const preset =
    BACKDROPS.find((b) => b.id === presetId) || BACKDROPS[0];

  useEffect(() => {
    if (!payload || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rawLines = payload.code.split('\n').slice(0, 38);
    const truncated = payload.code.split('\n').length > 38;
    const lines = truncated ? [...rawLines, '// ... (devamı SamedHub’da)'] : rawLines;

    const fontSize = 14;
    const lineHeight = 23;
    const fontSpec = `${fontSize}px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
    ctx.font = fontSpec;

    const maxLineWidth = Math.max(
      320,
      ...lines.map((l) => ctx.measureText(l.slice(0, 96)).width)
    );

    const outerPad = compactPad ? 28 : 48;
    const cardPadX = 24;
    const gutterW = showLineNums ? 40 : 0;
    const headerH = 44;
    const footerH = 30;
    const cardW = Math.min(820, Math.ceil(maxLineWidth + cardPadX * 2 + gutterW + 24));
    const cardH = headerH + lines.length * lineHeight + 28 + footerH;
    const totalW = cardW + outerPad * 2;
    const totalH = cardH + outerPad * 2;

    const dpr = 2;
    canvas.width = totalW * dpr;
    canvas.height = totalH * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Gradient backdrop
    const grad = ctx.createLinearGradient(0, 0, totalW, totalH);
    grad.addColorStop(0, preset.from);
    grad.addColorStop(1, preset.to);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, totalW, totalH);

    // Subtle radial sheen
    const glow = ctx.createRadialGradient(
      totalW * 0.2,
      totalH * 0.15,
      10,
      totalW * 0.2,
      totalH * 0.15,
      totalW * 0.7
    );
    glow.addColorStop(0, 'rgba(255,255,255,0.12)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, totalW, totalH);

    // Card shadow + body
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 34;
    ctx.shadowOffsetY = 18;
    drawRoundRect(ctx, outerPad, outerPad, cardW, cardH, 18);
    ctx.fillStyle = preset.cardBg;
    ctx.fill();
    ctx.restore();

    // Card border
    drawRoundRect(ctx, outerPad, outerPad, cardW, cardH, 18);
    ctx.strokeStyle = preset.border;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Traffic lights
    const dotY = outerPad + 22;
    const dotColors = ['#FF5F56', '#FFBD2E', '#27C93F'];
    dotColors.forEach((col, i) => {
      ctx.beginPath();
      ctx.arc(outerPad + 22 + i * 18, dotY, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
    });

    // Filename title
    ctx.font = '600 13px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillStyle = '#C9D1D9';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(payload.title.slice(0, 48), outerPad + cardW / 2, dotY);

    // Language badge
    ctx.textAlign = 'right';
    ctx.font = '600 11px ui-monospace, monospace';
    ctx.fillStyle = '#8B949E';
    ctx.fillText(payload.language, outerPad + cardW - 20, dotY);

    // Header divider
    ctx.beginPath();
    ctx.moveTo(outerPad, outerPad + headerH);
    ctx.lineTo(outerPad + cardW, outerPad + headerH);
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Code lines
    ctx.font = fontSpec;
    ctx.textBaseline = 'top';

    lines.forEach((line, idx) => {
      const y = outerPad + headerH + 14 + idx * lineHeight;
      if (showLineNums) {
        ctx.textAlign = 'right';
        ctx.fillStyle = 'rgba(139, 148, 158, 0.55)';
        ctx.fillText(String(idx + 1), outerPad + cardPadX + gutterW - 14, y);
      }

      ctx.textAlign = 'left';
      let cursorX = outerPad + cardPadX + gutterW;
      const clipped = line.slice(0, 96);
      const tokens = tokenizeLine(clipped);
      for (const tok of tokens) {
        ctx.fillStyle = CANVAS_TOKEN_COLORS[tok.type] || '#F0F6FC';
        ctx.fillText(tok.text, cursorX, y);
        cursorX += ctx.measureText(tok.text).width;
      }
    });

    // Footer watermark
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.font = '500 11px ui-monospace, monospace';
    ctx.fillStyle = 'rgba(139, 148, 158, 0.65)';
    ctx.fillText(
      'samedbinay.cloud.run · SamedHub',
      outerPad + cardW - 20,
      outerPad + cardH - 16
    );
  }, [payload, preset, showLineNums, compactPad]);

  if (!payload) return null;

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    playCommitSuccess();
    const link = document.createElement('a');
    const safeName =
      payload.title.replace(/[^a-zA-Z0-9._-]/g, '-').slice(0, 40) || 'kod-karti';
    link.download = `${safeName}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    onNotify('Kod kartı PNG olarak indirildi!');
  };

  const handleSharePng = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    playTap(640);
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      const file = new File([blob], 'samedhub-kod.png', { type: 'image/png' });
      if (
        typeof navigator !== 'undefined' &&
        'share' in navigator &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] })
      ) {
        try {
          await navigator.share({
            title: payload.title,
            text: `${payload.title} · SamedHub`,
            files: [file]
          });
          onNotify('Kod kartı paylaşıldı!');
          return;
        } catch {
          // User canceled share
          return;
        }
      }
      handleDownloadPng();
    }, 'image/png');
  };

  return (
    <div
      className="modal-backdrop fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 p-0 sm:p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="codeshot-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel w-full sm:max-w-2xl rounded-t-3xl sm:rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4 max-h-[92vh] overflow-y-auto">
        <div className="mx-auto h-1 w-10 rounded-full bg-[var(--border-strong)] sm:hidden" />

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Camera className="h-5 w-5 text-[var(--accent)]" />
            <h2 id="codeshot-title" className="text-base font-semibold text-[var(--fg)]">
              Kod Kartı Oluştur (PNG)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-spring inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] text-[var(--muted)]"
            aria-label="Kapat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Theme & Layout Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {BACKDROPS.map((b) => {
              const active = b.id === preset.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    playTap(520);
                    setPresetId(b.id);
                  }}
                  className="btn-spring inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium"
                  style={{
                    borderColor: active ? 'var(--accent)' : 'var(--border)',
                    backgroundColor: active ? 'var(--surface-2)' : 'var(--bg)',
                    color: active ? 'var(--fg)' : 'var(--muted)'
                  }}
                >
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{
                      background: `linear-gradient(135deg, ${b.from}, ${b.to})`
                    }}
                  />
                  <span>{b.name}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => {
                playTap(500);
                setShowLineNums((v) => !v);
              }}
              className="btn-spring rounded-lg border px-2.5 py-1"
              style={{
                borderColor: showLineNums ? 'var(--accent)' : 'var(--border)',
                color: showLineNums ? 'var(--fg)' : 'var(--muted)'
              }}
            >
              Satır No
            </button>
            <button
              type="button"
              onClick={() => {
                playTap(500);
                setCompactPad((v) => !v);
              }}
              className="btn-spring rounded-lg border px-2.5 py-1"
              style={{
                borderColor: compactPad ? 'var(--accent)' : 'var(--border)',
                color: compactPad ? 'var(--fg)' : 'var(--muted)'
              }}
            >
              Kompakt
            </button>
          </div>
        </div>

        {/* Canvas Preview */}
        <div className="overflow-auto rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-2 flex justify-center">
          <canvas
            ref={canvasRef}
            className="max-w-full h-auto rounded-xl"
            style={{ maxHeight: '420px', objectFit: 'contain' }}
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleDownloadPng}
            className="btn-spring inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs sm:text-sm font-semibold text-[var(--accent-fg)]"
          >
            <Download className="h-4 w-4" />
            <span>PNG İndir</span>
          </button>
          <button
            type="button"
            onClick={handleSharePng}
            className="btn-spring inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-2 text-xs sm:text-sm font-semibold text-[var(--fg)]"
          >
            <Share2 className="h-4 w-4 text-[var(--link)]" />
            <span>Mobilden Paylaş</span>
          </button>
        </div>
      </div>
    </div>
  );
}
