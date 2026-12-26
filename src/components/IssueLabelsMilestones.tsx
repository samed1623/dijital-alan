import { useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Milestone,
  Plus,
  Tag,
  Trash2
} from 'lucide-react';
import {
  ISSUE_LABEL_META,
  type IssueItem,
  type IssueLabel
} from '../types';
import { playTap } from '../utils/sound';

interface IssueLabelsViewProps {
  issues: IssueItem[];
  onFilterByLabel: (label: IssueLabel) => void;
}

const LABEL_DESCRIPTIONS: Record<IssueLabel, string> = {
  bug: 'Beklendiği gibi çalışmayan bir hata veya aksaklık',
  ozellik: 'Yeni özellik, iyileştirme veya topluluk talebi',
  tasarim: 'Arayüz, erişilebilirlik veya kullanıcı deneyimi geliştirmesi',
  soru: 'Kullanım sorusu, destek veya ek açıklama talebi'
};

export function IssueLabelsView({
  issues,
  onFilterByLabel
}: IssueLabelsViewProps) {
  const keys = Object.keys(ISSUE_LABEL_META) as IssueLabel[];

  return (
    <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] overflow-hidden">
      <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface-2)] px-4 py-2.5 text-xs font-semibold text-[var(--fg)]">
        <span className="flex items-center gap-1.5">
          <Tag className="h-3.5 w-3.5 text-[var(--muted)]" />
          <span>{keys.length} labels</span>
        </span>
        <span className="text-[11px] font-normal text-[var(--muted)]">
          Filtrelemek için etikete tıkla
        </span>
      </div>

      <div className="divide-y divide-[var(--border)]">
        {keys.map((key) => {
          const meta = ISSUE_LABEL_META[key];
          const openCount = issues.filter(
            (i) => i.label === key && i.status === 'open'
          ).length;
          return (
            <button
              key={key}
              type="button"
              onClick={() => {
                playTap(520);
                onFilterByLabel(key);
              }}
              className="w-full flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-left hover:bg-[var(--surface)]/60 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <span
                  className="rounded-full px-2.5 py-0.5 text-xs font-semibold shrink-0"
                  style={{ backgroundColor: meta.bg, color: meta.fg }}
                >
                  {meta.text}
                </span>
                <span className="text-xs text-[var(--muted)] truncate">
                  {LABEL_DESCRIPTIONS[key]}
                </span>
              </div>
              <span className="text-xs text-[var(--muted)] shrink-0">
                {openCount} open issue
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------- Authentic GitHub Milestones ---------------- */

interface MilestoneEntry {
  id: string;
  title: string;
  description: string;
  dueDate: string;
  closed: boolean;
  progress: number;
}

export function IssueMilestonesView({
  repoId,
  canEdit,
  onNotify
}: {
  repoId: string;
  canEdit: boolean;
  onNotify: (msg: string) => void;
}) {
  const storageKey = `samedhub-milestones-${repoId}`;
  const [milestones, setMilestones] = useState<MilestoneEntry[]>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [
      {
        id: 'ms-v1',
        title: 'v1.0.0 — İlk Kararlı Sürüm',
        description: 'Temel özellikler, dokümantasyon ve topluluk hazır sürümü.',
        dueDate: '2027-01-31',
        closed: false,
        progress: 65
      }
    ];
  });
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');

  const persist = (next: MilestoneEntry[]) => {
    setMilestones(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    playTap(580);
    persist([
      {
        id: `ms-${Date.now()}`,
        title: title.trim().slice(0, 80),
        description: description.trim().slice(0, 200),
        dueDate: dueDate || '',
        closed: false,
        progress: 0
      },
      ...milestones
    ]);
    setTitle('');
    setDescription('');
    setDueDate('');
    setCreating(false);
    onNotify('Milestone oluşturuldu');
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-[var(--muted)]">
          <strong className="text-[var(--fg)]">
            {milestones.filter((m) => !m.closed).length}
          </strong>{' '}
          Open ·{' '}
          <strong className="text-[var(--fg)]">
            {milestones.filter((m) => m.closed).length}
          </strong>{' '}
          Closed
        </span>
        {canEdit && (
          <button
            type="button"
            onClick={() => {
              playTap(540);
              setCreating((p) => !p);
            }}
            className="gh-btn-green h-7 px-3"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New milestone</span>
          </button>
        )}
      </div>

      {creating && (
        <form
          onSubmit={handleCreate}
          className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-4 space-y-2.5 animate-spring"
        >
          <input
            type="text"
            required
            maxLength={80}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Milestone adı (ör: v2.0.0)"
            className="h-8 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 text-xs text-[var(--fg)] outline-none focus:border-[var(--link)]"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              maxLength={200}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Kısa hedef açıklaması..."
              className="h-8 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 text-xs text-[var(--fg)] outline-none focus:border-[var(--link)]"
            />
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="h-8 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 text-xs text-[var(--fg)] outline-none focus:border-[var(--link)]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreating(false)}
              className="gh-btn h-7 px-2.5"
            >
              İptal
            </button>
            <button type="submit" className="gh-btn-green h-7 px-3">
              Create milestone
            </button>
          </div>
        </form>
      )}

      <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] divide-y divide-[var(--border)] overflow-hidden">
        {milestones.length === 0 ? (
          <div className="p-8 text-center text-xs text-[var(--muted)]">
            Henüz milestone eklenmemiş.
          </div>
        ) : (
          milestones.map((m) => (
            <div
              key={m.id}
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1 min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  {m.closed ? (
                    <CheckCircle2 className="h-4 w-4 text-[#A371F7] shrink-0" />
                  ) : (
                    <Milestone className="h-4 w-4 text-[#3FB950] shrink-0" />
                  )}
                  <span className="text-sm font-semibold text-[var(--fg)] truncate">
                    {m.title}
                  </span>
                </div>
                {m.description && (
                  <p className="m-0 text-xs text-[var(--muted)]">
                    {m.description}
                  </p>
                )}
                {m.dueDate && (
                  <div className="flex items-center gap-1 text-[11px] text-[var(--muted)]">
                    <Calendar className="h-3 w-3" />
                    <span>Hedef: {m.dueDate}</span>
                  </div>
                )}
              </div>

              <div className="sm:w-56 space-y-1.5 shrink-0">
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${m.closed ? 100 : m.progress}%`,
                      backgroundColor: m.closed ? '#A371F7' : '#3FB950'
                    }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-[var(--muted)]">
                  <span className="font-semibold text-[var(--fg)]">
                    %{m.closed ? 100 : m.progress} complete
                  </span>
                  {canEdit && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          playTap(520);
                          persist(
                            milestones.map((x) =>
                              x.id === m.id
                                ? {
                                    ...x,
                                    closed: !x.closed,
                                    progress: !x.closed ? 100 : Math.min(90, x.progress)
                                  }
                                : x
                            )
                          );
                        }}
                        className="text-[var(--link)] hover:underline"
                      >
                        {m.closed ? 'Reopen' : 'Close'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playTap(340);
                          persist(milestones.filter((x) => x.id !== m.id));
                        }}
                        className="text-[var(--danger)] hover:underline inline-flex items-center"
                        aria-label="Milestone sil"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
