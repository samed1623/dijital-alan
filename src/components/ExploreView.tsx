import { useMemo, useState } from 'react';
import {
  Code2,
  Compass,
  DownloadCloud,
  Flame,
  FolderGit2,
  Star,
  Tag
} from 'lucide-react';
import {
  LANGUAGE_COLORS,
  type CommitEntry,
  type Repo,
  type Snippet
} from '../types';
import { formatRelativeTimeTr } from '../utils/syntax';
import { playTap } from '../utils/sound';

interface ExploreViewProps {
  repos: Repo[];
  commits: CommitEntry[];
  snippets: Snippet[];
  starCountByRepo: Map<string, number>;
  userStarredRepoIds: Set<string>;
  onOpenRepo: (repoId: string) => void;
  onToggleStar: (repo: Repo, e: React.MouseEvent) => void;
  onOpenGists: () => void;
  onOpenGitHubImport: () => void;
}

export function ExploreView({
  repos,
  commits,
  snippets,
  starCountByRepo,
  userStarredRepoIds,
  onOpenRepo,
  onToggleStar,
  onOpenGists,
  onOpenGitHubImport
}: ExploreViewProps) {
  const [selectedTopic, setSelectedTopic] = useState<string | null>(null);
  const [selectedLang, setSelectedLang] = useState<string>('All');

  const publicRepos = useMemo(() => repos.filter((r) => r.isPublic), [repos]);

  const commitCountByRepo = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of commits) {
      map.set(c.repoId, (map.get(c.repoId) || 0) + 1);
    }
    return map;
  }, [commits]);

  const allTopics = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of publicRepos) {
      for (const t of r.tags || []) {
        counts.set(t, (counts.get(t) || 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 14);
  }, [publicRepos]);

  const languages = useMemo(() => {
    const set = new Set<string>();
    for (const r of publicRepos) set.add(r.language);
    return ['All', ...Array.from(set)];
  }, [publicRepos]);

  const trendingRepos = useMemo(() => {
    return publicRepos
      .filter((r) => {
        if (selectedLang !== 'All' && r.language !== selectedLang) return false;
        if (selectedTopic && !(r.tags || []).includes(selectedTopic)) return false;
        return true;
      })
      .sort((a, b) => {
        const scoreA =
          (starCountByRepo.get(a.id) || 0) * 3 + (commitCountByRepo.get(a.id) || 0);
        const scoreB =
          (starCountByRepo.get(b.id) || 0) * 3 + (commitCountByRepo.get(b.id) || 0);
        if (scoreB !== scoreA) return scoreB - scoreA;
        return a.updatedAt < b.updatedAt ? 1 : -1;
      });
  }, [publicRepos, selectedLang, selectedTopic, starCountByRepo, commitCountByRepo]);

  return (
    <div className="space-y-6">
      {/* Authentic GitHub Explore / Trending Header */}
      <div className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="m-0 flex items-center gap-2 text-lg sm:text-xl font-bold text-[var(--fg)]">
            <Compass className="h-5 w-5 text-[var(--link)]" />
            <span>Explore &amp; Trending</span>
          </h1>
          <p className="m-0 text-xs text-[var(--muted)]">
            En aktif açık kaynak repoları, konulara göre projeleri ve öne çıkan Gist’leri keşfet.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            playTap(580);
            onOpenGitHubImport();
          }}
          className="gh-btn-green h-8 px-3.5"
        >
          <DownloadCloud className="h-3.5 w-3.5" />
          <span>GitHub’dan Repo İçe Aktar</span>
        </button>
      </div>

      {/* Topic Pills Explorer */}
      {allTopics.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--muted)] mr-1">
            <Tag className="h-3.5 w-3.5" />
            <span>Topics:</span>
          </span>
          <button
            type="button"
            onClick={() => setSelectedTopic(null)}
            className="rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors"
            style={{
              borderColor: !selectedTopic ? 'var(--link)' : 'var(--border)',
              backgroundColor: !selectedTopic
                ? 'rgba(56,139,253,0.16)'
                : 'var(--surface)',
              color: !selectedTopic ? 'var(--link)' : 'var(--muted)'
            }}
          >
            Tümü
          </button>
          {allTopics.map(([topic, cnt]) => {
            const active = selectedTopic === topic;
            return (
              <button
                key={topic}
                type="button"
                onClick={() => {
                  playTap(500);
                  setSelectedTopic(active ? null : topic);
                }}
                className="rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors"
                style={{
                  borderColor: active ? 'var(--link)' : 'var(--border)',
                  backgroundColor: active
                    ? 'rgba(56,139,253,0.16)'
                    : 'var(--surface)',
                  color: active ? 'var(--link)' : 'var(--muted)'
                }}
              >
                #{topic} <span className="opacity-70">({cnt})</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] gap-6 items-start">
        {/* Trending Repositories Card */}
        <section className="rounded-md border border-[var(--border)] bg-[var(--bg)] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)] px-4 py-2.5">
            <h2 className="m-0 flex items-center gap-1.5 text-sm font-semibold text-[var(--fg)]">
              <Flame className="h-4 w-4 text-[#f78166]" />
              <span>Trending repositories</span>
            </h2>
            <select
              value={selectedLang}
              onChange={(e) => setSelectedLang(e.target.value)}
              aria-label="Dil filtresi"
              className="h-7 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 text-xs text-[var(--fg)] outline-none"
            >
              {languages.map((l) => (
                <option key={l} value={l}>
                  Language: {l}
                </option>
              ))}
            </select>
          </div>

          {trendingRepos.length === 0 ? (
            <div className="p-8 text-center text-xs text-[var(--muted)]">
              <FolderGit2 className="mx-auto h-8 w-8 mb-2 opacity-60" />
              Eşleşen herkese açık repository yok.
            </div>
          ) : (
            <div className="divide-y divide-[var(--border)]">
              {trendingRepos.map((repo) => {
                const stars = starCountByRepo.get(repo.id) || 0;
                const starred = userStarredRepoIds.has(repo.id);
                const repoCommits = commitCountByRepo.get(repo.id) || 0;
                return (
                  <div
                    key={repo.id}
                    className="p-4 flex items-start justify-between gap-4 hover:bg-[var(--surface)]/50 transition-colors"
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          playTap(520);
                          onOpenRepo(repo.id);
                        }}
                        className="text-left text-base font-semibold text-[var(--link)] hover:underline truncate block max-w-full"
                      >
                        <span className="font-normal">{repo.ownerName} / </span>
                        {repo.name}
                      </button>
                      {repo.description && (
                        <p className="m-0 text-xs text-[var(--muted)] leading-relaxed">
                          {repo.description}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--muted)] pt-0.5">
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{
                              backgroundColor:
                                LANGUAGE_COLORS[repo.language] || 'var(--link)'
                            }}
                          />
                          <span>{repo.language}</span>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Star className="h-3.5 w-3.5" />
                          <span>{stars}</span>
                        </span>
                        <span>{repoCommits} commits</span>
                        <span>Updated {formatRelativeTimeTr(repo.updatedAt)}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => onToggleStar(repo, e)}
                      className="gh-btn h-7 px-3 shrink-0"
                      style={{ color: starred ? 'var(--star)' : 'var(--fg)' }}
                    >
                      <Star
                        className="h-3.5 w-3.5"
                        fill={starred ? 'currentColor' : 'none'}
                      />
                      <span>{starred ? 'Starred' : 'Star'}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right Column: Featured Gists */}
        <aside className="rounded-md border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
          <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-2.5 text-xs font-semibold text-[var(--fg)]">
            <span className="flex items-center gap-1.5">
              <Code2 className="h-3.5 w-3.5 text-[var(--muted)]" />
              <span>Öne Çıkan Gist’ler</span>
            </span>
            <button
              type="button"
              onClick={onOpenGists}
              className="text-[11px] font-medium text-[var(--link)] hover:underline"
            >
              Tümü
            </button>
          </div>
          <div className="divide-y divide-[var(--border)]">
            {snippets.slice(0, 6).length === 0 ? (
              <div className="p-5 text-center text-xs text-[var(--muted)]">
                Henüz Gist yok.
              </div>
            ) : (
              snippets.slice(0, 6).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={onOpenGists}
                  className="w-full block p-3 text-left hover:bg-[var(--surface-2)]/60 space-y-1"
                >
                  <div className="text-xs font-semibold text-[var(--link)] truncate">
                    {s.title}
                  </div>
                  <div className="text-[11px] text-[var(--muted)] line-clamp-2">
                    {s.description}
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-[var(--muted)]">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{
                        backgroundColor:
                          LANGUAGE_COLORS[s.language] || 'var(--link)'
                      }}
                    />
                    <span>{s.language}</span>
                    <span>· {s.authorName}</span>
                  </div>
                </button>
              ))
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
