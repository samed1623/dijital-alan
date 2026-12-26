import { useState } from 'react';
import {
  Building2,
  Check,
  Copy,
  FolderGit2,
  Plus,
  Quote,
  Star,
  UserCheck,
  UserPlus,
  X
} from 'lucide-react';
import { LANGUAGE_COLORS, type Repo } from '../types';
import { playTap } from '../utils/sound';

/* ---------------- 1. Authentic GitHub Organizations Sidebar ---------------- */

interface OrgItem {
  id: string;
  name: string;
  color: string;
}

const ORG_COLORS = ['#1F6FEB', '#238636', '#8957E5', '#DB6D28', '#BF3989'];

export function OrganizationsSection({
  onNotify
}: {
  onNotify: (msg: string) => void;
}) {
  const [orgs, setOrgs] = useState<OrgItem[]>(() => {
    try {
      const raw = localStorage.getItem('samedhub-orgs');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [
      { id: 'org-oss', name: 'OpenDev-Community', color: '#1F6FEB' },
      { id: 'org-tools', name: 'DevTools-TR', color: '#238636' }
    ];
  });
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = name.trim().replace(/\s+/g, '-').slice(0, 32);
    if (!clean) return;
    playTap(580);
    const next: OrgItem[] = [
      ...orgs,
      {
        id: `org-${Date.now()}`,
        name: clean,
        color: ORG_COLORS[orgs.length % ORG_COLORS.length]
      }
    ];
    setOrgs(next);
    try {
      localStorage.setItem('samedhub-orgs', JSON.stringify(next));
    } catch {
      // ignore
    }
    setName('');
    setAdding(false);
    onNotify(`${clean} organizasyonu eklendi`);
  };

  return (
    <div className="border-t border-[var(--border)] pt-3 space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="m-0 flex items-center gap-1.5 text-xs font-semibold text-[var(--fg)]">
          <Building2 className="h-3.5 w-3.5 text-[var(--muted)]" />
          <span>Organizations</span>
        </h3>
        <button
          type="button"
          onClick={() => {
            playTap(500);
            setAdding((p) => !p);
          }}
          className="inline-flex h-5 w-5 items-center justify-center rounded border border-[var(--border)] text-[var(--muted)] hover:text-[var(--fg)]"
          title="Yeni organizasyon ekle"
          aria-label="Yeni organizasyon ekle"
        >
          <Plus className="h-3 w-3" />
        </button>
      </div>

      {adding && (
        <form onSubmit={handleAdd} className="flex items-center gap-1.5">
          <input
            type="text"
            autoFocus
            maxLength={32}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Org adı..."
            className="h-7 flex-1 min-w-0 rounded border border-[var(--border)] bg-[var(--bg)] px-2 text-xs text-[var(--fg)] outline-none focus:border-[var(--link)]"
          />
          <button type="submit" className="gh-btn-green h-7 px-2 text-[11px]">
            Ekle
          </button>
        </form>
      )}

      <div className="flex flex-wrap gap-1.5">
        {orgs.map((org) => (
          <button
            key={org.id}
            type="button"
            onClick={() => {
              playTap(520);
              onNotify(`Organizasyon: ${org.name}`);
            }}
            title={org.name}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border)] text-xs font-bold text-white shadow-sm hover:scale-105 transition-transform"
            style={{ backgroundColor: org.color }}
          >
            {org.name.charAt(0).toUpperCase()}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------------- 2. Cite This Repository + README Badges Modal ---------------- */

export function CiteAndBadgesModal({
  open,
  repo,
  starCount,
  commitCount,
  onClose,
  onNotify
}: {
  open: boolean;
  repo: Repo;
  starCount: number;
  commitCount: number;
  onClose: () => void;
  onNotify: (msg: string) => void;
}) {
  const [tab, setTab] = useState<'cite' | 'badges'>('cite');
  const [citeFormat, setCiteFormat] = useState<'apa' | 'bibtex'>('apa');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  if (!open) return null;

  const year = new Date(repo.createdAt || Date.now()).getFullYear();
  const repoUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?repo=${encodeURIComponent(repo.id)}`
      : `https://samedbinay.cloud.run/?repo=${encodeURIComponent(repo.id)}`;

  const apaText = `${repo.ownerName}. (${year}). ${repo.name} [Computer software]. SamedHub. ${repoUrl}`;
  const bibtexText = `@software{${repo.ownerName.replace(/[^a-zA-Z0-9]/g, '')}_${repo.name.replace(/[^a-zA-Z0-9]/g, '')}_${year},\n  author = {${repo.ownerName}},\n  title = {${repo.name}},\n  year = {${year}},\n  url = {${repoUrl}}\n}`;

  const badges = [
    {
      label: 'Language',
      value: repo.language,
      color: LANGUAGE_COLORS[repo.language] || '#1F6FEB',
      md: `![Language](https://img.shields.io/badge/language-${encodeURIComponent(repo.language)}-blue)`
    },
    {
      label: 'Stars',
      value: String(starCount),
      color: '#E3B341',
      md: `![Stars](https://img.shields.io/badge/stars-${starCount}-yellow)`
    },
    {
      label: 'Commits',
      value: String(commitCount),
      color: '#238636',
      md: `![Commits](https://img.shields.io/badge/commits-${commitCount}-brightgreen)`
    },
    {
      label: 'License',
      value: 'MIT',
      color: '#8957E5',
      md: `![License](https://img.shields.io/badge/license-MIT-purple)`
    }
  ];

  const copyText = async (key: string, text: string, msg: string) => {
    playTap(580);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onNotify(msg);
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      onNotify('Kopyalanamadı');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Alıntıla ve README Rozetleri"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-md border border-[var(--border-strong)] bg-[var(--surface)] shadow-2xl overflow-hidden animate-spring">
        <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface-2)] px-4 py-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--fg)]">
            <Quote className="h-4 w-4 text-[var(--muted)]" />
            <span>Cite &amp; README Badges</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[var(--muted)] hover:text-[var(--fg)]"
            aria-label="Kapat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex border-b border-[var(--border)] bg-[var(--surface-2)]/60 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setTab('cite')}
            className="flex-1 py-2 border-b-2"
            style={{
              borderColor: tab === 'cite' ? 'var(--gh-underline)' : 'transparent',
              color: tab === 'cite' ? 'var(--fg)' : 'var(--muted)'
            }}
          >
            Cite this repository
          </button>
          <button
            type="button"
            onClick={() => setTab('badges')}
            className="flex-1 py-2 border-b-2"
            style={{
              borderColor:
                tab === 'badges' ? 'var(--gh-underline)' : 'transparent',
              color: tab === 'badges' ? 'var(--fg)' : 'var(--muted)'
            }}
          >
            Markdown Badges
          </button>
        </div>

        <div className="p-4 space-y-3">
          {tab === 'cite' ? (
            <>
              <div className="inline-flex rounded-md border border-[var(--border)] bg-[var(--bg)] p-0.5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setCiteFormat('apa')}
                  className="rounded px-2.5 py-1"
                  style={{
                    backgroundColor:
                      citeFormat === 'apa' ? 'var(--surface-2)' : 'transparent',
                    color: citeFormat === 'apa' ? 'var(--fg)' : 'var(--muted)'
                  }}
                >
                  APA
                </button>
                <button
                  type="button"
                  onClick={() => setCiteFormat('bibtex')}
                  className="rounded px-2.5 py-1"
                  style={{
                    backgroundColor:
                      citeFormat === 'bibtex' ? 'var(--surface-2)' : 'transparent',
                    color: citeFormat === 'bibtex' ? 'var(--fg)' : 'var(--muted)'
                  }}
                >
                  BibTeX
                </button>
              </div>

              <pre className="m-0 whitespace-pre-wrap rounded-md border border-[var(--border)] bg-[var(--bg)] p-3 mono text-[11px] leading-relaxed text-[var(--fg)]">
                {citeFormat === 'apa' ? apaText : bibtexText}
              </pre>

              <button
                type="button"
                onClick={() =>
                  copyText(
                    'cite',
                    citeFormat === 'apa' ? apaText : bibtexText,
                    `${citeFormat.toUpperCase()} alıntısı kopyalandı`
                  )
                }
                className="gh-btn-green h-8 px-3.5"
              >
                {copiedKey === 'cite' ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>Kopyala</span>
              </button>
            </>
          ) : (
            <div className="space-y-2.5">
              <p className="m-0 text-xs text-[var(--muted)]">
                README.md dosyana yapıştırabileceğin canlı proje durum rozetleri:
              </p>
              {badges.map((b) => (
                <div
                  key={b.label}
                  className="flex items-center justify-between gap-2 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2"
                >
                  <span className="inline-flex overflow-hidden rounded text-[11px] font-semibold">
                    <span className="bg-[#30363d] px-2 py-0.5 text-[#e6edf3]">
                      {b.label}
                    </span>
                    <span
                      className="px-2 py-0.5 text-white"
                      style={{ backgroundColor: b.color }}
                    >
                      {b.value}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      copyText(b.label, b.md, `${b.label} Markdown rozeti kopyalandı`)
                    }
                    className="gh-btn h-7 px-2.5 text-[11px]"
                  >
                    {copiedKey === b.label ? (
                      <Check className="h-3 w-3 text-[#3FB950]" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    <span>Markdown</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------------- 3. Public Developer Profile & Follow Modal ---------------- */

export function DeveloperCardModal({
  handle,
  repos,
  starCountByRepo,
  isFollowing,
  onToggleFollow,
  onOpenRepo,
  onClose
}: {
  handle: string | null;
  repos: Repo[];
  starCountByRepo: Map<string, number>;
  isFollowing: boolean;
  onToggleFollow: (handle: string) => void;
  onOpenRepo: (repoId: string) => void;
  onClose: () => void;
}) {
  if (!handle) return null;

  const ownerRepos = repos.filter(
    (r) => r.ownerName.toLowerCase() === handle.toLowerCase()
  );
  const totalStars = ownerRepos.reduce(
    (sum, r) => sum + (starCountByRepo.get(r.id) || 0),
    0
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={`${handle} geliştirici profili`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-md border border-[var(--border-strong)] bg-[var(--surface)] shadow-2xl overflow-hidden animate-spring">
        <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface-2)] px-4 py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg)] text-sm font-bold text-[var(--fg)]">
              {handle.charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <div className="text-sm font-bold text-[var(--fg)] truncate">
                {handle}
              </div>
              <div className="text-[11px] text-[var(--muted)]">
                {ownerRepos.length} repo · {totalStars} star
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                playTap(580);
                onToggleFollow(handle);
              }}
              className={isFollowing ? 'gh-btn h-7 px-2.5' : 'gh-btn-green h-7 px-2.5'}
            >
              {isFollowing ? (
                <>
                  <UserCheck className="h-3.5 w-3.5 text-[#3FB950]" />
                  <span>Following</span>
                </>
              ) : (
                <>
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>Follow</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="text-[var(--muted)] hover:text-[var(--fg)] p-1"
              aria-label="Kapat"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="p-3 max-h-72 overflow-y-auto divide-y divide-[var(--border)]">
          {ownerRepos.length === 0 ? (
            <div className="p-5 text-center text-xs text-[var(--muted)]">
              Herkese açık repo bulunamadı.
            </div>
          ) : (
            ownerRepos.slice(0, 8).map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  playTap(520);
                  onOpenRepo(r.id);
                  onClose();
                }}
                className="w-full flex items-center justify-between gap-2 py-2.5 px-2 text-left hover:bg-[var(--surface-2)] rounded"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--link)] truncate">
                    <FolderGit2 className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" />
                    <span className="truncate">{r.name}</span>
                  </div>
                  {r.description && (
                    <div className="text-[11px] text-[var(--muted)] truncate">
                      {r.description}
                    </div>
                  )}
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] text-[var(--muted)] shrink-0">
                  <Star className="h-3 w-3" />
                  <span>{starCountByRepo.get(r.id) || 0}</span>
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
