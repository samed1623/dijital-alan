import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Clock,
  Code2,
  Compass,
  FileCode2,
  FolderGit2,
  Search,
  Wrench,
  X
} from 'lucide-react';
import type { DevResource, Repo, RepoFile, Snippet } from '../types';
import { playTap } from '../utils/sound';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  repos: Repo[];
  snippets: Snippet[];
  resources: DevResource[];
  activeRepoFiles?: RepoFile[];
  starredRepoIds?: Set<string>;
  onSelectRepo: (repoId: string) => void;
  onSelectActiveFile?: (fileId: string, lineNo?: number) => void;
  onJumpExplore?: () => void;
  onJumpSnippets: () => void;
  onJumpTools: () => void;
}

const QUALIFIER_CHIPS = ['lang:typescript', 'lang:python', 'is:starred', 'topic:open-source'];

export function CommandPalette({
  open,
  onClose,
  repos,
  snippets,
  resources,
  activeRepoFiles = [],
  starredRepoIds = new Set(),
  onSelectRepo,
  onSelectActiveFile,
  onJumpExplore,
  onJumpSnippets,
  onJumpTools
}: CommandPaletteProps) {
  const [queryText, setQueryText] = useState('');
  const [recentQueries, setRecentQueries] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('samedhub-recent-searches');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.slice(0, 5);
      }
    } catch {
      // ignore
    }
    return [];
  });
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

  const recordSearch = (raw: string) => {
    const clean = raw.trim();
    if (!clean || clean.length < 2) return;
    setRecentQueries((prev) => {
      const next = [clean, ...prev.filter((x) => x !== clean)].slice(0, 5);
      try {
        localStorage.setItem('samedhub-recent-searches', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  // Parse authentic GitHub search qualifiers: lang:x, topic:x, is:starred, is:public
  const parsed = useMemo(() => {
    const tokens = queryText.trim().split(/\s+/).filter(Boolean);
    let langQual = '';
    let topicQual = '';
    let onlyStarred = false;
    let onlyPublic = false;
    const freeParts: string[] = [];

    for (const tok of tokens) {
      const lower = tok.toLowerCase();
      if (lower.startsWith('lang:')) langQual = lower.slice(5);
      else if (lower.startsWith('topic:')) topicQual = lower.slice(6);
      else if (lower === 'is:starred') onlyStarred = true;
      else if (lower === 'is:public') onlyPublic = true;
      else freeParts.push(lower);
    }
    return {
      langQual,
      topicQual,
      onlyStarred,
      onlyPublic,
      freeQuery: freeParts.join(' ')
    };
  }, [queryText]);

  const results = useMemo(() => {
    const { langQual, topicQual, onlyStarred, onlyPublic, freeQuery } = parsed;

    const matchedRepos = repos
      .filter((r) => {
        if (onlyStarred && !starredRepoIds.has(r.id)) return false;
        if (onlyPublic && !r.isPublic) return false;
        if (langQual && !r.language.toLowerCase().includes(langQual)) return false;
        if (
          topicQual &&
          !(r.tags || []).some((t) => t.toLowerCase().includes(topicQual))
        ) {
          return false;
        }
        if (!freeQuery) return true;
        return (
          r.name.toLowerCase().includes(freeQuery) ||
          r.description.toLowerCase().includes(freeQuery) ||
          r.language.toLowerCase().includes(freeQuery) ||
          (r.tags || []).some((t) => t.toLowerCase().includes(freeQuery))
        );
      })
      .slice(0, 6);

    const matchedFiles: { file: RepoFile; lineNo?: number; snippet?: string }[] = [];
    if (activeRepoFiles.length > 0 && (freeQuery || langQual)) {
      for (const f of activeRepoFiles) {
        if (langQual && !f.language.toLowerCase().includes(langQual)) continue;
        if (!freeQuery || f.path.toLowerCase().includes(freeQuery)) {
          matchedFiles.push({ file: f });
        } else if (!f.content.startsWith('data:')) {
          const lines = f.content.split('\n');
          for (let i = 0; i < lines.length; i++) {
            if (lines[i].toLowerCase().includes(freeQuery)) {
              matchedFiles.push({
                file: f,
                lineNo: i + 1,
                snippet: lines[i].trim().slice(0, 80)
              });
              break;
            }
          }
        }
        if (matchedFiles.length >= 6) break;
      }
    }

    const matchedSnippets = snippets
      .filter((s) => {
        if (onlyStarred || topicQual) return false;
        if (langQual && !s.language.toLowerCase().includes(langQual)) return false;
        if (!freeQuery) return true;
        return (
          s.title.toLowerCase().includes(freeQuery) ||
          s.language.toLowerCase().includes(freeQuery) ||
          s.description.toLowerCase().includes(freeQuery)
        );
      })
      .slice(0, 4);

    const matchedResources = resources
      .filter((r) => {
        if (onlyStarred || topicQual || langQual) return false;
        if (!freeQuery) return true;
        return (
          r.title.toLowerCase().includes(freeQuery) ||
          r.note.toLowerCase().includes(freeQuery)
        );
      })
      .slice(0, 3);

    return { matchedRepos, matchedFiles, matchedSnippets, matchedResources };
  }, [parsed, repos, snippets, resources, activeRepoFiles, starredRepoIds]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop fixed inset-0 z-50 flex items-start justify-center bg-black/70 p-3 sm:p-4 pt-12 sm:pt-16 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Hızlı arama komut paleti"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel w-full max-w-xl overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] shadow-2xl">
        <div className="flex items-center gap-2.5 border-b border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5">
          <Search className="h-4 w-4 shrink-0 text-[var(--link)]" />
          <input
            ref={inputRef}
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Repo, kod satırı, snippet ara... (ör: lang:python is:starred)"
            className="flex-1 bg-transparent text-xs sm:text-sm text-[var(--fg)] placeholder:text-[var(--muted)] outline-none mono"
          />
          <button
            type="button"
            onClick={onClose}
            className="gh-btn h-7 w-7"
            aria-label="Kapat"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Authentic GitHub Search Qualifier Chips */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--border)] bg-[var(--surface-2)]/70 px-3.5 py-2 text-[11px]">
          <span className="text-[var(--muted)] font-medium">Filtreler:</span>
          {QUALIFIER_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => {
                playTap(520);
                setQueryText((prev) =>
                  prev.includes(chip) ? prev : `${prev.trim()} ${chip}`.trim()
                );
                inputRef.current?.focus();
              }}
              className="mono rounded border border-[var(--border)] bg-[var(--bg)] px-1.5 py-0.5 text-[10px] text-[var(--link)] hover:border-[var(--link)]"
            >
              {chip}
            </button>
          ))}
        </div>

        <div className="max-h-[65vh] overflow-y-auto p-3 space-y-3 code-scroll">
          {!queryText.trim() && recentQueries.length > 0 && (
            <div className="space-y-1">
              <div className="px-2 text-[10px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                Son Aramalar
              </div>
              <div className="flex flex-wrap gap-1.5 px-2">
                {recentQueries.map((rq) => (
                  <button
                    key={rq}
                    type="button"
                    onClick={() => setQueryText(rq)}
                    className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--bg)] px-2.5 py-0.5 text-[11px] text-[var(--muted)] hover:text-[var(--fg)]"
                  >
                    <Clock className="h-3 w-3" />
                    <span className="mono">{rq}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {results.matchedFiles.length > 0 && onSelectActiveFile && (
            <div className="space-y-1">
              <div className="px-2 text-[10px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                Aktif Repo Dosyaları &amp; Kod Eşleşmeleri
              </div>
              {results.matchedFiles.map((hit, idx) => (
                <button
                  key={`af-${hit.file.id}-${idx}`}
                  type="button"
                  onClick={() => {
                    playTap(560);
                    recordSearch(queryText);
                    onSelectActiveFile(hit.file.id, hit.lineNo);
                    onClose();
                  }}
                  className="flex w-full flex-col gap-0.5 rounded-md px-3 py-2 text-left hover:bg-[var(--surface-2)] transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 min-w-0">
                      <FileCode2 className="h-3.5 w-3.5 shrink-0 text-[#3FB950]" />
                      <span className="mono text-xs font-semibold text-[var(--link)] truncate">
                        {hit.file.path}
                      </span>
                    </span>
                    {hit.lineNo && (
                      <span className="mono text-[10px] text-[var(--muted)]">
                        #L{hit.lineNo}
                      </span>
                    )}
                  </div>
                  {hit.snippet && (
                    <div className="pl-5 mono text-[11px] text-[var(--muted)] truncate">
                      {hit.snippet}
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}

          {results.matchedRepos.length > 0 && (
            <div className="space-y-1">
              <div className="px-2 text-[10px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                Repositories
              </div>
              {results.matchedRepos.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    playTap(560);
                    recordSearch(queryText);
                    onSelectRepo(r.id);
                    onClose();
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left hover:bg-[var(--surface-2)] transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FolderGit2 className="h-4 w-4 shrink-0 text-[var(--link)]" />
                    <div className="min-w-0">
                      <div className="mono text-xs font-semibold text-[var(--fg)] truncate">
                        {r.ownerName}/{r.name}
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
              <div className="px-2 text-[10px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                Gists / Snippet’ler
              </div>
              {results.matchedSnippets.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    playTap(560);
                    recordSearch(queryText);
                    onJumpSnippets();
                    onClose();
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left hover:bg-[var(--surface-2)] transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Code2 className="h-4 w-4 shrink-0 text-[#3FB950]" />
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
              <div className="px-2 text-[10px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                Kaynaklar
              </div>
              {results.matchedResources.map((res) => (
                <a
                  key={res.id}
                  href={res.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={onClose}
                  className="flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left no-underline hover:bg-[var(--surface-2)] transition-colors"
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

          <div className="border-t border-[var(--border)] pt-2 flex flex-wrap gap-1">
            {onJumpExplore && (
              <button
                type="button"
                onClick={() => {
                  playTap(560);
                  onJumpExplore();
                  onClose();
                }}
                className="flex flex-1 items-center gap-2 rounded-md px-3 py-2 text-xs font-medium text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--fg)]"
              >
                <Compass className="h-4 w-4 text-[var(--link)]" />
                <span>Explore &amp; Trending</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                playTap(560);
                onJumpTools();
                onClose();
              }}
              className="flex flex-1 items-center gap-2 rounded-md px-3 py-2 text-xs font-medium text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--fg)]"
            >
              <Wrench className="h-4 w-4 text-[#3FB950]" />
              <span>Kod Lab &amp; Araçlar</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
