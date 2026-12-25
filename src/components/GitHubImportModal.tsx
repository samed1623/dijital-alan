import { useState } from 'react';
import { DownloadCloud, Loader2, X } from 'lucide-react';
import { detectLanguageFromPath } from '../utils/syntax';
import { prepareUploadedFiles } from '../utils/unzip';
import { playTap } from '../utils/sound';

export interface ImportedGitHubRepoPayload {
  name: string;
  description: string;
  language: string;
  tags: string[];
  defaultBranch: string;
  readme: string;
  forkedFrom: string;
  files: { path: string; content: string; language: string; isBinary?: boolean }[];
}

interface GitHubImportModalProps {
  open: boolean;
  onClose: () => void;
  onImport: (
    payload: ImportedGitHubRepoPayload,
    onProgress?: (status: string) => void
  ) => Promise<void>;
}

const QUICK_REPOS = [
  'samed1623/yerel-forum',
  'samed1623/cleaner-pro',
  'samed1623/dcbot',
  'samed1623/mysite'
];

const IGNORED_IMPORT_FILES = new Set([
  'package-lock.json',
  'yarn.lock',
  'pnpm-lock.yaml',
  'bun.lock',
  'bun.lockb',
  'composer.lock'
]);

function parseRepoSlug(
  input: string
): { owner: string; repo: string; branch?: string } | null {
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
  let branch: string | undefined;
  if (parts.length >= 4 && parts[2] === 'tree') {
    branch = parts.slice(3).join('/');
  }
  return { owner, repo, branch };
}

function guessPrimaryLanguage(
  files: { path: string; language: string }[]
): string {
  const counts = new Map<string, number>();
  for (const f of files) {
    if (
      f.language === 'Markdown' ||
      f.language === 'Metin' ||
      f.language === 'Görsel' ||
      f.language === 'Font' ||
      f.language === 'Config' ||
      f.language === 'JSON'
    ) {
      continue;
    }
    counts.set(f.language, (counts.get(f.language) || 0) + 1);
  }
  let best = 'JavaScript';
  let bestCount = 0;
  for (const [lang, count] of counts.entries()) {
    if (count > bestCount) {
      best = lang;
      bestCount = count;
    }
  }
  return best;
}

