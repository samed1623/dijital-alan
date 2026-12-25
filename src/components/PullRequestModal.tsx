import { useEffect, useMemo, useState } from 'react';
import { GitPullRequest, X } from 'lucide-react';
import type { RepoFile } from '../types';
import { computeLineDiff } from '../utils/syntax';
import { CommitDiffView } from './CommitDiffView';
import { playTap } from '../utils/sound';

interface PullRequestModalProps {
  open: boolean;
  onClose: () => void;
  defaultBranch: string;
  files: RepoFile[];
  onSubmit: (data: {
    title: string;
    description: string;
    sourceBranch: string;
    targetBranch: string;
    filePath: string;
    proposedContent: string;
    diffPatch: string;
    additions: number;
    deletions: number;
  }) => Promise<void>;
}

export function PullRequestModal({
  open,
  onClose,
  defaultBranch,
  files,
  onSubmit
}: PullRequestModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [sourceBranch, setSourceBranch] = useState('feat/gelistirme');
  const [selectedExistingId, setSelectedExistingId] = useState<string>('');
  const [filePath, setFilePath] = useState('src/yeni-modul.ts');
  const [proposedContent, setProposedContent] = useState('');
  const [showDiffPreview, setShowDiffPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setShowDiffPreview(false);
    setSourceBranch(`feat/pr-${Math.floor(100 + Math.random() * 899)}`);
    if (files.length > 0) {
      const first = files[0];
      setSelectedExistingId(first.id);
      setFilePath(first.path);
      setProposedContent(first.content);
      setTitle(`${first.path} güncellemesi`);
    } else {
      setSelectedExistingId('__new__');
      setFilePath('src/ozellik.ts');
      setProposedContent('// Yeni özellik kodu\nexport const hazir = true;\n');
      setTitle('Yeni özellik modülü eklendi');
    }
    setDescription('');
  }, [open, files]);

  const originalContent = useMemo(() => {
    const match = files.find((f) => f.path === filePath.trim());
    return match ? match.content : '';
  }, [files, filePath]);

  const liveDiff = useMemo(
    () => computeLineDiff(originalContent, proposedContent),
    [originalContent, proposedContent]
  );

  if (!open) return null;

  const handleSelectFile = (val: string) => {
    playTap(520);
    setSelectedExistingId(val);
    if (val === '__new__') {
      setFilePath('src/yeni-dosya.ts');
      setProposedContent('// Yeni dosya içeriği\n');
    } else {
      const found = files.find((f) => f.id === val);
      if (found) {
        setFilePath(found.path);
        setProposedContent(found.content);
        if (!title.trim()) setTitle(`${found.path} güncellemesi`);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanBranch = sourceBranch.trim();
    const cleanPath = filePath.trim().replace(/^\/+/, '');
    if (!/^[a-zA-Z0-9._/-]+$/.test(cleanBranch)) {
      setError('Dal adı sadece harf, rakam, nokta, tire, alt çizgi veya / içerebilir.');
      return;
    }
    if (!/^[a-zA-Z0-9._/-]+$/.test(cleanPath)) {
      setError('Dosya yolu geçersiz karakter içeriyor.');
      return;
    }
    if (!title.trim()) {
      setError('Pull Request başlığı gerekli.');
      return;
    }
    if (proposedContent === originalContent && originalContent !== '') {
      setError('Dosyada henüz bir değişiklik yapmadın.');
      return;
    }

    setError(null);
    setSaving(true);
    try {
      await onSubmit({
        title: title.trim(),
        description: description.trim(),
        sourceBranch: cleanBranch,
        targetBranch: defaultBranch || 'main',
        filePath: cleanPath,
        proposedContent,
        diffPatch: liveDiff.patch,
        additions: liveDiff.additions,
        deletions: liveDiff.deletions
      });
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Pull Request açılamadı.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="modal-backdrop fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 p-0 sm:p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pr-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="modal-panel w-full sm:max-w-xl rounded-t-3xl sm:rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 space-y-3.5 max-h-[92vh] overflow-y-auto"
      >
        <div className="mx-auto h-1 w-10 rounded-full bg-[var(--border-strong)] sm:hidden" />

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <GitPullRequest className="h-5 w-5 text-[var(--accent)]" />
            <h2 id="pr-modal-title" className="text-base font-semibold text-[var(--fg)]">
              Yeni Pull Request Aç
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

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-3 py-2 text-xs text-[var(--danger)]"
          >
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="space-y-1">
            <label htmlFor="pr-branch" className="block text-xs text-[var(--muted)]">
              Kaynak Dal (Branch)
            </label>
            <input
              id="pr-branch"
              type="text"
              required
              maxLength={40}
              value={sourceBranch}
              onChange={(e) => setSourceBranch(e.target.value)}
              className="mono w-full min-h-[40px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--link)] outline-none focus:border-[var(--accent)]"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="pr-target-file" className="block text-xs text-[var(--muted)]">
              Hedef Dosya
            </label>
            <select
              id="pr-target-file"
              value={selectedExistingId}
              onChange={(e) => handleSelectFile(e.target.value)}
              className="mono w-full min-h-[40px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--fg)] outline-none"
            >
              {files.map((f) => (
                <option key={f.id} value={f.id}>
                  Düzenle: {f.path}
                </option>
              ))}
              <option value="__new__">+ Yeni dosya öner</option>
            </select>
          </div>
        </div>

        {selectedExistingId === '__new__' && (
          <div className="space-y-1">
            <label htmlFor="pr-new-path" className="block text-xs text-[var(--muted)]">
              Yeni Dosya Yolu
            </label>
            <input
              id="pr-new-path"
              type="text"
              required
              maxLength={120}
              value={filePath}
              onChange={(e) => setFilePath(e.target.value)}
              placeholder="src/yeni-ozellik.ts"
              className="mono w-full min-h-[40px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--fg)] outline-none focus:border-[var(--accent)]"
            />
          </div>
        )}

        <div className="space-y-1">
          <label htmlFor="pr-title" className="block text-xs text-[var(--muted)]">
            PR Başlığı
          </label>
          <input
            id="pr-title"
            type="text"
            required
            maxLength={120}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Örn: Mobil kart performans iyileştirmesi"
            className="w-full min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--fg)] outline-none focus:border-[var(--accent)]"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="pr-desc" className="block text-xs text-[var(--muted)]">
            Açıklama (İsteğe bağlı)
          </label>
          <textarea
            id="pr-desc"
            rows={2}
            maxLength={2000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Ne değişti, neden bu iyileştirmeyi öneriyorsun?"
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 text-xs text-[var(--fg)] outline-none focus:border-[var(--accent)]"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-[var(--muted)]">
              Önerilen Kod ({filePath})
            </span>
            <div className="flex items-center gap-2">
              <span className="mono text-[11px] font-semibold">
                <span className="text-[var(--accent)]">+{liveDiff.additions}</span>{' '}
                <span className="text-[var(--danger)]">-{liveDiff.deletions}</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  playTap(540);
                  setShowDiffPreview((v) => !v);
                }}
                className="btn-spring rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--link)]"
              >
                {showDiffPreview ? 'Kodu Düzenle' : 'Diff Önizle'}
              </button>
            </div>
          </div>

          {showDiffPreview ? (
            <CommitDiffView
              patch={liveDiff.patch}
              filePath={filePath}
              additions={liveDiff.additions}
              deletions={liveDiff.deletions}
            />
          ) : (
            <textarea
              rows={9}
              maxLength={25000}
              spellCheck={false}
              value={proposedContent}
              onChange={(e) => setProposedContent(e.target.value)}
              className="mono w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 text-xs leading-relaxed text-[var(--fg)] outline-none focus:border-[var(--link)]"
            />
          )}
        </div>

        <button
          type="submit"
          disabled={saving}
          className="btn-spring w-full min-h-[46px] rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-fg)] disabled:opacity-60"
        >
          {saving ? 'Gönderiliyor...' : `Pull Request Aç (${sourceBranch} → ${defaultBranch})`}
        </button>
      </form>
    </div>
  );
}
