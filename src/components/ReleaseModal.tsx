import { useState } from 'react';
import { Tag, X } from 'lucide-react';

interface CreateReleaseModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: {
    tagName: string;
    title: string;
    notes: string;
    prerelease: boolean;
  }) => Promise<void>;
}

export function CreateReleaseModal({
  open,
  onClose,
  onSubmit
}: CreateReleaseModalProps) {
  const [tagName, setTagName] = useState('v1.0.0');
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('## Yenilikler\n- İlk kararlı sürüm yayınlandı\n- Performans ve mobil animasyon iyileştirmeleri');
  const [prerelease, setPrerelease] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTag = tagName.trim();
    if (!/^[a-zA-Z0-9._-]+$/.test(cleanTag)) {
      setError('Etiket yalnızca harf, rakam, nokta, tire veya alt çizgi içerebilir (ör: v1.0.0).');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onSubmit({
        tagName: cleanTag,
        title: title.trim() || `${cleanTag} Sürümü`,
        notes: notes.trim(),
        prerelease
      });
      setTitle('');
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Sürüm yayınlanamadı.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="modal-backdrop fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 p-0 sm:p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="release-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="modal-panel w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 space-y-3.5"
      >
        <div className="mx-auto h-1 w-10 rounded-full bg-[var(--border-strong)] sm:hidden" />
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Tag className="h-5 w-5 text-[var(--accent)]" />
            <h2 id="release-modal-title" className="text-base font-semibold text-[var(--fg)]">
              Yeni Sürüm Yayınla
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
          <div role="alert" className="rounded-xl border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-3 py-2 text-xs text-[var(--danger)]">
            {error}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <div className="space-y-1">
            <label htmlFor="rel-tag" className="block text-xs text-[var(--muted)]">
              Sürüm Etiketi
            </label>
            <input
              id="rel-tag"
              type="text"
              required
              maxLength={32}
              value={tagName}
              onChange={(e) => setTagName(e.target.value)}
              placeholder="v1.0.0"
              className="mono w-full min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--fg)] outline-none focus:border-[var(--accent)]"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="rel-title" className="block text-xs text-[var(--muted)]">
              Başlık
            </label>
            <input
              id="rel-title"
              type="text"
              required
              maxLength={100}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="İlk Kararlı Sürüm"
              className="w-full min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--fg)] outline-none focus:border-[var(--accent)]"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="rel-notes" className="block text-xs text-[var(--muted)]">
            Sürüm Notları (Markdown)
          </label>
          <textarea
            id="rel-notes"
            rows={5}
            maxLength={4000}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="mono w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 text-xs leading-relaxed text-[var(--fg)] outline-none focus:border-[var(--link)]"
          />
        </div>

        <label className="flex items-center gap-2 text-xs text-[var(--muted)] cursor-pointer">
          <input
            type="checkbox"
            checked={prerelease}
            onChange={(e) => setPrerelease(e.target.checked)}
            className="h-4 w-4 accent-[var(--star)]"
          />
          <span>Ön sürüm (beta / pre-release) olarak işaretle</span>
        </label>

        <button
          type="submit"
          disabled={saving}
          className="btn-spring w-full min-h-[46px] rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-fg)] disabled:opacity-60"
        >
          {saving ? 'Yayınlanıyor...' : 'Sürümü Yayınla'}
        </button>
      </form>
    </div>
  );
}
