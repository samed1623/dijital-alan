import { useMemo } from 'react';
import {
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
  onOpenRepo: (
    repoId: string,
    tab?: 'code' | 'commits' | 'issues' | 'prs' | 'releases'
  ) => void;
}

interface FeedEvent {
  id: string;
  kind: 'commit' | 'repo' | 'pr' | 'release';
  title: string;
  subtitle: string;
  repoId: string;
  repoName: string;
  ownerName: string;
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
        subtitle: `${c.filePath} (+${c.additions} / -${c.deletions})`,
        repoId: r.id,
        repoName: r.name,
        ownerName: r.ownerName,
        createdAt: c.createdAt
      });
    }

    for (const pr of pullRequests.slice(0, 8)) {
      const r = repoMap.get(pr.repoId);
      if (!r) continue;
      list.push({
        id: `pr-${pr.id}`,
        kind: 'pr',
        title: `Pull Request: ${pr.title}`,
        subtitle: `${pr.sourceBranch} → ${pr.targetBranch} (${pr.status})`,
        repoId: r.id,
        repoName: r.name,
        ownerName: r.ownerName,
        createdAt: pr.mergedAt || pr.createdAt
      });
    }

    for (const rel of releases.slice(0, 6)) {
      const r = repoMap.get(rel.repoId);
      if (!r) continue;
      list.push({
        id: `rel-${rel.id}`,
        kind: 'release',
        title: `Released ${rel.tagName} · ${rel.title}`,
        subtitle: `${rel.authorName} yeni sürüm yayınladı`,
        repoId: r.id,
        repoName: r.name,
        ownerName: r.ownerName,
        createdAt: rel.createdAt
      });
    }

    for (const r of repos.slice(0, 6)) {
      list.push({
        id: `repo-${r.id}`,
        kind: 'repo',
        title: `Created repository`,
        subtitle: r.language,
        repoId: r.id,
        repoName: r.name,
        ownerName: r.ownerName,
        createdAt: r.createdAt
      });
    }

    return list
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 8);
  }, [repos, commits, releases, pullRequests]);

  if (events.length === 0) return null;

  const monthHeading = new Date(events[0].createdAt).toLocaleDateString('tr-TR', {
    month: 'long',
    year: 'numeric'
  });

  return (
    <section aria-label="Contribution activity" className="space-y-3">
      <h2 className="m-0 text-base font-normal text-[var(--fg)]">
        Contribution activity
      </h2>

      <div className="flex items-center gap-3 text-xs font-semibold text-[var(--fg)]">
        <span className="capitalize shrink-0">{monthHeading}</span>
        <div className="h-px flex-1 bg-[var(--border)]" />
      </div>

      <ol className="relative ml-3 border-l-2 border-[var(--border)] space-y-4 pl-6 m-0 list-none">
        {events.map((ev) => {
          const Icon =
            ev.kind === 'commit'
              ? GitCommitHorizontal
              : ev.kind === 'pr'
                ? GitPullRequest
                : ev.kind === 'release'
                  ? Tag
                  : FolderGit2;
          const targetTab =
            ev.kind === 'commit'
              ? 'commits'
              : ev.kind === 'pr'
                ? 'prs'
                : ev.kind === 'release'
                  ? 'releases'
                  : 'code';

          return (
            <li key={ev.id} className="relative">
              <span className="absolute -left-[35px] top-0.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-[var(--bg)] bg-[var(--surface-2)] text-[var(--muted)]">
                <Icon className="h-3.5 w-3.5" />
              </span>

              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm">
                    <span className="font-medium text-[var(--fg)]">
                      {ev.title}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        playTap(540);
                        onOpenRepo(ev.repoId, targetTab);
                      }}
                      className="text-[var(--link)] font-medium hover:underline"
                    >
                      {ev.ownerName}/{ev.repoName}
                    </button>
                  </div>
                  <div className="mono text-[11px] text-[var(--muted)] truncate">
                    {ev.subtitle}
                  </div>
                </div>

                <span className="mono text-[11px] text-[var(--muted)] shrink-0">
                  {formatRelativeTimeTr(ev.createdAt)}
                </span>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
