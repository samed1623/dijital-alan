import { useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  CircleCheck,
  CircleDot,
  FileCode2,
  GitCommitHorizontal,
  GitMerge,
  GitPullRequest,
  Tag,
  Users
} from 'lucide-react';
import {
  LANGUAGE_COLORS,
  type CommitEntry,
  type IssueItem,
  type PullRequestItem,
  type ReleaseItem,
  type Repo,
  type RepoFile
} from '../types';
import { LanguageBar } from './LanguageBar';
import { playTap } from '../utils/sound';

interface RepoInsightsViewProps {
  repo: Repo;
  files: RepoFile[];
  commits: CommitEntry[];
  issues: IssueItem[];
  pullRequests: PullRequestItem[];
  releases: ReleaseItem[];
  starCount: number;
  onOpenFile: (fileId: string) => void;
}

type InsightsTab = 'pulse' | 'contributors' | 'code';

export function RepoInsightsView({
  repo,
  files,
  commits,
  issues,
  pullRequests,
  releases,
  starCount,
  onOpenFile
}: RepoInsightsViewProps) {
  const [subTab, setSubTab] = useState<InsightsTab>('pulse');

  const stats = useMemo(() => {
    const mergedPrs = pullRequests.filter((p) => p.status === 'merged').length;
    const openPrs = pullRequests.filter((p) => p.status === 'open').length;
    const closedIssues = issues.filter((i) => i.status === 'closed').length;
    const openIssues = issues.filter((i) => i.status === 'open').length;
    const totalAdditions = commits.reduce((s, c) => s + (c.additions || 0), 0);
    const totalDeletions = commits.reduce((s, c) => s + (c.deletions || 0), 0);

    // 12-week commit frequency
    const now = new Date();
    now.setHours(23, 59, 59, 999);
    const weeks = Array.from({ length: 12 }, (_, idx) => {
      const weeksAgo = 11 - idx;
      const end = new Date(now.getTime() - weeksAgo * 7 * 86400_000);
      const start = new Date(end.getTime() - 7 * 86400_000);
      return {
        label: end.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' }),
        startMs: start.getTime(),
        endMs: end.getTime(),
        count: 0,
        additions: 0,
        deletions: 0
      };
    });

    for (const c of commits) {
      const ms = new Date(c.createdAt).getTime();
      if (Number.isNaN(ms)) continue;
      for (const w of weeks) {
        if (ms > w.startMs && ms <= w.endMs) {
          w.count += 1;
          w.additions += c.additions || 0;
          w.deletions += c.deletions || 0;
          break;
        }
      }
    }

    const maxWeekCommits = Math.max(1, ...weeks.map((w) => w.count));

    // Contributors aggregation
    const contribMap = new Map<
      string,
      { name: string; commits: number; additions: number; deletions: number; lastAt: string }
    >();
    for (const c of commits) {
      const key = c.authorName || repo.ownerName;
      const existing = contribMap.get(key);
      if (!existing) {
        contribMap.set(key, {
          name: key,
          commits: 1,
          additions: c.additions || 0,
          deletions: c.deletions || 0,
          lastAt: c.createdAt
        });
      } else {
        existing.commits += 1;
        existing.additions += c.additions || 0;
        existing.deletions += c.deletions || 0;
        if (c.createdAt > existing.lastAt) existing.lastAt = c.createdAt;
      }
    }
    const contributors = Array.from(contribMap.values()).sort(
      (a, b) => b.commits - a.commits
    );

    // Largest files & total lines
    let totalLines = 0;
    let totalBytes = 0;
    const sizedFiles = files
      .map((f) => {
        const isBinary = f.content.startsWith('data:');
        const lines = isBinary ? 0 : f.content.split('\n').length;
        const bytes = isBinary
          ? Math.round((f.content.length * 3) / 4)
          : f.content.length;
        totalLines += lines;
        totalBytes += bytes;
        return { file: f, lines, bytes, isBinary };
      })
      .sort((a, b) => b.bytes - a.bytes);

    return {
      mergedPrs,
      openPrs,
      closedIssues,
      openIssues,
      totalAdditions,
      totalDeletions,
      weeks,
      maxWeekCommits,
      contributors,
      sizedFiles,
      totalLines,
      totalBytes
    };
  }, [commits, files, issues, pullRequests, repo.ownerName]);

  const navItems: { id: InsightsTab; label: string; Icon: typeof Activity }[] = [
    { id: 'pulse', label: 'Pulse', Icon: Activity },
    { id: 'contributors', label: 'Contributors', Icon: Users },
    { id: 'code', label: 'Code frequency', Icon: BarChart3 }
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-[220px_minmax(0,1fr)] gap-5 items-start">
      {/* Authentic GitHub Insights Left Menu */}
      <nav
        aria-label="Insights menüsü"
        className="flex md:flex-col gap-1 overflow-x-auto rounded-md border border-[var(--border)] bg-[var(--surface)] p-1.5"
      >
        {navItems.map(({ id, label, Icon }) => {
          const active = subTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                playTap(520);
                setSubTab(id);
              }}
              className="flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap text-left transition-colors"
              style={{
                backgroundColor: active ? 'var(--surface-2)' : 'transparent',
                color: active ? 'var(--fg)' : 'var(--muted)',
                fontWeight: active ? 600 : 500,
                borderLeft: active
                  ? '3px solid var(--gh-underline)'
                  : '3px solid transparent'
              }}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Insights Right Content */}
      <div className="min-w-0 space-y-4">
        {subTab === 'pulse' && (
          <>
            <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)] px-4 py-2.5">
                <h2 className="m-0 text-sm font-semibold text-[var(--fg)]">
                  Pulse · Overview
                </h2>
                <span className="text-xs text-[var(--muted)]">
                  {starCount} star · {releases.length} release · {files.length} dosya
                </span>
              </div>

              {/* 4 GitHub Pulse Stat Cells */}
              <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 divide-x divide-[var(--border)]">
                <div className="p-4 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs text-[var(--muted)]">
                    <GitMerge className="h-3.5 w-3.5 text-[#A371F7]" />
                    <span>Merged PRs</span>
                  </div>
                  <div className="text-xl font-bold text-[var(--fg)]">
                    {stats.mergedPrs}
                  </div>
                </div>
                <div className="p-4 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs text-[var(--muted)]">
                    <GitPullRequest className="h-3.5 w-3.5 text-[#3FB950]" />
                    <span>Open PRs</span>
                  </div>
                  <div className="text-xl font-bold text-[var(--fg)]">
                    {stats.openPrs}
                  </div>
                </div>
                <div className="p-4 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs text-[var(--muted)]">
                    <CircleCheck className="h-3.5 w-3.5 text-[#A371F7]" />
                    <span>Closed Issues</span>
                  </div>
                  <div className="text-xl font-bold text-[var(--fg)]">
                    {stats.closedIssues}
                  </div>
                </div>
                <div className="p-4 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs text-[var(--muted)]">
                    <CircleDot className="h-3.5 w-3.5 text-[#3FB950]" />
                    <span>Open Issues</span>
                  </div>
                  <div className="text-xl font-bold text-[var(--fg)]">
                    {stats.openIssues}
                  </div>
                </div>
              </div>

              <div className="border-t border-[var(--border)] bg-[var(--surface)]/50 px-4 py-3 text-xs text-[var(--muted)] leading-relaxed">
                Toplam <strong className="text-[var(--fg)]">{stats.contributors.length || 1}</strong> katılımcı tarafından{' '}
                <strong className="text-[var(--fg)]">{commits.length}</strong> commit atıldı;{' '}
                <strong className="text-[#3FB950] mono">+{stats.totalAdditions}</strong> ekleme ve{' '}
                <strong className="text-[#F85149] mono">-{stats.totalDeletions}</strong> silme yapıldı.
              </div>
            </div>

            {/* 12-Week Commit Activity Chart */}
            <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="m-0 flex items-center gap-2 text-xs font-semibold text-[var(--fg)]">
                  <GitCommitHorizontal className="h-4 w-4 text-[var(--muted)]" />
                  <span>Son 12 Hafta Commit Aktivitesi</span>
                </h3>
                <span className="mono text-[11px] text-[var(--muted)]">
                  {commits.length} toplam commit
                </span>
              </div>
              <div className="flex items-end gap-1.5 h-28 pt-2">
                {stats.weeks.map((w, idx) => {
                  const pct =
                    w.count === 0
                      ? 4
                      : Math.max(14, Math.round((w.count / stats.maxWeekCommits) * 100));
                  return (
                    <div
                      key={idx}
                      className="flex-1 flex flex-col items-center justify-end gap-1 h-full"
                      title={`${w.label}: ${w.count} commit (+${w.additions} / -${w.deletions})`}
                    >
                      <div
                        className="w-full rounded-t transition-all"
                        style={{
                          height: `${pct}%`,
                          backgroundColor:
                            w.count > 0 ? '#238636' : 'var(--surface-2)'
                        }}
                      />
                      <span className="text-[9px] text-[var(--muted)] truncate max-w-full hidden sm:block">
                        {idx % 2 === 0 ? w.label : ''}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Language Distribution */}
            <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-4">
              <LanguageBar
                title="Repository Dilleri"
                languages={
                  files.length > 0 ? files.map((f) => f.language) : [repo.language]
                }
              />
            </div>
          </>
        )}

        {subTab === 'contributors' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="m-0 text-sm font-semibold text-[var(--fg)]">
                Contributors ({stats.contributors.length})
              </h2>
              <span className="text-xs text-[var(--muted)]">
                Commit sayısına göre sıralı
              </span>
            </div>

            {stats.contributors.length === 0 ? (
              <div className="rounded-md border border-dashed border-[var(--border)] bg-[var(--surface)] p-8 text-center text-xs text-[var(--muted)]">
                Henüz commit geçmişi yok.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {stats.contributors.map((c, idx) => {
                  const share = Math.round(
                    (c.commits / Math.max(1, commits.length)) * 100
                  );
                  return (
                    <div
                      key={c.name}
                      className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] text-xs font-bold text-[var(--fg)]">
                            {c.name.charAt(0).toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-[var(--link)] truncate">
                              {c.name}
                            </div>
                            <div className="text-[11px] text-[var(--muted)]">
                              {c.commits} commits ·{' '}
                              <span className="text-[#3FB950] mono">
                                +{c.additions}
                              </span>{' '}
                              <span className="text-[#F85149] mono">
                                -{c.deletions}
                              </span>
                            </div>
                          </div>
                        </div>
                        <span className="mono text-xs font-semibold text-[var(--muted)]">
                          #{idx + 1}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
                        <div
                          className="h-full rounded-full bg-[#3FB950]"
                          style={{ width: `${Math.max(8, share)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {subTab === 'code' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-4">
                <div className="text-xs text-[var(--muted)]">Toplam Dosya</div>
                <div className="mt-1 text-xl font-bold text-[var(--fg)]">
                  {files.length}
                </div>
              </div>
              <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-4">
                <div className="text-xs text-[var(--muted)]">Toplam Kod Satırı</div>
                <div className="mt-1 text-xl font-bold text-[var(--fg)] mono">
                  {stats.totalLines.toLocaleString('tr-TR')}
                </div>
              </div>
              <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-4">
                <div className="text-xs text-[var(--muted)]">Depo Boyutu</div>
                <div className="mt-1 text-xl font-bold text-[var(--fg)] mono">
                  {Math.max(1, Math.round(stats.totalBytes / 1024))} KB
                </div>
              </div>
            </div>

            <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] overflow-hidden">
              <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface-2)] px-4 py-2.5 text-xs font-semibold text-[var(--fg)]">
                <span className="flex items-center gap-1.5">
                  <FileCode2 className="h-3.5 w-3.5 text-[var(--muted)]" />
                  <span>En Büyük Dosyalar</span>
                </span>
                <span className="flex items-center gap-1 text-[11px] font-normal text-[var(--muted)]">
                  <Tag className="h-3 w-3" />
                  <span>{releases.length} sürüm</span>
                </span>
              </div>

              {stats.sizedFiles.length === 0 ? (
                <div className="p-6 text-center text-xs text-[var(--muted)]">
                  Henüz dosya yok.
                </div>
              ) : (
                <div className="divide-y divide-[var(--border)]">
                  {stats.sizedFiles.slice(0, 15).map(({ file, lines, bytes, isBinary }) => {
                    const kb = Math.max(1, Math.round(bytes / 1024));
                    const pct = Math.min(
                      100,
                      Math.round((bytes / Math.max(1, stats.totalBytes)) * 100)
                    );
                    return (
                      <button
                        key={file.id}
                        type="button"
                        onClick={() => {
                          playTap(520);
                          onOpenFile(file.id);
                        }}
                        className="w-full flex items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-[var(--surface)] transition-colors"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 rounded-full shrink-0"
                              style={{
                                backgroundColor:
                                  LANGUAGE_COLORS[file.language] || 'var(--link)'
                              }}
                            />
                            <span className="mono text-xs font-medium text-[var(--link)] truncate">
                              {file.path}
                            </span>
                          </div>
                          <div className="h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-[var(--surface-2)]">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.max(4, pct)}%`,
                                backgroundColor:
                                  LANGUAGE_COLORS[file.language] || 'var(--link)'
                              }}
                            />
                          </div>
                        </div>
                        <span className="mono text-[11px] text-[var(--muted)] shrink-0">
                          {isBinary ? `${kb} KB` : `${lines} satır · ${kb} KB`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
