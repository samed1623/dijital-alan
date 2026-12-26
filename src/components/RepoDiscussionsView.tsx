import { useMemo, useState } from 'react';
import {
  ArrowBigUp,
  CheckCircle2,
  MessageSquare,
  MessagesSquare,
  Plus,
  Send
} from 'lucide-react';
import type { IssueComment, IssueItem, IssueLabel, Repo } from '../types';
import { formatRelativeTimeTr } from '../utils/syntax';
import { playTap } from '../utils/sound';
import { EmojiReactionBar } from './GitHubExtras';

interface RepoDiscussionsViewProps {
  repo: Repo;
  issues: IssueItem[];
  comments: IssueComment[];
  canMarkAnswer: boolean;
  onCreateDiscussion: (data: {
    title: string;
    body: string;
    label: IssueLabel;
  }) => Promise<void>;
  onAddReply: (issue: IssueItem, body: string) => Promise<void>;
  onNotify: (msg: string) => void;
}

const DISC_CATEGORIES: {
  id: 'all' | IssueLabel;
  emoji: string;
  label: string;
  desc: string;
}[] = [
  { id: 'all', emoji: '💬', label: 'All discussions', desc: 'Tüm sohbetler' },
  { id: 'soru', emoji: '🙏', label: 'Q&A', desc: 'Sorular & çözümler' },
  { id: 'ozellik', emoji: '💡', label: 'Ideas', desc: 'Yeni özellik fikirleri' },
  { id: 'tasarim', emoji: '🙌', label: 'Show & tell', desc: 'Tema & tasarım vitrini' },
  { id: 'bug', emoji: '📣', label: 'Announcements', desc: 'Duyurular & bildirimler' }
];

