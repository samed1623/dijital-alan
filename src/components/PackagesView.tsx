import { useMemo, useState } from 'react';
import {
  Box,
  Check,
  Copy,
  ExternalLink,
  Package,
  Search,
  Tag
} from 'lucide-react';
import { LANGUAGE_COLORS, type Repo } from '../types';
import { formatRelativeTimeTr } from '../utils/syntax';
import { playTap } from '../utils/sound';

interface PackagesViewProps {
  repos: Repo[];
  starCountByRepo: Map<string, number>;
  onOpenRepo: (repoId: string, tab?: 'code' | 'releases') => void;
  onNotify: (msg: string) => void;
}

type Ecosystem = 'all' | 'npm' | 'pypi' | 'docker' | 'archive';

interface DerivedPackage {
  repo: Repo;
  ecosystem: Exclude<Ecosystem, 'all'>;
  ecosystemLabel: string;
  pkgName: string;
  installCmd: string;
  stars: number;
}

function deriveEcosystem(lang: string): {
  ecosystem: Exclude<Ecosystem, 'all'>;
  label: string;
  cmd: (owner: string, name: string) => string;
} {
  const l = lang.toLowerCase();
  if (l.includes('typescript') || l.includes('javascript')) {
    return {
      ecosystem: 'npm',
      label: 'npm',
      cmd: (owner, name) => `npm install @${owner.toLowerCase()}/${name.toLowerCase()}`
    };
  }
  if (l.includes('python')) {
    return {
      ecosystem: 'pypi',
      label: 'PyPI',
      cmd: (_owner, name) => `pip install ${name.toLowerCase()}`
    };
  }
  if (l.includes('go') || l.includes('rust')) {
    return {
      ecosystem: 'docker',
      label: 'Container',
      cmd: (owner, name) =>
        `docker pull ghcr.io/${owner.toLowerCase()}/${name.toLowerCase()}:latest`
    };
  }
  return {
    ecosystem: 'archive',
    label: 'Archive',
    cmd: (owner, name) =>
      `curl -sLO https://samedbinay.cloud.run/?repo=${encodeURIComponent(name)} # ${owner}/${name}`
  };
}

