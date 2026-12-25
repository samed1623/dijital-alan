import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Code2,
  Copy,
  Download,
  FileCode2,
  FileImage,
  FilePlus2,
  FileText,
  Folder,
  GitBranch,
  History,
  Plus,
  Search,
  Upload
} from 'lucide-react';
import {
  LANGUAGE_COLORS,
  type CommitEntry,
  type RepoFile
} from '../types';
import { formatRelativeTimeTr } from '../utils/syntax';
import { playTap } from '../utils/sound';

interface FileTreeViewProps {
  repoName: string;
  ownerName: string;
  ownerPhoto?: string;
  defaultBranch: string;
  files: RepoFile[];
  commits: CommitEntry[];
  canEdit: boolean;
  currentDir: string;
  onChangeDir: (dir: string) => void;
  onOpenFile: (fileId: string) => void;
  onCreateFile: (initialDir: string) => void;
  onOpenUpload: (initialDir: string) => void;
  onOpenCommits: () => void;
  onDownloadZip: () => void;
  onNotify: (msg: string) => void;
}

interface DirFolderRow {
  name: string;
  fullPath: string;
  fileCount: number;
  latestCommitMessage: string;
  latestUpdatedAt: string;
}

interface CodeMatch {
  file: RepoFile;
  lineNumber: number;
  lineText: string;
}

