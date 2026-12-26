import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CircleCheck,
  CircleDot,
  GitMerge,
  GitPullRequest,
  Kanban,
  Plus,
  Trash2
} from 'lucide-react';
import type { IssueItem, PullRequestItem, Repo } from '../types';
import { playTap } from '../utils/sound';

interface RepoProjectsViewProps {
  repo: Repo;
  issues: IssueItem[];
  pullRequests: PullRequestItem[];
  onConvertDraftToIssue?: (title: string) => void;
  onJumpIssues: () => void;
  onJumpPrs: () => void;
  onNotify: (msg: string) => void;
}

type ColumnKey = 'todo' | 'in_progress' | 'done';

interface DraftCard {
  id: string;
  title: string;
  column: ColumnKey;
  createdAt: string;
}

interface BoardCard {
  id: string;
  kind: 'issue' | 'pr' | 'draft';
  title: string;
  subtitle: string;
  column: ColumnKey;
  statusColor: string;
}

const COLUMNS: { key: ColumnKey; title: string; dot: string; subtitle: string }[] = [
  { key: 'todo', title: 'Todo', dot: '#3FB950', subtitle: 'Planlanan işler ve açık issue’lar' },
  { key: 'in_progress', title: 'In Progress', dot: '#D29922', subtitle: 'Aktif PR’lar ve geliştirilenler' },
  { key: 'done', title: 'Done', dot: '#A371F7', subtitle: 'Tamamlanan ve birleştirilenler' }
];

