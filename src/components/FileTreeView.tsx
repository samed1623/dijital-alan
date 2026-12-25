import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  FileCode2,
  Folder,
  FolderOpen,
  Search
} from 'lucide-react';
import { LANGUAGE_COLORS, type RepoFile } from '../types';
import { formatRelativeTimeTr } from '../utils/syntax';
import { playTap } from '../utils/sound';

interface FileTreeViewProps {
  files: RepoFile[];
  onOpenFile: (fileId: string) => void;
}

interface FolderNode {
  name: string;
  fullPath: string;
  folders: Map<string, FolderNode>;
  files: RepoFile[];
}

interface CodeMatch {
  file: RepoFile;
  lineNumber: number;
  lineText: string;
}

function buildTree(files: RepoFile[]): FolderNode {
  const root: FolderNode = {
    name: '',
    fullPath: '',
    folders: new Map(),
    files: []
  };

  for (const file of files) {
    const parts = file.path.split('/').filter(Boolean);
    let curr = root;
    for (let i = 0; i < parts.length - 1; i++) {
      const seg = parts[i];
      const pathSoFar = curr.fullPath ? `${curr.fullPath}/${seg}` : seg;
      let next = curr.folders.get(seg);
      if (!next) {
        next = {
          name: seg,
          fullPath: pathSoFar,
          folders: new Map(),
          files: []
        };
        curr.folders.set(seg, next);
      }
      curr = next;
    }
    curr.files.push(file);
  }

  return root;
}

export function FileTreeView({ files, onOpenFile }: FileTreeViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const tree = useMemo(() => buildTree(files), [files]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return null;

    const matchingFiles: RepoFile[] = [];
    const codeMatches: CodeMatch[] = [];

    for (const f of files) {
      if (f.path.toLowerCase().includes(q)) {
        matchingFiles.push(f);
      }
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

  const toggleFolder = (path: string) => {
    playTap(520);
    setCollapsed((prev) => ({ ...prev, [path]: !prev[path] }));
  };

  const renderNode = (node: FolderNode, depth: number) => {
    const sortedFolders = Array.from(node.folders.values()).sort((a, b) =>
      a.name.localeCompare(b.name)
    );
    const sortedFiles = [...node.files].sort((a, b) =>
      a.path.localeCompare(b.path)
    );

    return (
      <>
        {sortedFolders.map((folder) => {
          const isCollapsed = Boolean(collapsed[folder.fullPath]);
          return (
            <div key={`dir-${folder.fullPath}`}>
              <button
                type="button"
                onClick={() => toggleFolder(folder.fullPath)}
                className="w-full flex items-center gap-2 py-2.5 pr-3.5 text-left hover:bg-[var(--surface-2)]/70 transition-colors border-b border-[var(--border)]/60"
                style={{ paddingLeft: `${14 + depth * 18}px` }}
              >
                {isCollapsed ? (
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" />
                )}
                {isCollapsed ? (
                  <Folder className="h-4 w-4 shrink-0 text-[var(--link)]" />
                ) : (
                  <FolderOpen className="h-4 w-4 shrink-0 text-[var(--link)]" />
                )}
                <span className="mono text-xs sm:text-sm font-semibold text-[var(--fg)] truncate">
                  {folder.name}
                </span>
                <span className="ml-auto text-[11px] text-[var(--muted)]">
                  {folder.files.length + folder.folders.size}
                </span>
              </button>
              {!isCollapsed && renderNode(folder, depth + 1)}
            </div>
          );
        })}

        {sortedFiles.map((file) => {
          const fileName = file.path.split('/').pop() || file.path;
          const dotColor = LANGUAGE_COLORS[file.language] || '#8B949E';
          return (
            <button
              key={file.id}
              type="button"
              onClick={() => {
                playTap(540);
                onOpenFile(file.id);
              }}
              className="w-full flex items-center justify-between gap-3 py-2.5 pr-3.5 text-left hover:bg-[var(--surface-2)]/70 transition-colors border-b border-[var(--border)]/60 last:border-b-0"
              style={{ paddingLeft: `${14 + depth * 18}px` }}
            >
              <div className="flex items-center gap-2 min-w-0">
                <FileCode2 className="h-4 w-4 shrink-0 text-[var(--muted)]" />
                <span className="mono text-xs sm:text-sm font-medium text-[var(--fg)] truncate">
                  {fileName}
                </span>
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: dotColor }}
                  title={file.language}
                />
              </div>
              <div className="flex items-center gap-2 shrink-0 text-[11px] text-[var(--muted)]">
                <span className="hidden sm:inline max-w-[170px] truncate">
                  {file.commitMessage}
                </span>
                <span className="mono">{formatRelativeTimeTr(file.updatedAt)}</span>
              </div>
            </button>
          );
        })}
      </>
    );
  };

  return (
    <div className="space-y-2.5">
      {/* Instant Repo Code & File Search */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted)]" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Repo içinde dosya adı veya kod satırı ara..."
          className="w-full min-h-[38px] rounded-xl border border-[var(--border)] bg-[var(--bg)] pl-9 pr-3 py-1.5 text-xs text-[var(--fg)] placeholder:text-[var(--muted)] outline-none focus:border-[var(--link)]"
        />
      </div>

      {searchResults ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
          <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-2 text-[11px] text-[var(--muted)]">
            <span>
              Arama sonuçları: <strong className="text-[var(--fg)]">"{searchQuery.trim()}"</strong>
            </span>
            <span className="mono text-[var(--accent)]">
              {searchResults.codeMatches.length} satır · {searchResults.matchingFiles.length} dosya
            </span>
          </div>

          {searchResults.matchingFiles.length === 0 &&
          searchResults.codeMatches.length === 0 ? (
            <p className="p-4 text-center text-xs text-[var(--muted)] m-0">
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
                    Dosya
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
                  <div className="mono text-[11px] text-[var(--fg)] bg-[var(--bg)] rounded-lg px-2.5 py-1 truncate border border-[var(--border)]/60">
                    {m.lineText}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
          {renderNode(tree, 0)}
        </div>
      )}
    </div>
  );
}