export function FileTreeView({
  repoName,
  ownerName,
  ownerPhoto,
  defaultBranch,
  files,
  commits,
  canEdit,
  currentDir,
  onChangeDir,
  onOpenFile,
  onCreateFile,
  onOpenUpload,
  onOpenCommits,
  onDownloadZip,
  onNotify
}: FileTreeViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [openMenu, setOpenMenu] = useState<'add' | 'code' | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openMenu) return;
    const onDocClick = (e: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [openMenu]);

  // Compute immediate folders and files inside currentDir (GitHub single-level browser)
  const { folders, directFiles } = useMemo(() => {
    const prefix = currentDir ? `${currentDir}/` : '';
    const folderMap = new Map<string, DirFolderRow>();
    const direct: RepoFile[] = [];

    for (const file of files) {
      if (prefix && !file.path.startsWith(prefix)) continue;
      const rest = prefix ? file.path.slice(prefix.length) : file.path;
      const slashIdx = rest.indexOf('/');
      if (slashIdx === -1) {
        direct.push(file);
      } else {
        const dirName = rest.slice(0, slashIdx);
        const fullPath = prefix ? `${prefix}${dirName}` : dirName;
        const existing = folderMap.get(dirName);
        if (!existing) {
          folderMap.set(dirName, {
            name: dirName,
            fullPath,
            fileCount: 1,
            latestCommitMessage: file.commitMessage,
            latestUpdatedAt: file.updatedAt
          });
        } else {
          existing.fileCount += 1;
          if (file.updatedAt > existing.latestUpdatedAt) {
            existing.latestUpdatedAt = file.updatedAt;
            existing.latestCommitMessage = file.commitMessage;
          }
        }
      }
    }

    const sortedFolders = Array.from(folderMap.values()).sort((a, b) =>
      a.name.localeCompare(b.name)
    );
    const sortedFiles = [...direct].sort((a, b) => a.path.localeCompare(b.path));
    return { folders: sortedFolders, directFiles: sortedFiles };
  }, [files, currentDir]);

  // Instant search across file names & text content
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return null;

    const matchingFiles: RepoFile[] = [];
    const codeMatches: CodeMatch[] = [];

    for (const f of files) {
      if (f.path.toLowerCase().includes(q)) {
        matchingFiles.push(f);
      }
      if (f.content.startsWith('data:')) continue;
      const lines = f.content.split('\n');
      let hitsInFile = 0;
      for (let i = 0; i < lines.length; i++) {
        if (lines[i].toLowerCase().includes(q)) {
          codeMatches.push({
            file: f,
            lineNumber: i + 1,
            lineText: lines[i].trim().slice(0, 110)
          });
          hitsInFile++;
          if (hitsInFile >= 3 || codeMatches.length >= 25) break;
        }
      }
    }

    return { matchingFiles, codeMatches };
  }, [files, searchQuery]);

  const latestCommit = commits[0] || null;
  const breadcrumbs = currentDir ? currentDir.split('/').filter(Boolean) : [];
  const parentDir =
    breadcrumbs.length > 1 ? breadcrumbs.slice(0, -1).join('/') : '';

  const repoShareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?repo=${encodeURIComponent(repoName)}`
      : `https://samedbinay.cloud.run/${ownerName}/${repoName}`;

  const handleCopyRepoUrl = async () => {
    playTap(600);
    try {
      await navigator.clipboard.writeText(repoShareUrl);
      setCopiedUrl(true);
      onNotify('Repo linki kopyalandı');
      setTimeout(() => setCopiedUrl(false), 1600);
    } catch {
      onNotify('Kopyalanamadı');
    }
  };

  return (
    <div className="space-y-3" ref={menuContainerRef}>
      {/* GitHub Top Action Row: Branch + Breadcrumb + Go to file + Add file ▾ + <> Code ▾ */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 mono text-xs font-semibold text-[var(--fg)]">
            <GitBranch className="h-3.5 w-3.5 text-[var(--muted)]" />
            <span>{defaultBranch || 'main'}</span>
          </span>

          {breadcrumbs.length > 0 && (
            <nav
              aria-label="Klasör yolu"
              className="flex flex-wrap items-center gap-1 text-xs mono min-w-0"
            >
              <button
                type="button"
                onClick={() => {
                  playTap(480);
                  onChangeDir('');
                }}
                className="font-semibold text-[var(--link)] hover:underline"
              >
                {repoName}
              </button>
              {breadcrumbs.map((seg, idx) => {
                const pathTo = breadcrumbs.slice(0, idx + 1).join('/');
                const isLast = idx === breadcrumbs.length - 1;
                return (
                  <span key={pathTo} className="inline-flex items-center gap-1">
                    <span className="text-[var(--muted)]">/</span>
                    {isLast ? (
                      <span className="font-semibold text-[var(--fg)]">{seg}</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          playTap(480);
                          onChangeDir(pathTo);
                        }}
                        className="font-medium text-[var(--link)] hover:underline"
                      >
                        {seg}
                      </button>
                    )}
                  </span>
                );
              })}
            </nav>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Go to file search */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted)]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Dosyaya git..."
              aria-label="Repo içinde dosya veya kod ara"
              className="h-8 w-36 sm:w-48 rounded-lg border border-[var(--border)] bg-[var(--bg)] pl-8 pr-2.5 text-xs text-[var(--fg)] placeholder:text-[var(--muted)] outline-none focus:border-[var(--link)]"
            />
          </div>

          {/* GitHub "Add file ▾" Dropdown */}
          {canEdit && (
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  playTap(540);
                  setOpenMenu((m) => (m === 'add' ? null : 'add'));
                }}
                className="btn-spring inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-semibold text-[var(--fg)] hover:border-[var(--border-strong)]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add file</span>
                <ChevronDown className="h-3 w-3 text-[var(--muted)]" />
              </button>

              {openMenu === 'add' && (
                <div className="absolute right-0 top-10 z-30 w-48 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] p-1 shadow-xl animate-spring">
                  <button
                    type="button"
                    onClick={() => {
                      playTap(560);
                      setOpenMenu(null);
                      onCreateFile(currentDir);
                    }}
                    className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[var(--fg)] hover:bg-[var(--surface-2)]"
                  >
                    <FilePlus2 className="h-3.5 w-3.5 text-[var(--muted)]" />
                    <span>Create new file</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playTap(560);
                      setOpenMenu(null);
                      onOpenUpload(currentDir);
                    }}
                    className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[var(--fg)] hover:bg-[var(--surface-2)]"
                  >
                    <Upload className="h-3.5 w-3.5 text-[var(--link)]" />
                    <span>Upload files</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* GitHub Green "<> Code ▾" Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                playTap(560);
                setOpenMenu((m) => (m === 'code' ? null : 'code'));
              }}
              className="btn-spring inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 text-xs font-semibold text-[var(--accent-fg)]"
            >
              <Code2 className="h-3.5 w-3.5" />
              <span>Code</span>
              <ChevronDown className="h-3 w-3" />
            </button>

            {openMenu === 'code' && (
              <div className="absolute right-0 top-10 z-30 w-64 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] p-3 shadow-xl space-y-2.5 animate-spring">
                <div className="text-[11px] font-semibold text-[var(--fg)]">
                  Repo Bağlantısı (HTTPS)
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    readOnly
                    value={repoShareUrl}
                    className="mono flex-1 min-w-0 h-8 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 text-[11px] text-[var(--muted)] outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCopyRepoUrl}
                    className="btn-spring inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)]"
                    aria-label="Bağlantıyı kopyala"
                  >
                    {copiedUrl ? (
                      <Check className="h-3.5 w-3.5 text-[var(--accent)]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>

                <div className="border-t border-[var(--border)] pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      playTap(580);
                      setOpenMenu(null);
                      onDownloadZip();
                    }}
                    className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-[var(--fg)] hover:bg-[var(--surface-2)]"
                  >
                    <Download className="h-4 w-4 text-[var(--accent)]" />
                    <span>Download ZIP ({files.length} dosya)</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Search Results OR GitHub File Table */}
      {searchResults ? (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
          <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-2 text-[11px] text-[var(--muted)]">
            <span>
              Arama sonuçları:{' '}
              <strong className="text-[var(--fg)]">"{searchQuery.trim()}"</strong>
            </span>
            <span className="mono text-[var(--accent)]">
              {searchResults.matchingFiles.length} dosya ·{' '}
              {searchResults.codeMatches.length} satır
            </span>
          </div>

          {searchResults.matchingFiles.length === 0 &&
          searchResults.codeMatches.length === 0 ? (
            <p className="p-5 text-center text-xs text-[var(--muted)] m-0">
              Eşleşen dosya veya kod satırı bulunamadı.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border)]/70">
              {searchResults.matchingFiles.map((f) => (
                <button
                  key={`mf-${f.id}`}
                  type="button"
                  onClick={() => {
                    playTap(540);
                    onOpenFile(f.id);
                  }}
                  className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-[var(--surface-2)]/70"
                >
                  <span className="mono text-xs font-semibold text-[var(--link)] truncate">
                    {f.path}
                  </span>
                  <span className="rounded-md bg-[var(--accent)]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent)]">
                    {f.language}
                  </span>
                </button>
              ))}
              {searchResults.codeMatches.map((m, idx) => (
                <button
                  key={`cm-${m.file.id}-${m.lineNumber}-${idx}`}
                  type="button"
                  onClick={() => {
                    playTap(560);
                    onOpenFile(m.file.id);
                  }}
                  className="w-full block px-3.5 py-2 text-left hover:bg-[var(--surface-2)]/70 space-y-1"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="mono font-medium text-[var(--link)] truncate">
                      {m.file.path}
                    </span>
                    <span className="mono text-[var(--muted)]">
                      Satır {m.lineNumber}
                    </span>
                  </div>
                  <div className="mono text-[11px] text-[var(--fg)]/85 truncate rounded bg-[var(--bg)] px-2 py-1">
                    {m.lineText}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : files.length === 0 ? (
        /* GitHub Empty Repo Quick Setup Card */
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
          <div className="border-b border-[var(--border)] bg-[var(--surface-2)] px-4 py-2.5 text-xs font-semibold text-[var(--fg)]">
            Hızlı Başlangıç — Bu repo henüz boş
          </div>
          <div className="p-6 text-center space-y-3">
            <p className="m-0 text-xs sm:text-sm text-[var(--muted)]">
              Yeni bir dosya oluşturarak veya elindeki proje / <strong>MyBB tema (.zip)</strong> dosyalarını yükleyerek başla.
            </p>
            {canEdit && (
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    playTap(560);
                    onOpenUpload('');
                  }}
                  className="btn-spring inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)]"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>Upload files (.ZIP / Klasör)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playTap(560);
                    onCreateFile('');
                  }}
                  className="btn-spring inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-2 text-xs font-semibold text-[var(--fg)]"
                >
                  <FilePlus2 className="h-3.5 w-3.5 text-[var(--link)]" />
                  <span>Create new file</span>
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Authentic GitHub Directory Table */
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
          {/* Latest Commit Top Bar (GitHub signature row) */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-2.5 text-xs">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              {ownerPhoto ? (
                <img
                  src={ownerPhoto}
                  alt=""
                  className="h-5 w-5 rounded-full object-cover shrink-0"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[10px] font-bold text-[var(--accent-fg)]">
                  {(latestCommit?.authorName || ownerName || 'S')
                    .charAt(0)
                    .toUpperCase()}
                </span>
              )}
              <span className="font-semibold text-[var(--fg)] shrink-0">
                {latestCommit?.authorName || ownerName}
              </span>
              <span className="text-[var(--muted)] truncate">
                {latestCommit?.message || 'İlk commit'}
              </span>
            </div>

            <div className="flex items-center gap-3 shrink-0 text-[11px] text-[var(--muted)]">
              {latestCommit && (
                <>
                  <span className="mono hidden sm:inline rounded bg-[var(--bg)] border border-[var(--border)] px-1.5 py-0.5 text-[10px] text-[var(--link)]">
                    {latestCommit.sha}
                  </span>
                  <span className="hidden xs:inline sm:inline">
                    {formatRelativeTimeTr(latestCommit.createdAt)}
                  </span>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  playTap(520);
                  onOpenCommits();
                }}
                className="inline-flex items-center gap-1 font-semibold text-[var(--fg)] hover:text-[var(--link)]"
              >
                <History className="h-3.5 w-3.5 text-[var(--muted)]" />
                <span>{commits.length} commits</span>
              </button>
            </div>
          </div>

          {/* Parent Directory Row ("..") when inside a subfolder */}
          {currentDir && (
            <button
              type="button"
              onClick={() => {
                playTap(460);
                onChangeDir(parentDir);
              }}
              className="w-full flex items-center gap-2.5 px-3.5 py-2 text-left hover:bg-[var(--surface-2)]/70 transition-colors border-b border-[var(--border)]/60"
            >
              <Folder className="h-4 w-4 shrink-0 text-[var(--link)]" />
              <span className="mono text-xs font-bold text-[var(--link)]">..</span>
            </button>
          )}

          {/* Folder Rows */}
          {folders.map((folder) => (
            <button
              key={`dir-${folder.fullPath}`}
              type="button"
              onClick={() => {
                playTap(520);
                onChangeDir(folder.fullPath);
              }}
              className="w-full grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[minmax(160px,1.2fr)_minmax(0,2fr)_auto] items-center gap-3 px-3.5 py-2.5 text-left hover:bg-[var(--surface-2)]/70 transition-colors border-b border-[var(--border)]/60 last:border-b-0"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Folder
                  className="h-4 w-4 shrink-0 text-[#54AEFF]"
                  fill="currentColor"
                  fillOpacity={0.22}
                />
                <span className="text-xs sm:text-[13px] font-medium text-[var(--fg)] hover:text-[var(--link)] hover:underline truncate">
                  {folder.name}
                </span>
              </div>
              <span className="hidden sm:block text-xs text-[var(--muted)] truncate">
                {folder.latestCommitMessage}
              </span>
              <span className="mono text-[11px] text-[var(--muted)] whitespace-nowrap">
                {formatRelativeTimeTr(folder.latestUpdatedAt)}
              </span>
            </button>
          ))}

          {/* File Rows */}
          {directFiles.map((file) => {
            const fileName = file.path.split('/').pop() || file.path;
            const dotColor = LANGUAGE_COLORS[file.language] || '#8B949E';
            const isImage = file.language === 'Görsel' || file.content.startsWith('data:image/');
            const isDoc = file.language === 'Markdown' || file.language === 'Metin';
            return (
              <button
                key={file.id}
                type="button"
                onClick={() => {
                  playTap(540);
                  onOpenFile(file.id);
                }}
                className="w-full grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[minmax(160px,1.2fr)_minmax(0,2fr)_auto] items-center gap-3 px-3.5 py-2.5 text-left hover:bg-[var(--surface-2)]/70 transition-colors border-b border-[var(--border)]/60 last:border-b-0"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {isImage ? (
                    <FileImage className="h-4 w-4 shrink-0 text-[#DB61A2]" />
                  ) : isDoc ? (
                    <FileText className="h-4 w-4 shrink-0 text-[var(--muted)]" />
                  ) : (
                    <FileCode2 className="h-4 w-4 shrink-0 text-[var(--muted)]" />
                  )}
                  <span className="text-xs sm:text-[13px] font-normal text-[var(--fg)] hover:text-[var(--link)] hover:underline truncate">
                    {fileName}
                  </span>
                  <span
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: dotColor }}
                    title={file.language}
                  />
                </div>
                <span className="hidden sm:block text-xs text-[var(--muted)] truncate">
                  {file.commitMessage}
                </span>
                <span className="mono text-[11px] text-[var(--muted)] whitespace-nowrap">
                  {formatRelativeTimeTr(file.updatedAt)}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
