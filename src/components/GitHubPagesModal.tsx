import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Copy,
  ExternalLink,
  Globe,
  Monitor,
  RefreshCw,
  Smartphone,
  Tablet,
  X
} from 'lucide-react';
import type { Repo, RepoFile } from '../types';
import { playTap } from '../utils/sound';

interface GitHubPagesModalProps {
  open: boolean;
  repo: Repo;
  files: RepoFile[];
  onClose: () => void;
  onNotify: (msg: string) => void;
}

function normalizePath(p: string): string {
  return p.replace(/^\.?\//, '').replace(/\/+/g, '/').toLowerCase();
}

function resolveRelativePath(baseDir: string, ref: string): string {
  if (/^(https?:|data:|mailto:|#|\/\/)/i.test(ref)) return '';
  const cleanRef = ref.split('?')[0].split('#')[0];
  const stack = baseDir ? baseDir.split('/').filter(Boolean) : [];
  for (const part of cleanRef.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') stack.pop();
    else stack.push(part);
  }
  return stack.join('/').toLowerCase();
}

function buildPagesHtml(repo: Repo, files: RepoFile[], entryFile: RepoFile | null): string {
  if (!entryFile) {
    // Fallback: GitHub Pages auto-generated site from README / description
    const escapedTitle = repo.name.replace(/</g, '&lt;');
    const escapedDesc = (repo.description || 'SamedHub Pages sitesi').replace(/</g, '&lt;');
    const escapedReadme = (repo.readme || 'Bu repoya bir index.html dosyası ekleyerek kendi canlı siteni yayınlayabilirsin.')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapedTitle} · Pages</title><style>body{margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#0d1117;color:#e6edf3;padding:32px 20px;line-height:1.6}main{max-width:820px;margin:0 auto;border:1px solid #30363d;border-radius:10px;background:#161b22;padding:28px}h1{margin:0 0 8px;font-size:28px;color:#58a6ff}p.sub{margin:0 0 20px;color:#8b949e}pre{white-space:pre-wrap;background:#0d1117;border:1px solid #30363d;border-radius:8px;padding:16px;font-size:13px;overflow:auto}</style></head><body><main><h1>${escapedTitle}</h1><p class="sub">${escapedDesc}</p><pre>${escapedReadme}</pre></main></body></html>`;
  }

  const fileMap = new Map<string, RepoFile>();
  for (const f of files) {
    fileMap.set(normalizePath(f.path), f);
  }

  const lastSlash = entryFile.path.lastIndexOf('/');
  const baseDir = lastSlash >= 0 ? entryFile.path.slice(0, lastSlash) : '';
  let html = entryFile.content;

  // Inline local <link rel="stylesheet" href="...">
  html = html.replace(
    /<link\b[^>]*href=["']([^"']+)["'][^>]*>/gi,
    (tag, href: string) => {
      if (!/stylesheet/i.test(tag) && !href.toLowerCase().endsWith('.css')) {
        return tag;
      }
      const key = resolveRelativePath(baseDir, href);
      const found = fileMap.get(key) || fileMap.get(normalizePath(href));
      if (!found || found.content.startsWith('data:')) return tag;
      return `<style data-pages-src="${found.path}">\n${found.content}\n</style>`;
    }
  );

  // Inline local <script src="..."></script>
  html = html.replace(
    /<script\b[^>]*src=["']([^"']+)["'][^>]*>\s*<\/script>/gi,
    (tag, src: string) => {
      const key = resolveRelativePath(baseDir, src);
      const found = fileMap.get(key) || fileMap.get(normalizePath(src));
      if (!found || found.content.startsWith('data:')) return tag;
      const safeJs = found.content.replace(/<\/script>/gi, '<\\/script>');
      return `<script data-pages-src="${found.path}">\n${safeJs}\n</script>`;
    }
  );

  // Inline local binary/image <img src="...">
  html = html.replace(
    /(<img\b[^>]*\bsrc=)(["'])([^"']+)\2/gi,
    (full, prefix: string, quote: string, src: string) => {
      const key = resolveRelativePath(baseDir, src);
      const found = fileMap.get(key) || fileMap.get(normalizePath(src));
      if (!found) return full;
      if (found.content.startsWith('data:')) {
        return `${prefix}${quote}${found.content}${quote}`;
      }
      if (found.path.toLowerCase().endsWith('.svg')) {
        return `${prefix}${quote}data:image/svg+xml;charset=utf-8,${encodeURIComponent(found.content)}${quote}`;
      }
      return full;
    }
  );

  return html;
}

export function GitHubPagesModal({
  open,
  repo,
  files,
  onClose,
  onNotify
}: GitHubPagesModalProps) {
  const htmlFiles = useMemo(() => {
    const list = files.filter(
      (f) =>
        !f.content.startsWith('data:') &&
        /\.(html?|htm)$/i.test(f.path)
    );
    return list.sort((a, b) => {
      const aRoot = a.path.toLowerCase() === 'index.html';
      const bRoot = b.path.toLowerCase() === 'index.html';
      if (aRoot && !bRoot) return -1;
      if (!aRoot && bRoot) return 1;
      return a.path.localeCompare(b.path);
    });
  }, [files]);

  const [selectedHtmlId, setSelectedHtmlId] = useState<string | null>(null);
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [reloadNonce, setReloadNonce] = useState(0);
  const [copied, setCopied] = useState(false);

  const entryFile = useMemo(
    () =>
      htmlFiles.find((f) => f.id === selectedHtmlId) || htmlFiles[0] || null,
    [htmlFiles, selectedHtmlId]
  );

  const bundledHtml = useMemo(
    () => buildPagesHtml(repo, files, entryFile),
    [repo, files, entryFile]
  );

  if (!open || typeof document === 'undefined') return null;

  const pagesDisplayUrl = `https://${repo.ownerName.toLowerCase()}.samedhub.io/${repo.name}/${
    entryFile && entryFile.path.toLowerCase() !== 'index.html' ? entryFile.path : ''
  }`;

  const handleOpenNewTab = () => {
    playTap(600);
    const blob = new Blob([bundledHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank', 'noopener,noreferrer');
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  };

  const handleCopyUrl = async () => {
    playTap(560);
    try {
      await navigator.clipboard.writeText(pagesDisplayUrl);
      setCopied(true);
      onNotify('Pages adresi kopyalandı');
      setTimeout(() => setCopied(false), 1600);
    } catch {
      onNotify('Kopyalanamadı');
    }
  };

  const frameWidth =
    viewport === 'mobile' ? '390px' : viewport === 'tablet' ? '768px' : '100%';

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex flex-col bg-[#0d1117] text-[#e6edf3] overflow-hidden"
      style={{ height: '100dvh', width: '100%' }}
      role="dialog"
      aria-modal="true"
      aria-label="SamedHub Pages Canlı Önizleme"
    >
      {/* Top Browser Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#30363d] bg-[#010409] px-3 py-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex h-2.5 w-2.5 rounded-full bg-[#3FB950] shrink-0" />
          <Globe className="h-4 w-4 text-[#58a6ff] shrink-0" />
          <span className="text-xs font-semibold shrink-0">SamedHub Pages</span>
          <div className="hidden md:flex items-center gap-1 rounded-md border border-[#30363d] bg-[#0d1117] px-2.5 h-7 max-w-sm">
            <span className="mono text-[11px] text-[#8b949e] truncate">
              {pagesDisplayUrl}
            </span>
            <button
              type="button"
              onClick={handleCopyUrl}
              className="text-[#8b949e] hover:text-white shrink-0 ml-1"
              title="Adresi kopyala"
            >
              {copied ? (
                <Check className="h-3 w-3 text-[#3FB950]" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {htmlFiles.length > 1 && (
            <select
              value={entryFile?.id || ''}
              onChange={(e) => setSelectedHtmlId(e.target.value)}
              aria-label="HTML giriş sayfası"
              className="h-7 rounded border border-[#30363d] bg-[#0d1117] px-2 text-xs text-white outline-none mono"
            >
              {htmlFiles.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.path}
                </option>
              ))}
            </select>
          )}

          {/* Responsive Viewport Switcher */}
          <div className="inline-flex items-center rounded border border-[#30363d] bg-[#0d1117] p-0.5">
            {(
              [
                ['desktop', Monitor, 'Masaüstü'],
                ['tablet', Tablet, 'Tablet'],
                ['mobile', Smartphone, 'Mobil']
              ] as const
            ).map(([id, Icon, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  playTap(500);
                  setViewport(id);
                }}
                className="inline-flex h-6 w-7 items-center justify-center rounded"
                style={{
                  backgroundColor: viewport === id ? '#1f6feb' : 'transparent',
                  color: viewport === id ? '#ffffff' : '#8b949e'
                }}
                title={label}
                aria-label={label}
              >
                <Icon className="h-3.5 w-3.5" />
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              playTap(520);
              setReloadNonce((n) => n + 1);
            }}
            className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#30363d] bg-[#161b22] text-[#c9d1d9] hover:text-white"
            title="Yenile"
            aria-label="Önizlemeyi yenile"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={handleOpenNewTab}
            className="gh-btn-green h-7 px-2.5 text-xs"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Yeni Sekmede Aç</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playTap(440);
              onClose();
            }}
            className="inline-flex h-7 items-center gap-1 rounded border border-[#30363d] bg-[#161b22] px-2.5 text-xs text-[#c9d1d9] hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
            <span>Kapat</span>
          </button>
        </div>
      </div>

      {/* Sandboxed Live Preview Frame */}
      <div className="flex-1 min-h-0 bg-[#161b22] flex justify-center overflow-auto p-0 sm:p-3">
        <iframe
          key={`${entryFile?.id || 'readme'}-${reloadNonce}`}
          title={`${repo.name} GitHub Pages Önizleme`}
          srcDoc={bundledHtml}
          sandbox="allow-scripts allow-forms allow-modals"
          className="h-full bg-white transition-all duration-200 border border-[#30363d] rounded-none sm:rounded-md shadow-2xl"
          style={{ width: frameWidth, maxWidth: '100%' }}
        />
      </div>
    </div>,
    document.body
  );
}
