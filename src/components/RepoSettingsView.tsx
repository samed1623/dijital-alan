import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ExternalLink,
  GitBranch,
  Globe,
  Pin,
  Plus,
  Save,
  Settings,
  Tag,
  Trash2,
  X
} from 'lucide-react';
import { LANGUAGES, type Repo } from '../types';
import { playTap } from '../utils/sound';

interface RepoSettingsViewProps {
  repo: Repo;
  isPinned: boolean;
  htmlFileCount?: number;
  onOpenPages?: () => void;
  onUpdateRepo: (patch: {
    name: string;
    description: string;
    language: string;
    tags: string[];
    defaultBranch: string;
  }) => Promise<void>;
  onTogglePin: () => Promise<void>;
  onDeleteRepo: () => Promise<void>;
}

export function RepoSettingsView({
  repo,
  isPinned,
  htmlFileCount = 0,
  onOpenPages,
  onUpdateRepo,
  onTogglePin,
  onDeleteRepo
}: RepoSettingsViewProps) {
  const [name, setName] = useState(repo.name);
  const [description, setDescription] = useState(repo.description);
  const [language, setLanguage] = useState(repo.language);
  const [defaultBranch, setDefaultBranch] = useState(repo.defaultBranch || 'main');
  const [tags, setTags] = useState<string[]>(repo.tags || []);
  const [tagDraft, setTagDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Authentic GitHub Danger Zone confirmation modal state
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [confirmInput, setConfirmInput] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setName(repo.name);
    setDescription(repo.description);
    setLanguage(repo.language);
    setDefaultBranch(repo.defaultBranch || 'main');
    setTags(repo.tags || []);
  }, [repo]);

  const fullRepoSlug = `${repo.ownerName}/${repo.name}`;

  const handleAddTag = () => {
    const clean = tagDraft
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, '-')
      .slice(0, 32);
    if (!clean) return;
    if (tags.includes(clean) || tags.length >= 6) {
      setTagDraft('');
      return;
    }
    playTap(540);
    setTags((prev) => [...prev, clean]);
    setTagDraft('');
  };

  const handleSaveGeneral = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanName = name.trim();
    const cleanBranch = defaultBranch.trim();

    if (!/^[a-zA-Z0-9._-]+$/.test(cleanName) || cleanName.length > 60) {
      setError('Repo adı sadece harf, rakam, ., _, - içerebilir (en fazla 60 karakter).');
      return;
    }
    if (!/^[a-zA-Z0-9._/-]+$/.test(cleanBranch) || cleanBranch.length > 32) {
      setError('Varsayılan dal adı geçersiz (ör: main, master, dev).');
      return;
    }

    setSaving(true);
    try {
      await onUpdateRepo({
        name: cleanName,
        description: description.trim().slice(0, 240),
        language,
        tags: tags.slice(0, 6),
        defaultBranch: cleanBranch
      });
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (confirmInput.trim() !== fullRepoSlug || deleting) return;
    setDeleting(true);
    try {
      await onDeleteRepo();
    } finally {
      setDeleting(false);
      setShowDeleteConfirm(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      {/* General Settings */}
      <form
        onSubmit={handleSaveGeneral}
        className="rounded-md border border-[var(--border)] bg-[var(--bg)] overflow-hidden"
      >
        <div className="flex items-center gap-2 border-b border-[var(--border)] bg-[var(--surface-2)] px-4 py-2.5 text-sm font-semibold text-[var(--fg)]">
          <Settings className="h-4 w-4 text-[var(--muted)]" />
          <span>General</span>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {error && (
            <div className="rounded-md border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-3 py-2 text-xs text-[var(--danger)]">
              {error}
            </div>
          )}

          {/* Repository name */}
          <div className="space-y-1.5">
            <label
              htmlFor="settings-repo-name"
              className="block text-xs font-semibold text-[var(--fg)]"
            >
              Repository name
            </label>
            <input
              id="settings-repo-name"
              type="text"
              required
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mono h-9 w-full sm:max-w-sm rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--fg)] outline-none focus:border-[var(--link)]"
            />
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <label
              htmlFor="settings-repo-desc"
              className="block text-xs font-semibold text-[var(--fg)]"
            >
              About / Description
            </label>
            <textarea
              id="settings-repo-desc"
              rows={2}
              maxLength={240}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Bu repo ne işe yarıyor?"
              className="w-full rounded-md border border-[var(--border)] bg-[var(--surface)] p-2.5 text-xs text-[var(--fg)] outline-none focus:border-[var(--link)]"
            />
          </div>

          {/* Primary Language + Default Branch */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="settings-repo-lang"
                className="block text-xs font-semibold text-[var(--fg)]"
              >
                Primary language
              </label>
              <select
                id="settings-repo-lang"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--fg)] outline-none focus:border-[var(--link)]"
              >
                {LANGUAGES.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="settings-default-branch"
                className="flex items-center gap-1.5 text-xs font-semibold text-[var(--fg)]"
              >
                <GitBranch className="h-3.5 w-3.5 text-[var(--muted)]" />
                <span>Default branch</span>
              </label>
              <input
                id="settings-default-branch"
                type="text"
                required
                maxLength={32}
                value={defaultBranch}
                onChange={(e) => setDefaultBranch(e.target.value)}
                className="mono h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--fg)] outline-none focus:border-[var(--link)]"
              />
            </div>
          </div>

          {/* Topics (Tags, up to 6) */}
          <div className="space-y-2">
            <label
              htmlFor="settings-topic-input"
              className="flex items-center gap-1.5 text-xs font-semibold text-[var(--fg)]"
            >
              <Tag className="h-3.5 w-3.5 text-[var(--muted)]" />
              <span>Topics (en fazla 6)</span>
            </label>
            <div className="flex flex-wrap gap-1.5">
              {tags.map((t) => (
                <span
                  key={t}
                  className="inline-flex items-center gap-1 rounded-full bg-[var(--link)]/14 px-2.5 py-0.5 text-xs font-medium text-[var(--link)]"
                >
                  <span>{t}</span>
                  <button
                    type="button"
                    onClick={() => {
                      playTap(440);
                      setTags((prev) => prev.filter((item) => item !== t));
                    }}
                    className="hover:text-[var(--fg)]"
                    aria-label={`${t} etiketini kaldır`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
            {tags.length < 6 && (
              <div className="flex items-center gap-2 max-w-sm">
                <input
                  id="settings-topic-input"
                  type="text"
                  maxLength={32}
                  value={tagDraft}
                  onChange={(e) => setTagDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddTag();
                    }
                  }}
                  placeholder="ör: open-source, react, cli, api"
                  className="h-8 flex-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs text-[var(--fg)] outline-none focus:border-[var(--link)]"
                />
                <button
                  type="button"
                  onClick={handleAddTag}
                  className="gh-btn h-8 px-2.5"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Ekle</span>
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-4">
            <button
              type="button"
              onClick={() => {
                playTap(560);
                void onTogglePin();
              }}
              className="gh-btn h-8 px-3"
            >
              <Pin className="h-3.5 w-3.5 text-[var(--muted)]" />
              <span>
                {isPinned ? 'Profilden sabitlemeyi kaldır' : 'Profilde sabitle (Pin)'}
              </span>
            </button>

            <button
              type="submit"
              disabled={saving}
              className="gh-btn-green h-8 px-4 disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? 'Kaydediliyor...' : 'Save changes'}</span>
            </button>
          </div>
        </div>
      </form>

      {/* Authentic GitHub Pages Settings Card */}
      {onOpenPages && (
        <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] overflow-hidden">
          <div className="flex items-center gap-2 border-b border-[var(--border)] bg-[var(--surface-2)] px-4 py-2.5 text-sm font-semibold text-[var(--fg)]">
            <Globe className="h-4 w-4 text-[#3FB950]" />
            <span>SamedHub Pages</span>
          </div>
          <div className="p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1 min-w-0 flex-1">
              <div className="text-xs sm:text-sm font-semibold text-[var(--fg)]">
                Your site is ready to preview
              </div>
              <p className="m-0 text-xs text-[var(--muted)]">
                <span className="mono text-[var(--link)]">
                  https://{repo.ownerName.toLowerCase()}.samedhub.io/{repo.name}/
                </span>{' '}
                ·{' '}
                {htmlFileCount > 0
                  ? `${htmlFileCount} HTML sayfası + CSS/JS/görseller otomatik paketlenir`
                  : 'HTML yok — README.md sayfası önizlenir'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                playTap(600);
                onOpenPages();
              }}
              className="gh-btn-green h-8 px-3.5 shrink-0"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Visit site</span>
            </button>
          </div>
        </div>
      )}

      {/* Authentic GitHub Danger Zone */}
      <div className="rounded-md border border-[#F85149]/60 bg-[var(--bg)] overflow-hidden">
        <div className="flex items-center gap-2 border-b border-[#F85149]/35 bg-[#F85149]/10 px-4 py-2.5 text-sm font-semibold text-[#F85149]">
          <AlertTriangle className="h-4 w-4" />
          <span>Danger Zone</span>
        </div>

        <div className="p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-0.5 min-w-0 flex-1">
            <div className="text-xs sm:text-sm font-semibold text-[var(--fg)]">
              Delete this repository
            </div>
            <p className="m-0 text-xs text-[var(--muted)]">
              Bu repoyu sildiğinde tüm dosyalar ve bağlantılar kalıcı olarak kaldırılır. Bu işlem geri alınamaz.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              playTap(340);
              setConfirmInput('');
              setShowDeleteConfirm(true);
            }}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#F85149]/60 bg-[var(--gh-btn-bg)] px-3 text-xs font-semibold text-[#F85149] hover:bg-[#F85149] hover:text-white transition-colors shrink-0"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete this repository</span>
          </button>
        </div>
      </div>

      {/* Authentic GitHub Typed Confirmation Modal */}
      {showDeleteConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Repo silme onayı"
        >
          <form
            onSubmit={handleConfirmDelete}
            className="w-full max-w-md rounded-md border border-[var(--border-strong)] bg-[var(--surface)] shadow-2xl overflow-hidden animate-spring"
          >
            <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
              <span className="text-sm font-semibold text-[var(--fg)]">
                Delete {fullRepoSlug}
              </span>
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                className="text-[var(--muted)] hover:text-[var(--fg)]"
                aria-label="Kapat"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4 space-y-3 text-xs text-[var(--muted)]">
              <p className="m-0 leading-relaxed">
                Onaylamak için aşağıya{' '}
                <strong className="mono text-[var(--fg)]">{fullRepoSlug}</strong> yaz:
              </p>
              <input
                type="text"
                autoFocus
                value={confirmInput}
                onChange={(e) => setConfirmInput(e.target.value)}
                placeholder={fullRepoSlug}
                className="mono h-9 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 text-xs text-[var(--fg)] outline-none focus:border-[#F85149]"
              />
              <button
                type="submit"
                disabled={confirmInput.trim() !== fullRepoSlug || deleting}
                className="w-full h-9 rounded-md border border-[#F85149]/70 bg-[#DA3633] text-xs font-semibold text-white disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {deleting
                  ? 'Siliniyor...'
                  : 'I understand the consequences, delete this repository'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
