import { useEffect, useState } from 'react';
import { Pin, UserRound, X } from 'lucide-react';
import type { DeveloperProfile, Repo } from '../types';
import { playTap } from '../utils/sound';

interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
  initial: DeveloperProfile | null;
  defaultName: string;
  ownedRepos: Repo[];
  onSave: (data: Omit<DeveloperProfile, 'uid' | 'isPublic' | 'updatedAt'>) => Promise<void>;
}

export function ProfileModal({
  open,
  onClose,
  initial,
  defaultName,
  ownedRepos,
  onSave
}: ProfileModalProps) {
  const [displayName, setDisplayName] = useState('');
  const [handle, setHandle] = useState('');
  const [bio, setBio] = useState('');
  const [location, setLocation] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [githubHandle, setGithubHandle] = useState('');
  const [pinnedRepoIds, setPinnedRepoIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setDisplayName(initial?.displayName || defaultName);
    setHandle(
      initial?.handle ||
        defaultName
          .toLowerCase()
          .replace(/[^a-z0-9._-]/g, '')
          .slice(0, 32) ||
        'gelistirici'
    );
    setBio(initial?.bio || 'Mobilden kod yazan, açık kaynak ve web teknolojileriyle uğraşan geliştirici.');
    setLocation(initial?.location || 'Türkiye');
    setWebsiteUrl(initial?.websiteUrl || 'https://samedbinay.cloud.run');
    setGithubHandle(initial?.githubHandle || 'samed1623');
    setPinnedRepoIds(initial?.pinnedRepoIds || []);
    setError(null);
  }, [open, initial, defaultName]);

  if (!open) return null;

  const togglePin = (repoId: string) => {
    playTap(560);
    setPinnedRepoIds((prev) => {
      if (prev.includes(repoId)) return prev.filter((id) => id !== repoId);
      if (prev.length >= 4) return prev;
      return [...prev, repoId];
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanHandle = handle.trim().replace(/^@/, '');
    if (!/^[a-zA-Z0-9._-]+$/.test(cleanHandle)) {
      setError('Kullanıcı adı sadece harf, rakam, nokta, tire veya alt çizgi içerebilir.');
      return;
    }
    const cleanUrl = websiteUrl.trim();
    if (cleanUrl && !/^https?:\/\/.+/.test(cleanUrl)) {
      setError('Web sitesi adresi https:// veya http:// ile başlamalı.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onSave({
        displayName: displayName.trim() || defaultName,
        handle: cleanHandle,
        bio: bio.trim(),
        location: location.trim(),
        websiteUrl: cleanUrl,
        githubHandle: githubHandle.trim().replace(/^@/, '').replace(/[^a-zA-Z0-9-]/g, '').slice(0, 40),
        pinnedRepoIds: Array.from(new Set(pinnedRepoIds)).slice(0, 4)
      });
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Profil kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="modal-backdrop fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 p-0 sm:p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="modal-panel w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 space-y-3.5 max-h-[92vh] overflow-y-auto"
      >
        <div className="mx-auto h-1 w-10 rounded-full bg-[var(--border-strong)] sm:hidden" />
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <UserRound className="h-5 w-5 text-[var(--accent)]" />
            <h2 id="profile-modal-title" className="text-base font-semibold text-[var(--fg)]">
              Geliştirici Profilini Düzenle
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
            <label htmlFor="prof-name" className="block text-xs text-[var(--muted)]">
              Görünen Ad
            </label>
            <input
              id="prof-name"
              type="text"
              required
              maxLength={60}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full min-h-[40px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--fg)] outline-none focus:border-[var(--accent)]"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="prof-handle" className="block text-xs text-[var(--muted)]">
              Kullanıcı Adı
            </label>
            <input
              id="prof-handle"
              type="text"
              required
              maxLength={40}
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              className="mono w-full min-h-[40px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--fg)] outline-none focus:border-[var(--accent)]"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="prof-bio" className="block text-xs text-[var(--muted)]">
            Biyografi
          </label>
          <textarea
            id="prof-bio"
            rows={2}
            maxLength={240}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 text-xs text-[var(--fg)] outline-none focus:border-[var(--accent)]"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="space-y-1">
            <label htmlFor="prof-loc" className="block text-xs text-[var(--muted)]">
              Konum
            </label>
            <input
              id="prof-loc"
              type="text"
              maxLength={60}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full min-h-[40px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--fg)] outline-none"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="prof-gh" className="block text-xs text-[var(--muted)]">
              GitHub Kullanıcı Adı
            </label>
            <input
              id="prof-gh"
              type="text"
              maxLength={40}
              value={githubHandle}
              onChange={(e) => setGithubHandle(e.target.value)}
              className="mono w-full min-h-[40px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--fg)] outline-none"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="prof-web" className="block text-xs text-[var(--muted)]">
            Web Sitesi
          </label>
          <input
            id="prof-web"
            type="url"
            maxLength={240}
            value={websiteUrl}
            onChange={(e) => setWebsiteUrl(e.target.value)}
            placeholder="https://samedbinay.cloud.run"
            className="mono w-full min-h-[40px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--fg)] outline-none"
          />
        </div>

        {ownedRepos.length > 0 && (
          <div className="space-y-1.5 pt-1">
            <span className="flex items-center gap-1.5 text-xs font-medium text-[var(--muted)]">
              <Pin className="h-3.5 w-3.5 text-[var(--star)]" />
              <span>Sabitlenmiş Repolar ({pinnedRepoIds.length}/4)</span>
            </span>
            <div className="flex flex-wrap gap-1.5">
              {ownedRepos.map((repo) => {
                const active = pinnedRepoIds.includes(repo.id);
                return (
                  <button
                    key={repo.id}
                    type="button"
                    onClick={() => togglePin(repo.id)}
                    className="btn-spring mono rounded-lg border px-2.5 py-1 text-xs"
                    style={{
                      borderColor: active ? 'var(--star)' : 'var(--border)',
                      backgroundColor: active
                        ? 'rgba(227,179,65,0.16)'
                        : 'var(--bg)',
                      color: active ? 'var(--star)' : 'var(--muted)'
                    }}
                  >
                    {active ? '★ ' : '+ '}
                    {repo.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="btn-spring w-full min-h-[46px] rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-fg)] disabled:opacity-60"
        >
          {saving ? 'Kaydediliyor...' : 'Profili Kaydet'}
        </button>
      </form>
    </div>
  );
}
