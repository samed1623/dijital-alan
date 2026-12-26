import { useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  CircleCheck,
  CircleDot,
  FileCode2,
  GitBranch,
  GitCommitHorizontal,
  GitMerge,
  GitPullRequest,
  HeartHandshake,
  Plus,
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
import { formatRelativeTimeTr } from '../utils/syntax';
import { LanguageBar } from './LanguageBar';
import { playTap } from '../utils/sound';

export type CommunityFileType =
  | 'code_of_conduct'
  | 'contributing'
  | 'license'
  | 'security'
  | 'issue_template'
  | 'pr_template';

interface RepoInsightsViewProps {
  repo: Repo;
  files: RepoFile[];
  commits: CommitEntry[];
  issues: IssueItem[];
  pullRequests: PullRequestItem[];
  releases: ReleaseItem[];
  starCount: number;
  canEdit?: boolean;
  onOpenFile: (fileId: string) => void;
  onCreateCommunityFile?: (type: CommunityFileType) => Promise<void>;
}

type InsightsTab = 'pulse' | 'contributors' | 'community' | 'network' | 'code';

export function RepoInsightsView({
  repo,
  files,
  commits,
  issues,
  pullRequests,
  releases,
  starCount,
  canEdit = false,
  onOpenFile,
  onCreateCommunityFile
}: RepoInsightsViewProps) {
  const [subTab, setSubTab] = useState<InsightsTab>('pulse');
  const [creatingKey, setCreatingKey] = useState<CommunityFileType | null>(null);
  const [selectedCommitSha, setSelectedCommitSha] = useState<string | null>(null);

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
    { id: 'community', label: 'Community Standards', Icon: HeartHandshake },
    { id: 'network', label: 'Network', Icon: GitBranch },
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

        {subTab === 'community' && (() => {
          const findByLower = (candidates: string[]) =>
            files.find((f) => candidates.includes(f.path.toLowerCase())) || null;

          const checks: {
            label: string;
            desc: string;
            passed: boolean;
            file: RepoFile | null;
            createType?: CommunityFileType;
          }[] = [
            {
              label: 'Description',
              desc: 'Projenin amacını özetleyen kısa açıklama',
              passed: repo.description.trim().length > 0,
              file: null
            },
            {
              label: 'README',
              desc: 'Kurulum ve kullanım rehberi (README.md)',
              passed:
                repo.readme.trim().length > 0 ||
                Boolean(findByLower(['readme.md'])),
              file: findByLower(['readme.md'])
            },
            {
              label: 'Code of conduct',
              desc: 'Topluluk davranış kuralları (CODE_OF_CONDUCT.md)',
              passed: Boolean(findByLower(['code_of_conduct.md'])),
              file: findByLower(['code_of_conduct.md']),
              createType: 'code_of_conduct'
            },
            {
              label: 'Contributing',
              desc: 'Katkıda bulunma rehberi (CONTRIBUTING.md)',
              passed: Boolean(findByLower(['contributing.md'])),
              file: findByLower(['contributing.md']),
              createType: 'contributing'
            },
            {
              label: 'License',
              desc: 'Açık kaynak lisans belgesi (LICENSE)',
              passed: Boolean(
                findByLower(['license', 'license.md', 'license.txt'])
              ),
              file: findByLower(['license', 'license.md', 'license.txt']),
              createType: 'license'
            },
            {
              label: 'Security policy',
              desc: 'Güvenlik açığı bildirim politikası (SECURITY.md)',
              passed: Boolean(findByLower(['security.md'])),
              file: findByLower(['security.md']),
              createType: 'security'
            },
            {
              label: 'Issue templates',
              desc: 'Hata ve öneri bildirim şablonu (.github/ISSUE_TEMPLATE.md)',
              passed: Boolean(
                findByLower(['.github/issue_template.md', 'issue_template.md'])
              ),
              file: findByLower(['.github/issue_template.md', 'issue_template.md']),
              createType: 'issue_template'
            },
            {
              label: 'Pull request template',
              desc: 'PR kontrol listesi (.github/PULL_REQUEST_TEMPLATE.md)',
              passed: Boolean(
                findByLower([
                  '.github/pull_request_template.md',
                  'pull_request_template.md'
                ])
              ),
              file: findByLower([
                '.github/pull_request_template.md',
                'pull_request_template.md'
              ]),
              createType: 'pr_template'
            }
          ];

          const passedCount = checks.filter((c) => c.passed).length;
          const pct = Math.round((passedCount / checks.length) * 100);

          return (
            <div className="space-y-4">
              <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="m-0 text-sm font-semibold text-[var(--fg)]">
                    Community Standards Checklist
                  </h2>
                  <span className="mono text-xs font-semibold text-[#3FB950]">
                    {passedCount}/{checks.length} · %{pct}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
                  <div
                    className="h-full rounded-full bg-[#3FB950] transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <p className="m-0 text-xs text-[var(--muted)]">
                  Açık kaynak topluluğunun projene güvenle katkı yapabilmesi için önerilen standart dosyalar.
                </p>
              </div>

              <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] divide-y divide-[var(--border)] overflow-hidden">
                {checks.map((item) => (
                  <div
                    key={item.label}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      {item.passed ? (
                        <CheckCircle2 className="h-4 w-4 text-[#3FB950] mt-0.5 shrink-0" />
                      ) : (
                        <CircleDot className="h-4 w-4 text-[var(--muted)] mt-0.5 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-semibold text-[var(--fg)]">
                          {item.label}
                        </div>
                        <div className="text-[11px] text-[var(--muted)]">
                          {item.desc}
                        </div>
                      </div>
                    </div>

                    {item.file ? (
                      <button
                        type="button"
                        onClick={() => onOpenFile(item.file!.id)}
                        className="gh-btn h-7 px-2.5 shrink-0"
                      >
                        Görüntüle
                      </button>
                    ) : !item.passed &&
                      canEdit &&
                      item.createType &&
                      onCreateCommunityFile ? (
                      <button
                        type="button"
                        disabled={creatingKey !== null}
                        onClick={async () => {
                          playTap(580);
                          setCreatingKey(item.createType!);
                          try {
                            await onCreateCommunityFile(item.createType!);
                          } finally {
                            setCreatingKey(null);
                          }
                        }}
                        className="gh-btn-green h-7 px-3 shrink-0 disabled:opacity-60"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>
                          {creatingKey === item.createType ? 'Ekleniyor...' : 'Add'}
                        </span>
                      </button>
                    ) : (
                      <span className="text-[11px] text-[var(--muted)]">
                        {item.passed ? 'Tamam' : 'Eksik'}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        })()}

        {subTab === 'network' && (() => {
          const ordered = [...commits].reverse().slice(-14);
          const prBranches = Array.from(
            new Set(pullRequests.map((p) => p.sourceBranch))
          ).slice(0, 4);
          const branchColors = ['#58A6FF', '#3FB950', '#A371F7', '#E3B341', '#F78166'];
          const rowH = 38;
          const colW = 46;
          const svgWidth = Math.max(420, ordered.length * colW + 130);
          const svgHeight = Math.max(120, (prBranches.length + 1) * rowH + 36);
          const selectedEntry =
            ordered.find((c) => c.sha === selectedCommitSha) ||
            ordered[ordered.length - 1] ||
            null;

          return (
            <div className="space-y-4">
              <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)] px-4 py-2.5 text-xs">
                  <span className="font-semibold text-[var(--fg)] flex items-center gap-1.5">
                    <GitBranch className="h-3.5 w-3.5 text-[var(--muted)]" />
                    <span>Network graph · {repo.defaultBranch || 'main'}</span>
                  </span>
                  <span className="text-[var(--muted)]">
                    {ordered.length} son commit · {prBranches.length + 1} dal
                  </span>
                </div>

                {ordered.length === 0 ? (
                  <div className="p-8 text-center text-xs text-[var(--muted)]">
                    Ağ grafiği için henüz commit geçmişi yok.
                  </div>
                ) : (
                  <div className="overflow-x-auto p-4 code-scroll bg-[#0d1117]">
                    <svg
                      width={svgWidth}
                      height={svgHeight}
                      className="block"
                      role="img"
                      aria-label="Commit ve dal ağ grafiği"
                    >
                      {/* Main branch baseline */}
                      <text
                        x="8"
                        y="32"
                        fill="#8b949e"
                        fontSize="11"
                        fontFamily="monospace"
                      >
                        {repo.defaultBranch || 'main'}
                      </text>
                      <line
                        x1="100"
                        y1="28"
                        x2={100 + Math.max(0, ordered.length - 1) * colW}
                        y2="28"
                        stroke={branchColors[0]}
                        strokeWidth="2.5"
                      />

                      {/* PR Branch rails */}
                      {prBranches.map((br, bIdx) => {
                        const y = 28 + (bIdx + 1) * rowH;
                        const color = branchColors[(bIdx + 1) % branchColors.length];
                        const startX = 100 + Math.min(bIdx, Math.max(0, ordered.length - 2)) * colW;
                        const pr = pullRequests.find((p) => p.sourceBranch === br);
                        const endX = Math.min(
                          svgWidth - 30,
                          startX + colW * 2
                        );
                        return (
                          <g key={br}>
                            <text
                              x="8"
                              y={y + 4}
                              fill={color}
                              fontSize="10"
                              fontFamily="monospace"
                            >
                              {br.slice(0, 13)}
                            </text>
                            <path
                              d={`M ${startX} 28 C ${startX + 16} 28, ${startX + 10} ${y}, ${startX + 26} ${y} L ${endX} ${y}`}
                              fill="none"
                              stroke={color}
                              strokeWidth="2"
                            />
                            {pr?.status === 'merged' && (
                              <path
                                d={`M ${endX} ${y} C ${endX + 14} ${y}, ${endX + 10} 28, ${endX + 24} 28`}
                                fill="none"
                                stroke="#A371F7"
                                strokeWidth="2"
                                strokeDasharray="3 2"
                              />
                            )}
                            <circle cx={endX} cy={y} r="5" fill={color} stroke="#0d1117" strokeWidth="2" />
                          </g>
                        );
                      })}

                      {/* Main commit nodes */}
                      {ordered.map((c, idx) => {
                        const cx = 100 + idx * colW;
                        const isSelected = selectedEntry?.sha === c.sha;
                        return (
                          <g
                            key={c.id}
                            className="cursor-pointer"
                            onClick={() => {
                              playTap(520);
                              setSelectedCommitSha(c.sha);
                            }}
                          >
                            <circle
                              cx={cx}
                              cy="28"
                              r={isSelected ? 7 : 5}
                              fill={isSelected ? '#3FB950' : branchColors[0]}
                              stroke="#0d1117"
                              strokeWidth="2"
                            />
                            <title>{`${c.sha} — ${c.message} (${c.authorName})`}</title>
                          </g>
                        );
                      })}
                    </svg>
                  </div>
                )}
              </div>

              {selectedEntry && (
                <div className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="min-w-0 space-y-0.5">
                    <div className="font-semibold text-[var(--fg)] truncate">
                      {selectedEntry.message}
                    </div>
                    <div className="text-[11px] text-[var(--muted)]">
                      <strong className="text-[var(--fg)]/85">
                        {selectedEntry.authorName}
                      </strong>{' '}
                      · {formatRelativeTimeTr(selectedEntry.createdAt)} ·{' '}
                      <span className="mono">{selectedEntry.filePath}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 mono text-[11px] shrink-0">
                    <span className="text-[#3FB950]">+{selectedEntry.additions}</span>
                    <span className="text-[#F85149]">-{selectedEntry.deletions}</span>
                    <span className="rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 text-[var(--link)]">
                      {selectedEntry.sha}
                    </span>
                  </div>
                </div>
              )}
            </div>
          );
        })()}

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
