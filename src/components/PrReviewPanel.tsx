import { useState } from 'react';
import {
  CheckCircle2,
  GitMerge,
  MessageSquare,
  ShieldCheck,
  XCircle
} from 'lucide-react';
import type { PullRequestItem } from '../types';
import { formatRelativeTimeTr } from '../utils/syntax';
import { playTap } from '../utils/sound';

export type MergeStrategy = 'merge' | 'squash' | 'rebase';

interface PrReviewEntry {
  id: string;
  author: string;
  verdict: 'approved' | 'changes_requested' | 'comment';
  body: string;
  createdAt: string;
}

interface PrReviewPanelProps {
  pr: PullRequestItem;
  currentAuthor: string;
  canMerge: boolean;
  merging: boolean;
  onMerge: (strategy: MergeStrategy) => void;
  onNotify: (msg: string) => void;
}

export function PrReviewPanel({
  pr,
  currentAuthor,
  canMerge,
  merging,
  onMerge,
  onNotify
}: PrReviewPanelProps) {
  const storageKey = `samedhub-pr-reviews-${pr.id}`;
  const [reviews, setReviews] = useState<PrReviewEntry[]>(() => {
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
  const [showReviewBox, setShowReviewBox] = useState(false);
  const [verdict, setVerdict] = useState<PrReviewEntry['verdict']>('approved');
  const [note, setNote] = useState('');
  const [strategy, setStrategy] = useState<MergeStrategy>('merge');

  const submitReview = (e: React.FormEvent) => {
    e.preventDefault();
    playTap(600);
    const entry: PrReviewEntry = {
      id: `rev-${Date.now()}`,
      author: currentAuthor,
      verdict,
      body:
        note.trim() ||
        (verdict === 'approved'
          ? 'Looks good to me! ✅'
          : verdict === 'changes_requested'
            ? 'Birkaç düzenleme gerekiyor.'
            : 'İncelendi.'),
      createdAt: new Date().toISOString()
    };
    const next = [...reviews, entry];
    setReviews(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // ignore
    }
    setNote('');
    setShowReviewBox(false);
    onNotify(
      verdict === 'approved'
        ? 'PR onaylandı (Approved ✓)'
        : verdict === 'changes_requested'
          ? 'Değişiklik istendi'
          : 'İnceleme yorumu eklendi'
    );
  };

  const approvedCount = reviews.filter((r) => r.verdict === 'approved').length;
  const changesReqCount = reviews.filter(
    (r) => r.verdict === 'changes_requested'
  ).length;

  return (
    <div className="mt-3 space-y-2.5 pl-0 sm:pl-6">
      {/* Review History List */}
      {reviews.length > 0 && (
        <div className="space-y-1.5">
          {reviews.map((r) => (
            <div
              key={r.id}
              className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs space-y-1"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="flex items-center gap-1.5">
                  {r.verdict === 'approved' ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#3FB950]" />
                  ) : r.verdict === 'changes_requested' ? (
                    <XCircle className="h-3.5 w-3.5 text-[#F85149]" />
                  ) : (
                    <MessageSquare className="h-3.5 w-3.5 text-[var(--muted)]" />
                  )}
                  <strong className="text-[var(--fg)]">{r.author}</strong>
                  <span className="text-[var(--muted)]">
                    {r.verdict === 'approved'
                      ? 'approved these changes'
                      : r.verdict === 'changes_requested'
                        ? 'requested changes'
                        : 'reviewed'}
                  </span>
                </span>
                <span className="text-[10px] text-[var(--muted)]">
                  {formatRelativeTimeTr(r.createdAt)}
                </span>
              </div>
              <p className="m-0 text-[var(--fg)]/90 pl-5">{r.body}</p>
            </div>
          ))}
        </div>
      )}

      {/* Authentic GitHub Checks & Merge Box */}
      {pr.status === 'open' && (
        <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)]/70 px-3.5 py-2.5 text-xs">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#3FB950] shrink-0" />
              <div>
                <div className="font-semibold text-[var(--fg)]">
                  All checks have passed
                </div>
                <div className="text-[11px] text-[var(--muted)]">
                  {approvedCount > 0
                    ? `${approvedCount} onay (Approved)`
                    : 'Çakışma yok — birleştirilebilir'}
                  {changesReqCount > 0 ? ` · ${changesReqCount} değişiklik talebi` : ''}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                playTap(520);
                setShowReviewBox((p) => !p);
              }}
              className="gh-btn h-7 px-2.5"
            >
              <MessageSquare className="h-3.5 w-3.5 text-[var(--muted)]" />
              <span>Review changes</span>
            </button>
          </div>

          {showReviewBox && (
            <form
              onSubmit={submitReview}
              className="border-b border-[var(--border)] bg-[var(--surface)] p-3 space-y-2.5"
            >
              <textarea
                rows={2}
                maxLength={500}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Kod inceleme notunu yaz..."
                className="w-full rounded-md border border-[var(--border)] bg-[var(--bg)] p-2 text-xs text-[var(--fg)] outline-none focus:border-[var(--link)]"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-3">
                  {(
                    [
                      ['approved', 'Approve ✓', '#3FB950'],
                      ['changes_requested', 'Request changes', '#F85149'],
                      ['comment', 'Comment', 'var(--muted)']
                    ] as const
                  ).map(([val, label, color]) => (
                    <label
                      key={val}
                      className="inline-flex items-center gap-1.5 cursor-pointer font-medium"
                      style={{ color }}
                    >
                      <input
                        type="radio"
                        name={`verdict-${pr.id}`}
                        checked={verdict === val}
                        onChange={() => setVerdict(val)}
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
                <button type="submit" className="gh-btn-green h-7 px-3">
                  Submit review
                </button>
              </div>
            </form>
          )}

          {canMerge && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-[var(--bg)]">
              <select
                value={strategy}
                onChange={(e) => setStrategy(e.target.value as MergeStrategy)}
                aria-label="Merge stratejisi"
                className="gh-btn h-8 px-2.5 text-xs outline-none"
              >
                <option value="merge">Create a merge commit</option>
                <option value="squash">Squash and merge</option>
                <option value="rebase">Rebase and merge</option>
              </select>

              <button
                type="button"
                disabled={merging}
                onClick={() => onMerge(strategy)}
                className="gh-btn-green h-8 px-3.5 disabled:opacity-60"
              >
                <GitMerge className="h-3.5 w-3.5" />
                <span>
                  {merging
                    ? 'Merging...'
                    : strategy === 'squash'
                      ? 'Squash and merge'
                      : strategy === 'rebase'
                        ? 'Rebase and merge'
                        : 'Merge pull request'}
                </span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
