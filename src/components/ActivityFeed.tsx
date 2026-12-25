import { useMemo } from 'react';
import {
  Activity,
  FolderGit2,
  GitCommitHorizontal,
  GitPullRequest,
  Tag
} from 'lucide-react';
import type { CommitEntry, PullRequestItem, ReleaseItem, Repo } from '../types';
import { formatRelativeTimeTr } from '../utils/syntax';
import { playTap } from '../utils/sound';

interface ActivityFeedProps {
  repos: Repo[];
  commits: CommitEntry[];
  releases?: ReleaseItem[];
  pullRequests?: PullRequestItem[];
  onOpenRepo: (repoId: string, tab?: 'code' | 'commits' | 'issues' | 'prs' | 'releases') => void;
}

interface FeedEvent {
  id: string;
  kind: 'commit' | 'repo' | 'pr' | 'release';
  title: string;
  subtitle: string;
  repoId: string;
  repoName: string;
  createdAt: string;
}

export function ActivityFeed({
  repos,
  commits,
  releases = [],
  pullRequests = [],
  onOpenRepo
}: ActivityFeedProps) {
  const events = useMemo<FeedEvent[]>(() => {
    const repoMap = new Map(repos.map((r) => [r.id, r]));
    const list: FeedEvent[] = [];

    for (const c of commits.slice(0, 14)) {
      const r = repoMap.get(c.repoId);
      if (!r) continue;
      list.push({
        id: `c-${c.id}`,
        kind: 'commit',
        title: c.message,
        subtitle: `${c.authorName} · ${c.filePath} (+${c.additions}/-${c.deletions})`,
        repoId: r.id,
        repoName: r.name,
        createdAt: c.createdAt
      });
    }

    for (const pr of pullRequests.slice(0, 8)) {
      const r = repoMap.get(pr.repoId);
      if (!r) continue;
      list.push({
        id: `pr-${pr.id}`,
        kind: 'pr',
        title: `PR: ${pr.title}`,
        subtitle: `${pr.authorName} · ${pr.sourceBranch} → ${pr.targetBranch} (${pr.status === 'merged' ? 'Birleştirildi' : pr.status === 'closed' ? 'Kapalı' : 'Açık'})`,
        repoId: r.id,
        repoName: r.name,
        createdAt: pr.mergedAt || pr.createdAt
      });
    }

    for (const rel of releases.slice(0, 6)) {
      const r = repoMap.get(rel.repoId);
      if (!r) continue;
      list.push({
        id: `rel-${rel.id}`,
        kind: 'release',
        title: `${rel.tagName} · ${rel.title}`,
        subtitle: `${rel.authorName} yeni sürüm yayınladı`,
        repoId: r.id,
        repoName: r.name,
        createdAt: rel.createdAt
      });
    }

    for (const r of repos.slice(0, 6)) {
      list.push({
        id: `repo-${r.id}`,
        kind: 'repo',
        title: `${r.name} oluşturuldu`,
        subtitle: `${r.ownerName} · ${r.language}`,
        repoId: r.id,
        repoName: r.name,
        createdAt: r.createdAt
      });
    }

    return list
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 7);
  }, [repos, commits, releases, pullRequests]);

  if (events.length === 0) return null;

  return (
    <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 space-y-3 animate-spring">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-[var(--accent)]" />
          <h2 className="text-sm font-semibold text-[var(--fg)]">
            Canlı Aktivite Akışı
          </h2>
        </div>
        <span className="mono text-[11px] text-[var(--muted)]">
          Son {events.length} hareket
        </span>
      </div>

      <div className="space-y-1.5">
        {events.map((ev, idx) => {
          const Icon =
            ev.kind === 'commit'
              ? GitCommitHorizontal
              : ev.kind === 'pr'
                ? GitPullRequest
                : ev.kind === 'release'
                  ? Tag
                  : FolderGit2;
          const color =
            ev.kind === 'commit'
              ? 'var(--accent)'
              : ev.kind === 'pr'
                ? 'var(--link)'
                : ev.kind === 'release'
                  ? 'var(--star)'
                  : 'var(--muted)';
          const targetTab =
            ev.kind === 'commit'
              ? 'commits'
              : ev.kind === 'pr'
                ? 'prs'
                : ev.kind === 'release'
                  ? 'releases'
                  : 'code';

          return (
            <button
              key={ev.id}
              type="button"
              onClick={() => {
                playTap(540);
                onOpenRepo(ev.repoId, targetTab);
              }}
              className="btn-spring w-full flex items-start gap-2.5 rounded-2xl border border-transparent hover:border-[var(--border)] bg-[var(--bg)]/60 hover:bg-[var(--bg)] px-3 py-2 text-left animate-spring"
              style={{ animationDelay: `${idx * 35}ms` }}
            >
              <span
                className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)]"
                style={{ color }}
              >
                <Icon className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--fg)] truncate">
                    {ev.title}
                  </span>
                  <span className="mono text-[10px] text-[var(--muted)] shrink-0">
                    {formatRelativeTimeTr(ev.createdAt)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-[var(--muted)] truncate">
                  <span className="mono text-[var(--link)] shrink-0">
                    {ev.repoName}
                  </span>
                  <span>·</span>
                  <span className="truncate">{ev.subtitle}</span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
