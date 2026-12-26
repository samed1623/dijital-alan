import { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  CircleDot,
  Code2,
  Copy,
  Download,
  Eye,
  FileCode2,
  GitCommitHorizontal,
  History,
  Link2,
  ListTree,
  Pencil,
  Play,
  Save,
  Search,
  Trash2,
  X
} from 'lucide-react';
import type { CommitEntry, RepoFile } from '../types';
import { formatRelativeTimeTr, tokenizeLine } from '../utils/syntax';
import { playTap } from '../utils/sound';
import { MarkdownView } from './MarkdownView';
import { CommitDiffView } from './CommitDiffView';
import type { PlaygroundPayload } from './CodePlayground';
import type { CodeShotPayload } from './CodeShotModal';

interface CodeViewerProps {
  repoId?: string;
  repoName?: string;
  ownerName?: string;
  file: RepoFile;
  commits?: CommitEntry[];
  initialLineRange?: { start: number; end: number } | null;
  canEdit: boolean;
  onBack: () => void;
  onNavigateDir?: (dir: string) => void;
  onSaveEdit: (
    file: RepoFile,
    newContent: string,
    commitMessage: string
  ) => Promise<void>;
  onDeleteFile: (file: RepoFile) => Promise<void>;
  onReferenceInIssue?: (payload: { title: string; body: string }) => void;
  onRunInLab?: (payload: PlaygroundPayload) => void;
  onCodeShot?: (payload: CodeShotPayload) => void;
  onNotify?: (msg: string) => void;
}

const TOKEN_COLORS: Record<string, string> = {
  keyword: '#FF7B72',
  string: '#A5D6FF',
  comment: '#8B949E',
  number: '#79C0FF',
  func: '#D2A8FF',
  plain: 'var(--fg)'
};

type BlobMode = 'preview' | 'code' | 'blame' | 'history';

