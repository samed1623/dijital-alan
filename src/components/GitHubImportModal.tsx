import { useState } from 'react';
import { DownloadCloud, Loader2, X } from 'lucide-react';
import { detectLanguageFromPath } from '../utils/syntax';
import { playTap } from '../utils/sound';

export interface ImportedGitHubRepoPayload {
  name: string;
  description: string;
  language: string;
  tags: string[];
  defaultBranch: string;
  readme: string;
  forkedFrom: string;
  files: { path: string; content: string; language: string }[];
}

interface GitHubImportModalProps {
  open: boolean;
  onClose: () => void;
  onImport: (payload: ImportedGitHubRepoPayload) => Promise<void>;
}

const QUICK_REPOS = [
  'samed1623/yerel-forum',
  'samed1623/cleaner-pro',
  'samed1623/dcbot',
  'samed1623/mysite'
];

const TEXT_EXTENSIONS = [
  '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.py', '.html', '.css',
  '.json', '.md', '.kt', '.go', '.rs', '.sh', '.sql', '.yml', '.yaml',
  '.toml', '.txt', '.java', '.xml', '.gradle'
];

function decodeUtf8Base64(b64: string): string {
  const clean = b64.replace(/\s+/g, '');
  const bin = atob(clean);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function parseRepoSlug(input: string): { owner: string; repo: string } | null {
  const trimmed = input
    .trim()
    .replace(/^https?:\/\/(www\.)?github\.com\//i, '')
    .replace(/\.git$/i, '')
    .replace(/^\/+|\/+$/g, '');
  const parts = trimmed.split('/').filter(Boolean);
  if (parts.length < 2) return null;
  const [owner, repo] = parts;
  if (!/^[a-zA-Z0-9._-]+$/.test(owner) || !/^[a-zA-Z0-9._-]+$/.test(repo)) {
    return null;
  }
  return { owner, repo };
}

export function GitHubImportModal({
  open,
  onClose,
  onImport
}: GitHubImportModalProps) {
  const [repoInput, setRepoInput] = useState('');
  const [statusText, setStatusText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const runImport = async (rawInput: string) => {
    const parsed = parseRepoSlug(rawInput);
    if (!parsed) {
      setError('Lütfen "kullanici/repo" veya tam GitHub linki gir (ör: samed1623/yerel-forum).');
      return;
    }

    setError(null);
    setLoading(true);
    setStatusText(`${parsed.owner}/${parsed.repo} bilgileri çekiliyor...`);

    try {
      const repoRes = await fetch(
        `https://api.github.com/repos/${parsed.owner}/${parsed.repo}`,
        { headers: { Accept: 'application/vnd.github+json' } }
      );
      if (!repoRes.ok) {
        if (repoRes.status === 404) {
          throw new Error('Repo bulunamadı veya gizli (yalnızca açık GitHub repoları içe aktarılabilir).');
        }
        if (repoRes.status === 403) {
          throw new Error('GitHub API istek limiti doldu, biraz sonra tekrar dene.');
        }
        throw new Error(`GitHub API hatası (${repoRes.status}).`);
      }

      const meta = (await repoRes.json()) as {
        name: string;
        description?: string | null;
        language?: string | null;
        topics?: string[];
        default_branch?: string;
      };

      // Fetch README if available
      setStatusText('README ve dosyalar indiriliyor...');
      let readme = `# ${meta.name}\n\n${meta.description || 'GitHub üzerinden içe aktarıldı.'}`;
      try {
        const readmeRes = await fetch(
          `https://api.github.com/repos/${parsed.owner}/${parsed.repo}/readme`,
          { headers: { Accept: 'application/vnd.github+json' } }
        );
        if (readmeRes.ok) {
          const rJson = (await readmeRes.json()) as { content?: string };
          if (rJson.content) {
            readme = decodeUtf8Base64(rJson.content).slice(0, 11800);
          }
        }
      } catch {
        // Optional README fallback
      }

      // Fetch root contents (up to 8 text code files <= 24KB)
      const files: { path: string; content: string; language: string }[] = [];
      try {
        const contentsRes = await fetch(
          `https://api.github.com/repos/${parsed.owner}/${parsed.repo}/contents`,
          { headers: { Accept: 'application/vnd.github+json' } }
        );
        if (contentsRes.ok) {
          const items = (await contentsRes.json()) as Array<{
            type: string;
            name: string;
            path: string;
            size: number;
            download_url?: string | null;
          }>;
          const candidates = items
            .filter(
              (item) =>
                item.type === 'file' &&
                item.size > 0 &&
                item.size <= 24000 &&
                item.download_url &&
                /^[a-zA-Z0-9._/-]+$/.test(item.path) &&
                TEXT_EXTENSIONS.some((ext) =>
                  item.name.toLowerCase().endsWith(ext)
                )
            )
            .slice(0, 8);

          for (const f of candidates) {
            if (!f.download_url) continue;
            setStatusText(`İndiriliyor: ${f.path}`);
            const fRes = await fetch(f.download_url);
            if (!fRes.ok) continue;
            const text = (await fRes.text()).slice(0, 24800);
            files.push({
              path: f.path,
              content: text,
              language: detectLanguageFromPath(f.path)
            });
          }
        }
      } catch {
        // Continue with repo metadata + README even if files fetch fails
      }

      const safeName = meta.name.replace(/[^a-zA-Z0-9._-]/g, '-').slice(0, 60);
      const safeTags = Array.from(
        new Set(
          (meta.topics || [])
            .map((t) => t.toLowerCase().replace(/[^a-z0-9-]/g, ''))
            .filter((t) => t.length > 0 && t.length <= 24)
        )
      ).slice(0, 6);

      setStatusText('SamedHub hesabına kaydediliyor...');
      await onImport({
        name: safeName,
        description: (meta.description || `${parsed.owner}/${parsed.repo} reposundan içe aktarıldı.`).slice(0, 240),
        language: (meta.language || (files[0]?.language ?? 'JavaScript')).slice(0, 32),
        tags: safeTags.length > 0 ? safeTags : ['github'],
        defaultBranch: (meta.default_branch || 'main').slice(0, 32),
        readme,
        forkedFrom: `github:${parsed.owner}/${parsed.repo}`.slice(0, 120),
        files
      });

      setRepoInput('');
      setStatusText(null);
      onClose();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'GitHub reposu içe aktarılamadı.'
      );
      setStatusText(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="modal-backdrop fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 p-0 sm:p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gh-import-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onClose();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          runImport(repoInput);
        }}
        className="modal-panel w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 space-y-4"
      >
        <div className="mx-auto h-1 w-10 rounded-full bg-[var(--border-strong)] sm:hidden" />
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <DownloadCloud className="h-5 w-5 text-[var(--link)]" />
            <h2 id="gh-import-title" className="text-base font-semibold text-[var(--fg)]">
              GitHub’dan Repo İçe Aktar
            </h2>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            className="btn-spring inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] text-[var(--muted)]"
            aria-label="Kapat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-xs text-[var(--muted)] leading-relaxed m-0">
          Herhangi bir açık GitHub reposunu yaz; README, etiketler ve kod dosyaları
          doğrudan SamedHub hesabına aktarılsın.
        </p>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-3 py-2 text-xs text-[var(--danger)]"
          >
            {error}
          </div>
        )}

        <div className="space-y-1.5">
          <label htmlFor="gh-repo-slug" className="block text-xs font-medium text-[var(--muted)]">
            GitHub Repo veya URL
          </label>
          <input
            id="gh-repo-slug"
            type="text"
            required
            disabled={loading}
            value={repoInput}
            onChange={(e) => setRepoInput(e.target.value)}
            placeholder="samed1623/yerel-forum"
            className="mono w-full min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-sm text-[var(--fg)] outline-none focus:border-[var(--link)]"
          />
        </div>

        <div className="space-y-1.5">
          <span className="block text-[11px] font-medium text-[var(--muted)]">
            Hızlı Seçim (Açık Repoların)
          </span>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_REPOS.map((slug) => (
              <button
                key={slug}
                type="button"
                disabled={loading}
                onClick={() => {
                  playTap(560);
                  setRepoInput(slug);
                }}
                className="btn-spring mono rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-[11px] text-[var(--link)]"
              >
                {slug}
              </button>
            ))}
          </div>
        </div>

        {statusText && (
          <div className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--accent)]">
            <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
            <span className="truncate">{statusText}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="btn-spring inline-flex w-full min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-fg)] disabled:opacity-60"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>İçe Aktarılıyor...</span>
            </>
          ) : (
            <span>Repoyu İçe Aktar</span>
          )}
        </button>
      </form>
    </div>
  );
}