export function PackagesView({
  repos,
  starCountByRepo,
  onOpenRepo,
  onNotify
}: PackagesViewProps) {
  const [ecoFilter, setEcoFilter] = useState<Ecosystem>('all');
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const packages = useMemo<DerivedPackage[]>(() => {
    const q = search.trim().toLowerCase();
    return repos
      .map((repo) => {
        const meta = deriveEcosystem(repo.language);
        return {
          repo,
          ecosystem: meta.ecosystem,
          ecosystemLabel: meta.label,
          pkgName: `@${repo.ownerName.toLowerCase()}/${repo.name.toLowerCase()}`,
          installCmd: meta.cmd(repo.ownerName, repo.name),
          stars: starCountByRepo.get(repo.id) || 0
        };
      })
      .filter((p) => {
        if (ecoFilter !== 'all' && p.ecosystem !== ecoFilter) return false;
        if (!q) return true;
        return (
          p.pkgName.includes(q) ||
          p.repo.name.toLowerCase().includes(q) ||
          p.repo.description.toLowerCase().includes(q) ||
          p.ecosystemLabel.toLowerCase().includes(q)
        );
      });
  }, [repos, ecoFilter, search, starCountByRepo]);

  const handleCopyCmd = async (id: string, cmd: string) => {
    playTap(580);
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedId(id);
      onNotify('Kurulum komutu kopyalandı');
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1600);
    } catch {
      onNotify('Kopyalanamadı');
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="m-0 flex items-center gap-2 text-lg sm:text-xl font-bold text-[var(--fg)]">
            <Package className="h-5 w-5 text-[var(--link)]" />
            <span>Packages Registry</span>
          </h1>
          <p className="m-0 text-xs text-[var(--muted)]">
            Repolardan türetilen kurulabilir paketler, konteyner imajları ve kaynak arşivleri.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted)]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Paket ara..."
              className="h-8 w-44 sm:w-56 rounded-md border border-[var(--border)] bg-[var(--bg)] pl-8 pr-2.5 text-xs text-[var(--fg)] outline-none focus:border-[var(--link)]"
            />
          </div>

          <div className="inline-flex rounded-md border border-[var(--border)] bg-[var(--bg)] p-0.5 text-[11px] font-semibold">
            {(
              [
                ['all', 'All'],
                ['npm', 'npm'],
                ['pypi', 'PyPI'],
                ['docker', 'Container'],
                ['archive', 'Archive']
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  playTap(500);
                  setEcoFilter(id);
                }}
                className="rounded px-2 py-1"
                style={{
                  backgroundColor:
                    ecoFilter === id ? 'var(--surface-2)' : 'transparent',
                  color: ecoFilter === id ? 'var(--fg)' : 'var(--muted)'
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {packages.length === 0 ? (
        <div className="rounded-md border border-dashed border-[var(--border)] bg-[var(--surface)] p-10 text-center space-y-2">
          <Box className="mx-auto h-8 w-8 text-[var(--muted)] opacity-70" />
          <p className="m-0 text-sm font-semibold text-[var(--fg)]">
            Eşleşen paket bulunamadı
          </p>
          <p className="m-0 text-xs text-[var(--muted)]">
            Yeni bir repository oluşturduğunda paket kayıt defterinde otomatik olarak listelenir.
          </p>
        </div>
      ) : (
        <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] divide-y divide-[var(--border)] overflow-hidden">
          {packages.map((p) => (
            <div
              key={p.repo.id}
              className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[var(--surface)]/50 transition-colors"
            >
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Package className="h-4 w-4 text-[var(--link)] shrink-0" />
                  <button
                    type="button"
                    onClick={() => {
                      playTap(520);
                      onOpenRepo(p.repo.id, 'releases');
                    }}
                    className="mono text-sm font-semibold text-[var(--link)] hover:underline truncate"
                  >
                    {p.pkgName}
                  </button>
                  <span className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-[10px] font-semibold text-[var(--fg)]">
                    {p.ecosystemLabel}
                  </span>
                  <span className="rounded-full border border-[var(--border)] px-2 py-0.5 text-[10px] text-[var(--muted)]">
                    {p.repo.isPublic ? 'Public' : 'Private'}
                  </span>
                </div>

                {p.repo.description && (
                  <p className="m-0 text-xs text-[var(--muted)]">
                    {p.repo.description}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{
                        backgroundColor:
                          LANGUAGE_COLORS[p.repo.language] || 'var(--link)'
                      }}
                    />
                    <span>{p.repo.language}</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Tag className="h-3 w-3" />
                    <span>{p.repo.defaultBranch || 'main'}</span>
                  </span>
                  <span>Updated {formatRelativeTimeTr(p.repo.updatedAt)}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <div className="flex items-center rounded-md border border-[var(--border)] bg-[var(--surface)] overflow-hidden max-w-full">
                  <code className="mono px-2.5 py-1.5 text-[11px] text-[var(--fg)] truncate max-w-[230px] sm:max-w-[300px]">
                    {p.installCmd}
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopyCmd(p.repo.id, p.installCmd)}
                    className="inline-flex h-8 w-8 items-center justify-center border-l border-[var(--border)] text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--fg)] shrink-0"
                    title="Kurulum komutunu kopyala"
                    aria-label="Kurulum komutunu kopyala"
                  >
                    {copiedId === p.repo.id ? (
                      <Check className="h-3.5 w-3.5 text-[#3FB950]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenRepo(p.repo.id, 'code')}
                  className="gh-btn h-8 px-2.5"
                  title="Kaynak repoya git"
                >
                  <ExternalLink className="h-3.5 w-3.5 text-[var(--muted)]" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