export function RepoProjectsView({
  repo,
  issues,
  pullRequests,
  onConvertDraftToIssue,
  onJumpIssues,
  onJumpPrs,
  onNotify
}: RepoProjectsViewProps) {
  const storageKey = `samedhub-project-${repo.id}`;
  const [drafts, setDrafts] = useState<DraftCard[]>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });
  const [columnOverrides, setColumnOverrides] = useState<Record<string, ColumnKey>>({});
  const [addingIn, setAddingIn] = useState<ColumnKey | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [filterText, setFilterText] = useState('');

  const persistDrafts = (next: DraftCard[]) => {
    setDrafts(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const cards = useMemo<BoardCard[]>(() => {
    const q = filterText.trim().toLowerCase();
    const list: BoardCard[] = [];

    for (const issue of issues) {
      const defaultCol: ColumnKey = issue.status === 'closed' ? 'done' : 'todo';
      list.push({
        id: `issue-${issue.id}`,
        kind: 'issue',
        title: issue.title,
        subtitle: `Issue · ${issue.authorName}`,
        column: columnOverrides[`issue-${issue.id}`] || defaultCol,
        statusColor: issue.status === 'closed' ? '#A371F7' : '#3FB950'
      });
    }

    for (const pr of pullRequests) {
      const defaultCol: ColumnKey =
        pr.status === 'merged' || pr.status === 'closed' ? 'done' : 'in_progress';
      list.push({
        id: `pr-${pr.id}`,
        kind: 'pr',
        title: pr.title,
        subtitle: `PR · ${pr.sourceBranch} → ${pr.targetBranch}`,
        column: columnOverrides[`pr-${pr.id}`] || defaultCol,
        statusColor:
          pr.status === 'merged'
            ? '#A371F7'
            : pr.status === 'closed'
              ? '#F85149'
              : '#3FB950'
      });
    }

    for (const d of drafts) {
      list.push({
        id: d.id,
        kind: 'draft',
        title: d.title,
        subtitle: 'Draft note',
        column: d.column,
        statusColor: '#8B949E'
      });
    }

    if (!q) return list;
    return list.filter(
      (c) =>
        c.title.toLowerCase().includes(q) || c.subtitle.toLowerCase().includes(q)
    );
  }, [issues, pullRequests, drafts, columnOverrides, filterText]);

  const doneCount = cards.filter((c) => c.column === 'done').length;
  const progressPct =
    cards.length === 0 ? 0 : Math.round((doneCount / cards.length) * 100);

  const handleAddDraft = (col: ColumnKey) => {
    const clean = newTitle.trim();
    if (!clean) return;
    playTap(580);
    const next: DraftCard[] = [
      {
        id: `draft-${Date.now()}`,
        title: clean.slice(0, 120),
        column: col,
        createdAt: new Date().toISOString()
      },
      ...drafts
    ];
    persistDrafts(next);
    setNewTitle('');
    setAddingIn(null);
    onNotify('Pano kartı eklendi');
  };

  const handleMoveCard = (card: BoardCard, dir: -1 | 1) => {
    const order: ColumnKey[] = ['todo', 'in_progress', 'done'];
    const curIdx = order.indexOf(card.column);
    const nextIdx = curIdx + dir;
    if (nextIdx < 0 || nextIdx >= order.length) return;
    const nextCol = order[nextIdx];
    playTap(540);
    if (card.kind === 'draft') {
      persistDrafts(
        drafts.map((d) => (d.id === card.id ? { ...d, column: nextCol } : d))
      );
    } else {
      setColumnOverrides((prev) => ({ ...prev, [card.id]: nextCol }));
    }
  };

  const handleDeleteDraft = (id: string) => {
    playTap(340);
    persistDrafts(drafts.filter((d) => d.id !== id));
    onNotify('Taslak kart silindi');
  };

  return (
    <div className="space-y-4">
      {/* Authentic GitHub Projects Header & Progress Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-4 py-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Kanban className="h-4 w-4 text-[var(--muted)] shrink-0" />
          <div className="min-w-0">
            <h2 className="m-0 text-sm font-semibold text-[var(--fg)] truncate">
              {repo.name} Roadmap Board
            </h2>
            <div className="flex items-center gap-2 text-[11px] text-[var(--muted)]">
              <span>{cards.length} öğe</span>
              <span>·</span>
              <span className="text-[#3FB950] font-semibold">%{progressPct} tamamlandı</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Kartlarda filtrele..."
            className="h-8 w-44 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs text-[var(--fg)] outline-none focus:border-[var(--link)]"
          />
          <button
            type="button"
            onClick={() => {
              playTap(540);
              setAddingIn('todo');
            }}
            className="gh-btn-green h-8 px-3"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add item</span>
          </button>
        </div>
      </div>

      {/* Thin Progress Line */}
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
        <div
          className="h-full rounded-full bg-[#3FB950] transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* 3-Column GitHub Kanban Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
        {COLUMNS.map((col, colIdx) => {
          const colCards = cards.filter((c) => c.column === col.key);
          return (
            <div
              key={col.key}
              className="rounded-md border border-[var(--border)] bg-[var(--surface)] overflow-hidden flex flex-col"
            >
              <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: col.dot }}
                  />
                  <span className="text-xs font-semibold text-[var(--fg)]">
                    {col.title}
                  </span>
                  <span className="gh-counter">{colCards.length}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playTap(520);
                    setAddingIn(addingIn === col.key ? null : col.key);
                  }}
                  className="inline-flex h-6 w-6 items-center justify-center rounded text-[var(--muted)] hover:bg-[var(--bg)] hover:text-[var(--fg)]"
                  title={`${col.title} sütununa kart ekle`}
                  aria-label={`${col.title} kart ekle`}
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="p-2.5 space-y-2 min-h-[140px]">
                {addingIn === col.key && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleAddDraft(col.key);
                    }}
                    className="rounded-md border border-[var(--link)]/60 bg-[var(--bg)] p-2.5 space-y-2"
                  >
                    <input
                      type="text"
                      autoFocus
                      maxLength={120}
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      placeholder="Görev veya not yaz..."
                      className="w-full h-8 rounded border border-[var(--border)] bg-[var(--surface)] px-2 text-xs text-[var(--fg)] outline-none focus:border-[var(--link)]"
                    />
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setAddingIn(null)}
                        className="gh-btn h-6 px-2 text-[11px]"
                      >
                        İptal
                      </button>
                      <button
                        type="submit"
                        className="gh-btn-green h-6 px-2.5 text-[11px]"
                      >
                        Ekle
                      </button>
                    </div>
                  </form>
                )}

                {colCards.length === 0 ? (
                  <p className="m-0 py-8 text-center text-[11px] text-[var(--muted)]">
                    {col.subtitle}
                  </p>
                ) : (
                  colCards.map((card) => (
                    <div
                      key={card.id}
                      className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-3 space-y-2 hover:border-[var(--border-strong)] transition-colors"
                    >
                      <div className="flex items-start gap-2">
                        {card.kind === 'issue' ? (
                          card.column === 'done' ? (
                            <CircleCheck
                              className="h-3.5 w-3.5 mt-0.5 shrink-0"
                              style={{ color: card.statusColor }}
                            />
                          ) : (
                            <CircleDot
                              className="h-3.5 w-3.5 mt-0.5 shrink-0"
                              style={{ color: card.statusColor }}
                            />
                          )
                        ) : card.kind === 'pr' ? (
                          card.column === 'done' ? (
                            <GitMerge
                              className="h-3.5 w-3.5 mt-0.5 shrink-0"
                              style={{ color: card.statusColor }}
                            />
                          ) : (
                            <GitPullRequest
                              className="h-3.5 w-3.5 mt-0.5 shrink-0"
                              style={{ color: card.statusColor }}
                            />
                          )
                        ) : (
                          <span className="mt-1.5 h-2 w-2 rounded-full bg-[var(--muted)] shrink-0" />
                        )}
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => {
                              if (card.kind === 'issue') onJumpIssues();
                              else if (card.kind === 'pr') onJumpPrs();
                            }}
                            className="text-left text-xs font-semibold text-[var(--fg)] hover:text-[var(--link)] leading-snug"
                          >
                            {card.title}
                          </button>
                          <div className="text-[10px] text-[var(--muted)] mt-0.5">
                            {card.subtitle}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-1 pt-1 border-t border-[var(--border)]/60">
                        <div className="flex items-center gap-1">
                          {colIdx > 0 && (
                            <button
                              type="button"
                              onClick={() => handleMoveCard(card, -1)}
                              className="gh-btn h-6 w-6"
                              title="Önceki sütuna taşı"
                              aria-label="Önceki sütuna taşı"
                            >
                              <ArrowLeft className="h-3 w-3" />
                            </button>
                          )}
                          {colIdx < COLUMNS.length - 1 && (
                            <button
                              type="button"
                              onClick={() => handleMoveCard(card, 1)}
                              className="gh-btn h-6 w-6"
                              title="Sonraki sütuna taşı"
                              aria-label="Sonraki sütuna taşı"
                            >
                              <ArrowRight className="h-3 w-3" />
                            </button>
                          )}
                        </div>

                        {card.kind === 'draft' && (
                          <div className="flex items-center gap-1">
                            {onConvertDraftToIssue && (
                              <button
                                type="button"
                                onClick={() => {
                                  playTap(580);
                                  onConvertDraftToIssue(card.title);
                                }}
                                className="text-[10px] font-semibold text-[var(--link)] hover:underline px-1"
                              >
                                Convert to issue
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDeleteDraft(card.id)}
                              className="inline-flex h-6 w-6 items-center justify-center rounded text-[var(--muted)] hover:text-[var(--danger)]"
                              aria-label="Kartı sil"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