export function GitHubImportModal({
  open,
  onClose,
  onImport
}: GitHubImportModalProps) {
  const [repoInput, setRepoInput] = useState('');
  const [branchInput, setBranchInput] = useState('');
  const [statusText, setStatusText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const runImport = async (rawInput: string) => {
    const parsed = parseRepoSlug(rawInput);
    if (!parsed) {
      setError(
        'Lütfen "kullanici/repo" veya tam GitHub linki gir (ör: samed1623/yerel-forum).'
      );
      return;
    }

    const explicitBranch = branchInput.trim() || parsed.branch || '';

    setError(null);
    setLoading(true);
    setStatusText(`${parsed.owner}/${parsed.repo} arşivi indiriliyor...`);

    try {
      // 1) Fetch optional metadata from GitHub API (never blocks import if rate-limited!)
      let meta: {
        name?: string;
        description?: string | null;
        language?: string | null;
        topics?: string[];
        default_branch?: string;
      } | null = null;

      try {
        const metaRes = await fetch(
          `https://api.github.com/repos/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}`,
          { headers: { Accept: 'application/vnd.github+json' } }
        );
        if (metaRes.ok) {
          meta = await metaRes.json();
        }
      } catch {
        // Ignore API rate limit / offline metadata error; ZIP proxy handles everything!
      }

      const targetBranch = explicitBranch || meta?.default_branch || '';

      // 2) Download the ENTIRE repo ZIP via our rate-limit-free server proxy (/api/github-zip)
      const qs = new URLSearchParams({
        owner: parsed.owner,
        repo: parsed.repo
      });
      if (targetBranch) qs.set('branch', targetBranch);

      setStatusText(
        `${parsed.owner}/${parsed.repo} tüm klasör ve dosyaları indiriliyor...`
      );
      const zipRes = await fetch(`/api/github-zip?${qs.toString()}`);
      if (!zipRes.ok) {
        let errMsg = `GitHub arşivi indirilemedi (${zipRes.status}).`;
        try {
          const j = (await zipRes.json()) as { error?: string };
          if (j.error) errMsg = j.error;
        } catch {
          // keep fallback
        }
        throw new Error(errMsg);
      }

      const resolvedBranch =
        zipRes.headers.get('X-GitHub-Branch') ||
        targetBranch ||
        meta?.default_branch ||
        'main';
      const zipBuffer = await zipRes.arrayBuffer();

      setStatusText('ZIP arşivi açılıyor ve klasör ağacı hazırlanıyor...');
      const zipFile = new File([zipBuffer], `${parsed.repo}.zip`, {
        type: 'application/zip'
      });
      const { files: extracted, skipped } = await prepareUploadedFiles([zipFile]);

      const importedFiles = extracted
        .filter((item) => {
          const base = (item.path.split('/').pop() || '').toLowerCase();
          return !IGNORED_IMPORT_FILES.has(base);
        })
        .map((item) => ({
          path: item.path,
          content: item.content,
          language: detectLanguageFromPath(item.path),
          isBinary: item.isBinary
        }));

      if (importedFiles.length === 0) {
        const reason = skipped[0]
          ? `${skipped[0].name}: ${skipped[0].reason}`
          : 'Repoda içe aktarılacak dosya bulunamadı.';
        throw new Error(reason);
      }

      // Extract README.md directly from the repo files if present
      const readmeEntry = importedFiles.find(
        (f) => f.path.toLowerCase() === 'readme.md' && !f.isBinary
      );
      const safeName = (meta?.name || parsed.repo)
        .replace(/[^a-zA-Z0-9._-]/g, '-')
        .slice(0, 60);

      const readme = (
        readmeEntry?.content ||
        `# ${safeName}\n\n${meta?.description || `${parsed.owner}/${parsed.repo} reposundan tüm dosyalarıyla içe aktarıldı.`}`
      ).slice(0, 11800);

      const safeTags = Array.from(
        new Set(
          (meta?.topics || [])
            .map((t) => t.toLowerCase().replace(/[^a-z0-9-]/g, ''))
            .filter((t) => t.length > 0 && t.length <= 24)
        )
      ).slice(0, 6);

      const detectedLang = (
        meta?.language || guessPrimaryLanguage(importedFiles)
      ).slice(0, 32);

      setStatusText(
        `${importedFiles.length} dosya SamedHub hesabına kaydediliyor...`
      );
      await onImport(
        {
          name: safeName,
          description: (
            meta?.description ||
            `${parsed.owner}/${parsed.repo} reposundan içe aktarıldı (${importedFiles.length} dosya).`
          ).slice(0, 240),
          language: detectedLang,
          tags: safeTags.length > 0 ? safeTags : ['github'],
          defaultBranch: resolvedBranch.slice(0, 32),
          readme,
          forkedFrom: `github:${parsed.owner}/${parsed.repo}`.slice(0, 120),
          files: importedFiles
        },
        (progressMsg) => setStatusText(progressMsg)
      );

      setRepoInput('');
      setBranchInput('');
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
        className="modal-panel w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 space-y-4"
      >
        <div className="mx-auto h-1 w-10 rounded-full bg-[var(--border-strong)] sm:hidden" />
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <DownloadCloud className="h-5 w-5 text-[var(--link)]" />
            <h2
              id="gh-import-title"
              className="text-base font-semibold text-[var(--fg)]"
            >
              GitHub’dan Repo İçe Aktar
            </h2>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            className="btn-spring inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border)] text-[var(--muted)]"
            aria-label="Kapat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-xs text-[var(--muted)] leading-relaxed m-0">
          Herhangi bir açık GitHub reposunu yaz; <strong>tüm klasörler, alt dosyalar, PHP/XML/kodlar, görseller ve README</strong> eksiksiz olarak SamedHub’a aktarılır.
        </p>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-3 py-2 text-xs text-[var(--danger)]"
          >
            {error}
          </div>
        )}

        <div className="space-y-2.5">
          <div className="space-y-1">
            <label
              htmlFor="gh-repo-slug"
              className="block text-xs font-medium text-[var(--muted)]"
            >
              GitHub Repo veya URL
            </label>
            <input
              id="gh-repo-slug"
              type="text"
              required
              disabled={loading}
              value={repoInput}
              onChange={(e) => setRepoInput(e.target.value)}
              placeholder="kullanici/repo veya https://github.com/..."
              className="mono w-full min-h-[40px] rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs sm:text-sm text-[var(--fg)] outline-none focus:border-[var(--link)]"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="gh-repo-branch"
              className="block text-xs font-medium text-[var(--muted)]"
            >
              Dal / Branch <span className="opacity-70">(opsiyonel, otomatik algılar)</span>
            </label>
            <input
              id="gh-repo-branch"
              type="text"
              disabled={loading}
              value={branchInput}
              onChange={(e) => setBranchInput(e.target.value)}
              placeholder="main / master"
              className="mono w-full min-h-[36px] rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs text-[var(--fg)] outline-none focus:border-[var(--link)]"
            />
          </div>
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
                className="mono rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-1 text-[11px] text-[var(--link)] hover:border-[var(--link)]"
              >
                {slug}
              </button>
            ))}
          </div>
        </div>

        {statusText && (
          <div className="flex items-center gap-2 rounded-lg border border-[var(--link)]/35 bg-[var(--link)]/10 px-3 py-2 text-xs text-[var(--link)] mono">
            <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
            <span className="truncate">{statusText}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="gh-btn-green w-full min-h-[42px] px-4 py-2 text-sm disabled:opacity-60"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>İçe Aktarılıyor...</span>
            </>
          ) : (
            <>
              <DownloadCloud className="h-4 w-4" />
              <span>Tüm Dosyalarıyla İçe Aktar</span>
            </>
          )}
        </button>
      </form>
    </div>
  );
}