export function RepoDiscussionsView({
  repo,
  issues,
  comments,
  canMarkAnswer,
  onCreateDiscussion,
  onAddReply,
  onNotify
}: RepoDiscussionsViewProps) {
  const [catFilter, setCatFilter] = useState<'all' | IssueLabel>('all');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [showNewForm, setShowNewForm] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<IssueLabel>('soru');
  const [replyText, setReplyText] = useState('');
  const [saving, setSaving] = useState(false);

  const voteStorageKey = `samedhub-disc-votes-${repo.id}`;
  const answerStorageKey = `samedhub-disc-answers-${repo.id}`;

  const [upvotedIds, setUpvotedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(voteStorageKey);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return [];
  });

  const [acceptedAnswers, setAcceptedAnswers] = useState<Record<string, string>>(() => {
    try {
      const raw = localStorage.getItem(answerStorageKey);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return {};
  });

  const filtered = useMemo(
    () =>
      catFilter === 'all'
        ? issues
        : issues.filter((i) => i.label === catFilter),
    [issues, catFilter]
  );

  const toggleUpvote = (id: string) => {
    playTap(600);
    setUpvotedIds((prev) => {
      const next = prev.includes(id)
        ? prev.filter((x) => x !== id)
        : [...prev, id];
      try {
        localStorage.setItem(voteStorageKey, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const toggleAcceptedAnswer = (issueId: string, commentId: string) => {
    playTap(660);
    setAcceptedAnswers((prev) => {
      const next = { ...prev };
      if (next[issueId] === commentId) {
        delete next[issueId];
        onNotify('Çözüm işareti kaldırıldı');
      } else {
        next[issueId] = commentId;
        onNotify('En iyi cevap (Accepted Answer) olarak işaretlendi ✓');
      }
      try {
        localStorage.setItem(answerStorageKey, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleSubmitNew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    try {
      await onCreateDiscussion({
        title: title.trim().slice(0, 120),
        body: body.trim().slice(0, 4000),
        label: category
      });
      setTitle('');
      setBody('');
      setShowNewForm(false);
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitReply = async (e: React.FormEvent, issue: IssueItem) => {
    e.preventDefault();
    if (!replyText.trim() || saving) return;
    setSaving(true);
    try {
      await onAddReply(issue, replyText.trim());
      setReplyText('');
    } finally {
      setSaving(false);
    }
  };

  const catMeta = (label: IssueLabel) =>
    DISC_CATEGORIES.find((c) => c.id === label) || DISC_CATEGORIES[1];

  return (
    <div className="grid grid-cols-1 md:grid-cols-[220px_minmax(0,1fr)] gap-5 items-start">
      {/* Left Category Sidebar */}
      <aside className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-1.5 space-y-0.5 text-xs">
        <div className="px-2.5 py-1.5 text-[11px] font-semibold text-[var(--muted)]">
          Categories
        </div>
        {DISC_CATEGORIES.map((c) => {
          const active = catFilter === c.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                playTap(500);
                setCatFilter(c.id);
              }}
              className="w-full flex items-center gap-2 rounded-md px-2.5 py-1.5 text-left font-medium transition-colors"
              style={{
                backgroundColor: active ? 'var(--surface-2)' : 'transparent',
                color: active ? 'var(--fg)' : 'var(--muted)'
              }}
            >
              <span>{c.emoji}</span>
              <span className="truncate">{c.label}</span>
            </button>
          );
        })}
      </aside>

      {/* Main Discussions Stream */}
      <div className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="m-0 flex items-center gap-2 text-sm font-semibold text-[var(--fg)]">
            <MessagesSquare className="h-4 w-4 text-[var(--muted)]" />
            <span>Discussions ({filtered.length})</span>
          </h2>
          <button
            type="button"
            onClick={() => {
              playTap(560);
              setShowNewForm((prev) => !prev);
            }}
            className="gh-btn-green h-8 px-3"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New discussion</span>
          </button>
        </div>

        {showNewForm && (
          <form
            onSubmit={handleSubmitNew}
            className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3 animate-spring"
          >
            <div className="flex flex-wrap gap-1.5">
              {DISC_CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategory(c.id as IssueLabel)}
                  className="rounded-full border px-2.5 py-1 text-xs font-medium"
                  style={{
                    borderColor:
                      category === c.id ? 'var(--link)' : 'var(--border)',
                    backgroundColor:
                      category === c.id
                        ? 'rgba(56,139,253,0.16)'
                        : 'var(--bg)',
                    color: category === c.id ? 'var(--link)' : 'var(--muted)'
                  }}
                >
                  {c.emoji} {c.label}
                </button>
              ))}
            </div>
            <input
              type="text"
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Tartışma başlığı..."
              className="h-9 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 text-xs text-[var(--fg)] outline-none focus:border-[var(--link)]"
            />
            <textarea
              rows={3}
              maxLength={4000}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Sorunu, fikrini veya paylaşımını yaz..."
              className="w-full rounded-md border border-[var(--border)] bg-[var(--bg)] p-3 text-xs text-[var(--fg)] outline-none focus:border-[var(--link)]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewForm(false)}
                className="gh-btn h-8 px-3"
              >
                İptal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="gh-btn-green h-8 px-4 disabled:opacity-60"
              >
                {saving ? 'Yayınlanıyor...' : 'Start discussion'}
              </button>
            </div>
          </form>
        )}

        {filtered.length === 0 ? (
          <div className="rounded-md border border-dashed border-[var(--border)] bg-[var(--surface)] p-8 text-center text-xs text-[var(--muted)]">
            Bu kategoride henüz bir tartışma yok. İlk konuyu sen başlat!
          </div>
        ) : (
          <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] divide-y divide-[var(--border)] overflow-hidden">
            {filtered.map((item) => {
              const meta = catMeta(item.label);
              const itemComments = comments.filter((c) => c.issueId === item.id);
              const isVoted = upvotedIds.includes(item.id);
              const isOpen = activeId === item.id;
              const acceptedId = acceptedAnswers[item.id];

              return (
                <div key={item.id} className="p-3.5 space-y-2.5">
                  <div className="flex items-start gap-3">
                    {/* GitHub Upvote Box */}
                    <button
                      type="button"
                      onClick={() => toggleUpvote(item.id)}
                      className="flex flex-col items-center justify-center w-10 py-1 rounded-md border text-[11px] font-semibold shrink-0 transition-colors"
                      style={{
                        borderColor: isVoted ? 'var(--link)' : 'var(--border)',
                        backgroundColor: isVoted
                          ? 'rgba(56,139,253,0.14)'
                          : 'var(--surface)',
                        color: isVoted ? 'var(--link)' : 'var(--muted)'
                      }}
                      title="Yukarı oyla"
                    >
                      <ArrowBigUp
                        className="h-4 w-4"
                        fill={isVoted ? 'currentColor' : 'none'}
                      />
                      <span>{isVoted ? 2 : 1}</span>
                    </button>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm">{meta.emoji}</span>
                        <button
                          type="button"
                          onClick={() => {
                            playTap(520);
                            setActiveId(isOpen ? null : item.id);
                          }}
                          className="text-left text-sm font-semibold text-[var(--fg)] hover:text-[var(--link)]"
                        >
                          {item.title}
                        </button>
                        {acceptedId && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#238636]/20 border border-[#3FB950]/40 px-2 py-0.5 text-[10px] font-semibold text-[#3FB950]">
                            <CheckCircle2 className="h-3 w-3" />
                            <span>Answered</span>
                          </span>
                        )}
                      </div>

                      {item.body && (
                        <p className="m-0 text-xs text-[var(--muted)] line-clamp-2">
                          {item.body}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--muted)]">
                        <strong className="text-[var(--fg)]/85">{item.authorName}</strong>
                        <span>started {formatRelativeTimeTr(item.createdAt)}</span>
                        <span>in {meta.label}</span>
                        <button
                          type="button"
                          onClick={() => setActiveId(isOpen ? null : item.id)}
                          className="inline-flex items-center gap-1 text-[var(--link)] hover:underline"
                        >
                          <MessageSquare className="h-3 w-3" />
                          <span>{itemComments.length} yanıt</span>
                        </button>
                      </div>

                      <EmojiReactionBar targetKey={`disc-${item.id}`} />
                    </div>
                  </div>

                  {isOpen && (
                    <div className="ml-12 rounded-md border border-[var(--border)] bg-[var(--surface)] p-3 space-y-2.5">
                      {itemComments.map((cm) => {
                        const isAccepted = acceptedId === cm.id;
                        return (
                          <div
                            key={cm.id}
                            className="rounded-md border p-2.5 text-xs space-y-1.5"
                            style={{
                              borderColor: isAccepted
                                ? '#3FB950'
                                : 'var(--border)',
                              backgroundColor: isAccepted
                                ? 'rgba(63,185,80,0.08)'
                                : 'var(--bg)'
                            }}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--muted)]">
                              <span>
                                <strong className="text-[var(--fg)]">{cm.authorName}</strong>{' '}
                                · {formatRelativeTimeTr(cm.createdAt)}
                              </span>
                              <div className="flex items-center gap-2">
                                {isAccepted && (
                                  <span className="inline-flex items-center gap-1 font-semibold text-[#3FB950]">
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    <span>Marked as answer</span>
                                  </span>
                                )}
                                {canMarkAnswer && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      toggleAcceptedAnswer(item.id, cm.id)
                                    }
                                    className="text-[10px] font-semibold text-[var(--link)] hover:underline"
                                  >
                                    {isAccepted ? 'İşareti kaldır' : 'Mark as answer'}
                                  </button>
                                )}
                              </div>
                            </div>
                            <p className="m-0 text-[var(--fg)] whitespace-pre-wrap">
                              {cm.body}
                            </p>
                          </div>
                        );
                      })}

                      <form
                        onSubmit={(e) => handleSubmitReply(e, item)}
                        className="flex items-center gap-2"
                      >
                        <input
                          type="text"
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          placeholder="Yanıtını yaz..."
                          maxLength={2000}
                          className="h-8 flex-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs text-[var(--fg)] outline-none focus:border-[var(--link)]"
                        />
                        <button
                          type="submit"
                          disabled={saving || !replyText.trim()}
                          className="gh-btn-green h-8 px-3 disabled:opacity-50"
                        >
                          <Send className="h-3.5 w-3.5" />
                          <span>Yanıtla</span>
                        </button>
                      </form>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