export function CodeViewer({
  repoId,
  repoName,
  ownerName,
  file,
  commits = [],
  initialLineRange = null,
  canEdit,
  onBack,
  onNavigateDir,
  onSaveEdit,
  onDeleteFile,
  onReferenceInIssue,
  onRunInLab,
  onCodeShot,
  onNotify
}: CodeViewerProps) {
  const isMarkdownFile =
    file.language === 'Markdown' || file.path.toLowerCase().endsWith('.md');

  const [editing, setEditing] = useState(false);
  const [viewMode, setViewMode] = useState<BlobMode>(
    isMarkdownFile && !initialLineRange ? 'preview' : 'code'
  );
  const [lineRange, setLineRange] = useState<{ start: number; end: number } | null>(
    initialLineRange
  );
  const [showFindBar, setShowFindBar] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [activeMatchIdx, setActiveMatchIdx] = useState(0);
  const [expandedCommitId, setExpandedCommitId] = useState<string | null>(null);
  const [draft, setDraft] = useState(file.content);
  const [commitMsg, setCommitMsg] = useState(`Update ${file.path}`);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedPath, setCopiedPath] = useState(false);

  useEffect(() => {
    setLineRange(initialLineRange);
    if (initialLineRange) {
      setViewMode('code');
      setTimeout(() => {
        const el = document.getElementById(`blob-L${initialLineRange.start}`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 120);
    }
  }, [initialLineRange, file.id]);

  const dataUriMatch = file.content.match(/^data:([^;]+);base64,([A-Za-z0-9+/=]+)$/);
  const isBinaryAsset = Boolean(dataUriMatch);
  const isImageAsset = Boolean(dataUriMatch && dataUriMatch[1].startsWith('image/'));
  const lines = isBinaryAsset ? [] : file.content.split('\n');
  const isHugeText = lines.length > 1200;
  const approxKb = Math.max(
    1,
    Math.round(
      isBinaryAsset && dataUriMatch
        ? (dataUriMatch[2].length * 0.75) / 1024
        : file.content.length / 1024
    )
  );
  const canRun =
    !isBinaryAsset &&
    (file.language === 'JavaScript' ||
      file.language === 'TypeScript' ||
      file.language === 'Python' ||
      file.language === 'HTML/CSS' ||
      file.language === 'Markdown');

  const pathParts = file.path.split('/').filter(Boolean);
  const fileName = pathParts[pathParts.length - 1] || file.path;

  // Commits touching this file (for Blame & History)
  const fileCommits = useMemo(() => {
    const exact = commits.filter((c) => c.filePath === file.path);
    if (exact.length > 0) return exact;
    return commits.filter(
      (c) =>
        c.filePath === fileName ||
        (c.diffPatch && c.diffPatch.includes(file.path))
    );
  }, [commits, file.path, fileName]);

  const latestFileCommit = fileCommits[0] || null;

  // Build Blame chunks: map lines added in patches to commits, fallback to latestFileCommit or file metadata
  const blameByLine = useMemo(() => {
    const fallback = {
      sha: latestFileCommit?.sha || 'initial',
      message: latestFileCommit?.message || file.commitMessage || 'Initial commit',
      author: latestFileCommit?.authorName || ownerName || 'author',
      date: latestFileCommit?.createdAt || file.updatedAt,
      recency: 0
    };

    const result = lines.map(() => fallback);
    if (fileCommits.length <= 1 || lines.length === 0) return result;

    // Walk oldest -> newest so newer commit patches overwrite older blame entries
    const chronological = [...fileCommits].reverse();
    chronological.forEach((c, idx) => {
      if (!c.diffPatch) return;
      const addedSet = new Set(
        c.diffPatch
          .split('\n')
          .filter((l) => l.startsWith('+') && !l.startsWith('+++'))
          .map((l) => l.slice(1).trim())
          .filter(Boolean)
      );
      if (addedSet.size === 0) return;
      const recency = Math.min(4, Math.floor((idx / Math.max(1, chronological.length - 1)) * 4));
      lines.forEach((ln, lineIdx) => {
        if (addedSet.has(ln.trim())) {
          result[lineIdx] = {
            sha: c.sha,
            message: c.message,
            author: c.authorName,
            date: c.createdAt,
            recency
          };
        }
      });
    });

    return result;
  }, [lines, fileCommits, latestFileCommit, file.commitMessage, file.updatedAt, ownerName]);

  // In-file search matches
  const findMatches = useMemo(() => {
    const q = findQuery.trim().toLowerCase();
    if (!q || isBinaryAsset) return [];
    const hits: number[] = [];
    lines.forEach((ln, idx) => {
      if (ln.toLowerCase().includes(q)) hits.push(idx + 1);
    });
    return hits;
  }, [findQuery, lines, isBinaryAsset]);

  const jumpToMatch = (nextIdx: number) => {
    if (findMatches.length === 0) return;
    const wrapped = (nextIdx + findMatches.length) % findMatches.length;
    setActiveMatchIdx(wrapped);
    const lineNo = findMatches[wrapped];
    setLineRange({ start: lineNo, end: lineNo });
    const el = document.getElementById(`blob-L${lineNo}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleLineClick = (lineNo: number, shiftKey: boolean) => {
    playTap(500);
    if (shiftKey && lineRange) {
      const start = Math.min(lineRange.start, lineNo);
      const end = Math.max(lineRange.start, lineNo);
      setLineRange({ start, end });
    } else if (lineRange && lineRange.start === lineNo && lineRange.end === lineNo) {
      setLineRange(null);
    } else {
      setLineRange({ start: lineNo, end: lineNo });
    }
  };

  const lineAnchor = lineRange
    ? lineRange.start === lineRange.end
      ? `L${lineRange.start}`
      : `L${lineRange.start}-L${lineRange.end}`
    : '';

  const handleCopySelectedLines = async () => {
    if (!lineRange) return;
    playTap(600);
    const snippet = lines.slice(lineRange.start - 1, lineRange.end).join('\n');
    try {
      await navigator.clipboard.writeText(snippet);
      onNotify?.(`${lineAnchor} satırları kopyalandı`);
    } catch {
      onNotify?.('Kopyalanamadı');
    }
  };

  const handleCopyPermalink = async () => {
    if (!lineRange || typeof window === 'undefined') return;
    playTap(620);
    const url = new URL(window.location.href);
    if (repoId) url.searchParams.set('repo', repoId);
    url.searchParams.set('file', file.path);
    url.hash = lineAnchor;
    try {
      await navigator.clipboard.writeText(url.toString());
      onNotify?.(`Permalink kopyalandı (#${lineAnchor})`);
    } catch {
      onNotify?.('Link kopyalanamadı');
    }
  };

  const handleReferenceSelectedInIssue = () => {
    if (!lineRange || !onReferenceInIssue) return;
    playTap(640);
    const snippet = lines.slice(lineRange.start - 1, lineRange.end).join('\n');
    const langTag = file.language.toLowerCase().replace(/[^a-z0-9]/g, '');
    onReferenceInIssue({
      title: `${file.path} (#${lineAnchor}) hakkında`,
      body: `Referans: \`${file.path}#${lineAnchor}\`\n\n\`\`\`${langTag}\n${snippet.slice(0, 2800)}\n\`\`\`\n\n`
    });
  };

  const handleCopy = async () => {
    playTap(600);
    try {
      await navigator.clipboard.writeText(file.content);
      setCopied(true);
      onNotify?.('Dosya içeriği kopyalandı');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleCopyPath = async () => {
    playTap(560);
    try {
      await navigator.clipboard.writeText(file.path);
      setCopiedPath(true);
      onNotify?.('Dosya yolu kopyalandı');
      setTimeout(() => setCopiedPath(false), 1500);
    } catch {
      // ignore
    }
  };

  const handleOpenRaw = () => {
    playTap(560);
    const blob = new Blob([file.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank', 'noopener,noreferrer');
    setTimeout(() => URL.revokeObjectURL(url), 15000);
  };

  const handleDownload = () => {
    playTap(580);
    let blob: Blob;
    if (dataUriMatch) {
      const bin = atob(dataUriMatch[2]);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      blob = new Blob([bytes], { type: dataUriMatch[1] });
    } else {
      blob = new Blob([file.content], { type: 'text/plain;charset=utf-8' });
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName || 'dosya.txt';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleCommit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commitMsg.trim() || saving) return;
    setSaving(true);
    try {
      await onSaveEdit(file, draft, commitMsg.trim());
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  const blameHeatColors = ['#30363d', '#9e6a03', '#d29922', '#db6d28', '#f85149'];

  return (
    <div className="space-y-3">
      {/* Authentic GitHub Blob Breadcrumb Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <nav
          aria-label="Dosya yolu"
          className="flex flex-wrap items-center gap-1 text-sm min-w-0"
        >
          <button
            type="button"
            onClick={() => {
              playTap(460);
              onNavigateDir?.('');
              onBack();
            }}
            className="font-semibold text-[var(--link)] hover:underline"
          >
            {repoName || 'repo'}
          </button>
          {pathParts.map((seg, idx) => {
            const isLast = idx === pathParts.length - 1;
            const dirPath = pathParts.slice(0, idx + 1).join('/');
            return (
              <span key={dirPath} className="inline-flex items-center gap-1">
                <span className="text-[var(--muted)]">/</span>
                {isLast ? (
                  <span className="font-semibold text-[var(--fg)]">{seg}</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      playTap(480);
                      onNavigateDir?.(dirPath);
                      onBack();
                    }}
                    className="text-[var(--link)] hover:underline"
                  >
                    {seg}
                  </button>
                )}
              </span>
            );
          })}
          <button
            type="button"
            onClick={handleCopyPath}
            className="ml-1 inline-flex h-6 w-6 items-center justify-center rounded-md text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--fg)]"
            title="Dosya yolunu kopyala"
            aria-label="Dosya yolunu kopyala"
          >
            {copiedPath ? (
              <Check className="h-3.5 w-3.5 text-[#3FB950]" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
          </button>
        </nav>

        <button
          type="button"
          onClick={() => {
            playTap(440);
            onBack();
          }}
          className="gh-btn h-7 px-2.5"
        >
          Dosyalara dön
        </button>
      </div>

      {/* Latest Commit Info Bar (GitHub Blob Banner) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-2 text-xs text-[var(--muted)]">
        <span className="flex items-center gap-2 min-w-0 truncate">
          <FileCode2 className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" />
          <strong className="font-semibold text-[var(--fg)] shrink-0">
            {latestFileCommit?.authorName || ownerName || 'owner'}
          </strong>
          <span className="truncate text-[var(--fg)]/85">
            {latestFileCommit?.message || file.commitMessage}
          </span>
        </span>
        <div className="flex items-center gap-2.5 shrink-0">
          {latestFileCommit && (
            <span className="mono text-[11px] text-[var(--muted)]">
              {latestFileCommit.sha}
            </span>
          )}
          <span className="mono text-[11px]">
            {formatRelativeTimeTr(latestFileCommit?.createdAt || file.updatedAt)}
          </span>
          <button
            type="button"
            onClick={() => {
              playTap(520);
              setViewMode(viewMode === 'history' ? 'code' : 'history');
            }}
            className="inline-flex items-center gap-1 font-semibold text-[var(--fg)] hover:text-[var(--link)]"
          >
            <History className="h-3.5 w-3.5" />
            <span>History</span>
            {fileCommits.length > 0 && (
              <span className="gh-counter">{fileCommits.length}</span>
            )}
          </button>
        </div>
      </div>

      {/* Authentic GitHub Blob Card */}
      <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] overflow-hidden">
        {/* Blob Sticky Action Header: Code | Blame | History + Find + Raw/Copy/Download */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)] px-3 py-2">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
            {!isBinaryAsset && !editing && (
              <div className="inline-flex rounded-md border border-[var(--border)] bg-[var(--bg)] p-0.5">
                {isMarkdownFile && (
                  <button
                    type="button"
                    onClick={() => {
                      playTap(520);
                      setViewMode('preview');
                    }}
                    className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold"
                    style={{
                      backgroundColor:
                        viewMode === 'preview' ? 'var(--surface-2)' : 'transparent',
                      color: viewMode === 'preview' ? 'var(--fg)' : 'var(--muted)'
                    }}
                  >
                    <Eye className="h-3 w-3" />
                    <span>Preview</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    playTap(520);
                    setViewMode('code');
                  }}
                  className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold"
                  style={{
                    backgroundColor:
                      viewMode === 'code' ? 'var(--surface-2)' : 'transparent',
                    color: viewMode === 'code' ? 'var(--fg)' : 'var(--muted)'
                  }}
                >
                  <Code2 className="h-3 w-3" />
                  <span>Code</span>
                </button>
                {!isHugeText && (
                  <button
                    type="button"
                    onClick={() => {
                      playTap(520);
                      setViewMode('blame');
                    }}
                    className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold"
                    style={{
                      backgroundColor:
                        viewMode === 'blame' ? 'var(--surface-2)' : 'transparent',
                      color: viewMode === 'blame' ? 'var(--fg)' : 'var(--muted)'
                    }}
                  >
                    <ListTree className="h-3 w-3" />
                    <span>Blame</span>
                  </button>
                )}
              </div>
            )}

            <span className="mono text-[11px]">
              {isBinaryAsset
                ? `${approxKb} KB · ${dataUriMatch?.[1] || file.language}`
                : `${lines.length} lines · ${approxKb} KB · ${file.language}`}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {!isBinaryAsset && !editing && !isHugeText && (
              <button
                type="button"
                onClick={() => {
                  playTap(520);
                  setShowFindBar((prev) => !prev);
                  if (viewMode === 'preview' || viewMode === 'history') {
                    setViewMode('code');
                  }
                }}
                className="gh-btn h-7 px-2"
                title="Dosya içinde ara"
                aria-label="Dosya içinde ara"
              >
                <Search className="h-3.5 w-3.5 text-[var(--muted)]" />
                <span className="hidden sm:inline">Find</span>
              </button>
            )}

            {canRun && onRunInLab && !editing && (
              <button
                type="button"
                onClick={() => {
                  playTap(640);
                  onRunInLab({
                    mode:
                      file.language === 'HTML/CSS'
                        ? 'web'
                        : file.language === 'Python'
                          ? 'py'
                          : file.language === 'Markdown'
                            ? 'md'
                            : 'js',
                    tsMode: file.language === 'TypeScript',
                    code: file.content,
                    title: file.path
                  });
                }}
                className="gh-btn-green h-7 px-2.5"
              >
                <Play className="h-3 w-3" fill="currentColor" />
                <span>Kod Lab’da Aç</span>
              </button>
            )}

            {/* GitHub Segmented Action Group: Raw | Copy | Download */}
            <div className="inline-flex items-center rounded-md border border-[var(--border)] bg-[var(--gh-btn-bg)] divide-x divide-[var(--border)] overflow-hidden">
              {!isBinaryAsset && (
                <>
                  <button
                    type="button"
                    onClick={handleOpenRaw}
                    className="h-7 px-2.5 text-[11px] font-semibold text-[var(--fg)] hover:bg-[var(--gh-btn-hover)]"
                  >
                    Raw
                  </button>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex h-7 w-7 items-center justify-center text-[var(--muted)] hover:bg-[var(--gh-btn-hover)] hover:text-[var(--fg)]"
                    aria-label="Kodu kopyala"
                    title="Kodu kopyala"
                  >
                    {copied ? (
                      <Check className="h-3.5 w-3.5 text-[#3FB950]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex h-7 w-7 items-center justify-center text-[var(--muted)] hover:bg-[var(--gh-btn-hover)] hover:text-[var(--fg)]"
                aria-label="Dosyayı indir"
                title="Dosyayı indir"
              >
                <Download className="h-3.5 w-3.5" />
              </button>
            </div>

            {onCodeShot && !editing && !isBinaryAsset && !isHugeText && (
              <button
                type="button"
                onClick={() => {
                  playTap(600);
                  onCodeShot({
                    title: file.path,
                    language: file.language,
                    code: file.content
                  });
                }}
                className="gh-btn h-7 w-7"
                aria-label="Kod kartı PNG oluştur"
                title="Kod kartı PNG"
              >
                <Camera className="h-3.5 w-3.5 text-[var(--muted)]" />
              </button>
            )}

            {canEdit && !editing && (
              <div className="inline-flex items-center rounded-md border border-[var(--border)] bg-[var(--gh-btn-bg)] divide-x divide-[var(--border)] overflow-hidden">
                {!isBinaryAsset && (
                  <button
                    type="button"
                    onClick={() => {
                      playTap(560);
                      setDraft(file.content);
                      setCommitMsg(`Update ${file.path}`);
                      setEditing(true);
                    }}
                    className="inline-flex h-7 w-7 items-center justify-center text-[var(--muted)] hover:bg-[var(--gh-btn-hover)] hover:text-[var(--fg)]"
                    aria-label="Dosyayı düzenle"
                    title="Bu dosyayı düzenle"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    playTap(320);
                    onDeleteFile(file);
                  }}
                  className="inline-flex h-7 w-7 items-center justify-center text-[var(--muted)] hover:bg-[var(--gh-btn-hover)] hover:text-[var(--danger)]"
                  aria-label="Dosyayı sil"
                  title="Dosyayı sil"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Authentic GitHub In-File Search Bar */}
        {showFindBar && !editing && !isBinaryAsset && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted)]" />
              <input
                type="search"
                autoFocus
                value={findQuery}
                onChange={(e) => {
                  setFindQuery(e.target.value);
                  setActiveMatchIdx(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    jumpToMatch(e.shiftKey ? activeMatchIdx - 1 : activeMatchIdx + 1);
                  } else if (e.key === 'Escape') {
                    setShowFindBar(false);
                  }
                }}
                placeholder="Dosya içinde ara... (Enter: sonraki)"
                className="h-7 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] pl-8 pr-2.5 text-xs text-[var(--fg)] outline-none focus:border-[var(--link)]"
              />
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="mono text-[11px] text-[var(--muted)]">
                {findQuery.trim()
                  ? findMatches.length > 0
                    ? `${activeMatchIdx + 1} / ${findMatches.length} eşleşme`
                    : 'Eşleşme yok'
                  : 'Satır ara'}
              </span>
              <button
                type="button"
                disabled={findMatches.length === 0}
                onClick={() => jumpToMatch(activeMatchIdx - 1)}
                className="gh-btn h-6 w-6 disabled:opacity-40"
                aria-label="Önceki eşleşme"
              >
                <ChevronUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={findMatches.length === 0}
                onClick={() => jumpToMatch(activeMatchIdx + 1)}
                className="gh-btn h-6 w-6 disabled:opacity-40"
                aria-label="Sonraki eşleşme"
              >
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowFindBar(false);
                  setFindQuery('');
                }}
                className="gh-btn h-6 w-6"
                aria-label="Aramayı kapat"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          </div>
        )}

        {/* Authentic GitHub Selected-Lines Action Bar (Copy lines, Copy permalink, Reference in new issue) */}
        {lineRange && !editing && !isBinaryAsset && (viewMode === 'code' || viewMode === 'blame') && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#d29922]/40 bg-[#bb8009]/12 px-3 py-1.5 text-xs">
            <div className="flex items-center gap-2">
              <span className="mono rounded bg-[#bb8009]/25 border border-[#d29922]/50 px-1.5 py-0.5 text-[11px] font-semibold text-[#e3b341]">
                #{lineAnchor}
              </span>
              <span className="text-[11px] text-[var(--muted)] hidden sm:inline">
                Shift+Tık ile satır aralığı seçebilirsin
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleCopySelectedLines}
                className="gh-btn h-6 px-2 text-[11px]"
              >
                <Copy className="h-3 w-3 text-[var(--muted)]" />
                <span>Copy lines</span>
              </button>
              <button
                type="button"
                onClick={handleCopyPermalink}
                className="gh-btn h-6 px-2 text-[11px]"
              >
                <Link2 className="h-3 w-3 text-[var(--muted)]" />
                <span>Copy permalink</span>
              </button>
              {onReferenceInIssue && (
                <button
                  type="button"
                  onClick={handleReferenceSelectedInIssue}
                  className="gh-btn h-6 px-2 text-[11px]"
                >
                  <CircleDot className="h-3 w-3 text-[#3FB950]" />
                  <span>Reference in new issue</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setLineRange(null)}
                className="inline-flex h-6 w-6 items-center justify-center rounded text-[var(--muted)] hover:text-[var(--fg)]"
                aria-label="Seçimi temizle"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Blob Body */}
        {isBinaryAsset ? (
          <div className="flex flex-col items-center justify-center gap-3 bg-[var(--bg)] p-6 text-center">
            {isImageAsset ? (
              <div className="rounded-md border border-[var(--border)] bg-[var(--surface-2)]/60 p-3 max-w-full">
                <img
                  src={file.content}
                  alt={file.path}
                  className="max-h-[420px] max-w-full rounded object-contain mx-auto"
                />
              </div>
            ) : (
              <div className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-5 py-4 text-xs text-[var(--muted)]">
                İkili dosya ({dataUriMatch?.[1] || file.language}) · {approxKb} KB
              </div>
            )}
            <button
              type="button"
              onClick={handleDownload}
              className="gh-btn-green h-8 px-3.5"
            >
              <Download className="h-3.5 w-3.5" />
              <span>View / Download ({approxKb} KB)</span>
            </button>
          </div>
        ) : editing ? (
          <form onSubmit={handleCommit} className="p-4 space-y-3 bg-[var(--surface)]">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={16}
              maxLength={440000}
              spellCheck={false}
              className="mono w-full rounded-md border border-[var(--border)] bg-[var(--bg)] p-3 text-xs leading-relaxed text-[var(--fg)] outline-none focus:border-[var(--link)]"
            />

            <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-3.5 space-y-2.5">
              <label
                htmlFor="edit-commit-msg"
                className="block text-xs font-semibold text-[var(--fg)]"
              >
                Commit changes
              </label>
              <input
                id="edit-commit-msg"
                type="text"
                required
                maxLength={140}
                value={commitMsg}
                onChange={(e) => setCommitMsg(e.target.value)}
                className="w-full h-9 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--fg)] outline-none focus:border-[var(--link)]"
              />
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="gh-btn h-8 px-3"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Cancel</span>
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="gh-btn-green h-8 px-3.5 disabled:opacity-60"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{saving ? 'Kaydediliyor...' : 'Commit changes'}</span>
                </button>
              </div>
            </div>
          </form>
        ) : viewMode === 'history' ? (
          /* Authentic GitHub File Commit History View */
          <div className="p-4 space-y-3 bg-[var(--bg)]">
            <div className="flex items-center justify-between gap-2">
              <h3 className="m-0 flex items-center gap-2 text-sm font-semibold text-[var(--fg)]">
                <History className="h-4 w-4 text-[var(--muted)]" />
                <span>History for {file.path}</span>
              </h3>
              <button
                type="button"
                onClick={() => setViewMode('code')}
                className="gh-btn h-7 px-2.5"
              >
                Back to file
              </button>
            </div>
            {fileCommits.length === 0 ? (
              <p className="m-0 rounded-md border border-dashed border-[var(--border)] p-6 text-center text-xs text-[var(--muted)]">
                Bu dosya için henüz commit geçmişi kaydedilmemiş.
              </p>
            ) : (
              <div className="rounded-md border border-[var(--border)] divide-y divide-[var(--border)] overflow-hidden">
                {fileCommits.map((c) => {
                  const isOpen = expandedCommitId === c.id;
                  return (
                    <div key={c.id} className="p-3 bg-[var(--bg)] hover:bg-[var(--surface)]/60">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <button
                            type="button"
                            onClick={() => {
                              playTap(520);
                              setExpandedCommitId(isOpen ? null : c.id);
                            }}
                            className="text-left text-xs font-semibold text-[var(--fg)] hover:text-[var(--link)] hover:underline"
                          >
                            {c.message}
                          </button>
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--muted)]">
                            <span className="font-semibold text-[var(--fg)]/85">
                              {c.authorName}
                            </span>
                            <span>committed {formatRelativeTimeTr(c.createdAt)}</span>
                            <span className="mono text-[#3FB950]">+{c.additions}</span>
                            <span className="mono text-[#F85149]">-{c.deletions}</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            playTap(520);
                            setExpandedCommitId(isOpen ? null : c.id);
                          }}
                          className="gh-btn h-7 px-2.5 mono text-[11px]"
                        >
                          <GitCommitHorizontal className="h-3.5 w-3.5 text-[var(--muted)]" />
                          <span>{c.sha}</span>
                        </button>
                      </div>
                      {isOpen && (
                        <CommitDiffView
                          patch={c.diffPatch}
                          filePath={c.filePath}
                          additions={c.additions}
                          deletions={c.deletions}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : isMarkdownFile && viewMode === 'preview' ? (
          <div className="p-5 sm:p-8 bg-[var(--bg)]">
            <MarkdownView content={file.content} />
          </div>
        ) : isHugeText ? (
          <div className="code-scroll max-h-[580px] overflow-auto bg-[var(--bg)] p-4">
            <pre className="m-0 mono text-xs leading-5 whitespace-pre text-[var(--fg)]">
              {file.content}
            </pre>
          </div>
        ) : viewMode === 'blame' ? (
          /* Authentic GitHub Blame View */
          <div className="code-scroll overflow-x-auto bg-[var(--bg)]">
            <table className="w-full min-w-[680px] border-collapse mono text-xs leading-5">
              <tbody>
                {lines.map((line, idx) => {
                  const lineNo = idx + 1;
                  const meta = blameByLine[idx];
                  const prevMeta = idx > 0 ? blameByLine[idx - 1] : null;
                  const isNewBlock = !prevMeta || prevMeta.sha !== meta.sha;
                  const isHighlighted =
                    lineRange !== null &&
                    lineNo >= lineRange.start &&
                    lineNo <= lineRange.end;

                  return (
                    <tr
                      key={idx}
                      id={`blob-L${lineNo}`}
                      style={{
                        backgroundColor: isHighlighted
                          ? 'rgba(187, 128, 9, 0.16)'
                          : undefined,
                        borderTop:
                          isNewBlock && idx > 0
                            ? '1px solid var(--border)'
                            : undefined
                      }}
                    >
                      {/* Blame Gutter */}
                      <td className="w-56 max-w-[224px] select-none border-r border-[var(--border)] bg-[var(--surface)]/70 px-2.5 py-0.5 align-top text-[11px] font-sans">
                        {isNewBlock ? (
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="h-3.5 w-1 rounded-full shrink-0"
                              style={{
                                backgroundColor:
                                  blameHeatColors[meta.recency] || blameHeatColors[0]
                              }}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-[var(--fg)] font-medium">
                                {meta.message}
                              </div>
                              <div className="flex items-center gap-1.5 text-[10px] text-[var(--muted)]">
                                <span className="truncate">{meta.author}</span>
                                <span>·</span>
                                <span className="mono">{meta.sha}</span>
                                <span>·</span>
                                <span className="shrink-0">
                                  {formatRelativeTimeTr(meta.date)}
                                </span>
                              </div>
                            </div>
                          </div>
                        ) : null}
                      </td>
                      <td
                        onClick={(e) => handleLineClick(lineNo, e.shiftKey)}
                        className="select-none px-2.5 text-right text-[var(--muted)]/70 hover:text-[var(--fg)] w-11 align-top cursor-pointer"
                        style={{
                          borderLeft: isHighlighted
                            ? '2px solid #d29922'
                            : '2px solid transparent'
                        }}
                      >
                        {lineNo}
                      </td>
                      <td className="pr-4 whitespace-pre text-[var(--fg)]">
                        {tokenizeLine(line).map((tok, tIdx) => (
                          <span
                            key={tIdx}
                            style={{ color: TOKEN_COLORS[tok.type] }}
                          >
                            {tok.text}
                          </span>
                        ))}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          /* Authentic GitHub Code View with Shift+Click Range & Search Highlights */
          <div className="code-scroll overflow-x-auto bg-[var(--bg)] py-2">
            <table className="w-full border-collapse mono text-xs leading-5">
              <tbody>
                {lines.map((line, idx) => {
                  const lineNo = idx + 1;
                  const isHighlighted =
                    lineRange !== null &&
                    lineNo >= lineRange.start &&
                    lineNo <= lineRange.end;
                  const isSearchHit =
                    findQuery.trim().length > 0 &&
                    line.toLowerCase().includes(findQuery.trim().toLowerCase());

                  return (
                    <tr
                      key={idx}
                      id={`blob-L${lineNo}`}
                      className="transition-colors"
                      style={{
                        backgroundColor: isHighlighted
                          ? 'rgba(187, 128, 9, 0.16)'
                          : isSearchHit
                            ? 'rgba(56, 139, 253, 0.14)'
                            : undefined
                      }}
                    >
                      <td
                        onClick={(e) => handleLineClick(lineNo, e.shiftKey)}
                        className="select-none px-3 text-right text-[var(--muted)]/70 hover:text-[var(--fg)] w-12 align-top cursor-pointer"
                        style={{
                          borderLeft: isHighlighted
                            ? '2px solid #d29922'
                            : isSearchHit
                              ? '2px solid var(--link)'
                              : '2px solid transparent'
                        }}
                        title={`Satır ${lineNo} seç (Shift+Tık ile aralık)`}
                      >
                        {lineNo}
                      </td>
                      <td className="pr-4 whitespace-pre text-[var(--fg)]">
                        {tokenizeLine(line).map((tok, tIdx) => (
                          <span
                            key={tIdx}
                            style={{ color: TOKEN_COLORS[tok.type] }}
                          >
                            {tok.text}
                          </span>
                        ))}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
