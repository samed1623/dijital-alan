import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Code2,
  FolderGit2,
  Search,
  Wrench,
  X
} from 'lucide-react';
import type { DevResource, Repo, Snippet } from '../types';
import { playTap } from '../utils/sound';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  repos: Repo[];
  snippets: Snippet[];
  resources: DevResource[];
  onSelectRepo: (repoId: string) => void;
  onJumpSnippets: () => void;
  onJumpTools: () => void;
}

export function CommandPalette({
  open,
  onClose,
  repos,
  snippets,
  resources,
  onSelectRepo,
  onJumpSnippets,
  onJumpTools
}: CommandPaletteProps) {
  const [queryText, setQueryText] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQueryText('');
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [open]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (open) onClose();
      } else if (e.key === 'Escape' && open) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const results = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    const matchedRepos = repos
      .filter(
        (r) =>
          !q ||
          r.name.toLowerCase().includes(q) ||
          r.description.toLowerCase().includes(q) ||
          r.language.toLowerCase().includes(q)
      )
      .slice(0, 5);
    const matchedSnippets = snippets
      .filter(
        (s) =>
          !q ||
          s.title.toLowerCase().includes(q) ||
          s.language.toLowerCase().includes(q) ||
          s.description.toLowerCase().includes(q)
      )
      .slice(0, 5);
    const matchedResources = resources
      .filter(
        (r) =>
          !q ||
          r.title.toLowerCase().includes(q) ||
          r.note.toLowerCase().includes(q)
      )
      .slice(0, 4);
    return { matchedRepos, matchedSnippets, matchedResources };
  }, [queryText, repos, snippets, resources]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop fixed inset-0 z-50 flex items-start justify-center bg-black/65 p-4 pt-16 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Hızlı arama komut paleti"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel w-full max-w-lg overflow-hidden rounded-3xl border border-[var(--border-strong)] bg-[var(--surface)] shadow-2xl">
        <div className="flex items-center gap-2.5 border-b border-[var(--border)] px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-[var(--accent)]" />
          <input
            ref={inputRef}
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Repo, snippet, kaynak veya araç ara..."
            className="flex-1 bg-transparent text-sm text-[var(--fg)] placeholder:text-[var(--muted)] outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="btn-spring inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--muted)]"
            aria-label="Kapat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[65vh] overflow-y-auto p-3 space-y-3">
          {results.matchedRepos.length > 0 && (
            <div className="space-y-1">
              <div className="px-2 text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                Repolar
              </div>
              {results.matchedRepos.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    playTap(560);
                    onSelectRepo(r.id);
                    onClose();
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left hover:bg-[var(--surface-2)] transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FolderGit2 className="h-4 w-4 shrink-0 text-[var(--link)]" />
                    <div className="min-w-0">
                      <div className="mono text-xs font-semibold text-[var(--fg)] truncate">
                        {r.name}
                      </div>
                      <div className="text-[11px] text-[var(--muted)] truncate">
                        {r.description}
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] text-[var(--muted)] shrink-0">
                    {r.language}
                  </span>
                </button>
              ))}
            </div>
          )}

          {results.matchedSnippets.length > 0 && (
            <div className="space-y-1">
              <div className="px-2 text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                Snippet Kütüphanesi
              </div>
              {results.matchedSnippets.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    playTap(560);
                    onJumpSnippets();
                    onClose();
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left hover:bg-[var(--surface-2)] transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Code2 className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[var(--fg)] truncate">
                        {s.title}
                      </div>
                      <div className="text-[11px] text-[var(--muted)] truncate">
                        {s.description}
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] text-[var(--muted)] shrink-0">
                    {s.language}
                  </span>
                </button>
              ))}
            </div>
          )}

          {results.matchedResources.length > 0 && (
            <div className="space-y-1">
              <div className="px-2 text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                Kaynaklar
              </div>
              {results.matchedResources.map((res) => (
                <a
                  key={res.id}
                  href={res.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={onClose}
                  className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left no-underline hover:bg-[var(--surface-2)] transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Bookmark className="h-4 w-4 shrink-0 text-[var(--star)]" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[var(--fg)] truncate">
                        {res.title}
                      </div>
                      <div className="text-[11px] text-[var(--muted)] truncate">
                        {res.note}
                      </div>
                    </div>
                  </div>
                </a>
              ))}
            </div>
          )}

          <div className="border-t border-[var(--border)] pt-2">
            <button
              type="button"
              onClick={() => {
                playTap(560);
                onJumpTools();
                onClose();
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--fg)]"
            >
              <Wrench className="h-4 w-4 text-[var(--accent)]" />
              <span>JSON, Regex, Base64 &amp; Hash Araçlarına Git</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
