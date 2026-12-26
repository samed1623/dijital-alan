import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronDown,
  ChevronRight,
  Code2,
  FileCode2,
  Folder,
  GitBranch,
  PanelLeft,
  Save,
  Search,
  X
} from 'lucide-react';
import type { Repo, RepoFile } from '../types';
import { playCommitSuccess, playTap } from '../utils/sound';

interface GitHubDevIdeProps {
  open: boolean;
  repo: Repo;
  files: RepoFile[];
  canEdit: boolean;
  initialFileId?: string | null;
  onClose: () => void;
  onSaveFile: (
    file: RepoFile,
    newContent: string,
    commitMessage: string
  ) => Promise<void>;
  onNotify: (msg: string) => void;
}

interface TreeNode {
  name: string;
  path: string;
  isDir: boolean;
  file?: RepoFile;
  children: TreeNode[];
}

function buildTree(files: RepoFile[]): TreeNode[] {
  const root: TreeNode[] = [];
  for (const file of files) {
    const parts = file.path.split('/').filter(Boolean);
    let level = root;
    let acc = '';
    for (let i = 0; i < parts.length; i++) {
      const seg = parts[i];
      acc = acc ? `${acc}/${seg}` : seg;
      const isLast = i === parts.length - 1;
      let existing = level.find((n) => n.name === seg && n.isDir === !isLast);
      if (!existing) {
        existing = {
          name: seg,
          path: acc,
          isDir: !isLast,
          file: isLast ? file : undefined,
          children: []
        };
        level.push(existing);
      }
      level = existing.children;
    }
  }
  const sortNodes = (nodes: TreeNode[]) => {
    nodes.sort((a, b) => {
      if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    nodes.forEach((n) => sortNodes(n.children));
  };
  sortNodes(root);
  return root;
}

export function GitHubDevIde({
  open,
  repo,
  files,
  canEdit,
  initialFileId = null,
  onClose,
  onSaveFile,
  onNotify
}: GitHubDevIdeProps) {
  const textFiles = useMemo(
    () => files.filter((f) => !f.content.startsWith('data:')),
    [files]
  );

  const [openIds, setOpenIds] = useState<string[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [collapsedDirs, setCollapsedDirs] = useState<Record<string, boolean>>({});
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [filterText, setFilterText] = useState('');
  const [commitMsg, setCommitMsg] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const first =
      (initialFileId && textFiles.find((f) => f.id === initialFileId)) ||
      textFiles[0] ||
      null;
    if (first) {
      setOpenIds((prev) => (prev.includes(first.id) ? prev : [...prev, first.id]));
      setActiveId(first.id);
    }
  }, [open, initialFileId, textFiles]);

  const activeFile = useMemo(
    () => textFiles.find((f) => f.id === activeId) || null,
    [textFiles, activeId]
  );

  const activeDraft = activeFile
    ? drafts[activeFile.id] ?? activeFile.content
    : '';
  const isDirty = Boolean(
    activeFile && drafts[activeFile.id] !== undefined && drafts[activeFile.id] !== activeFile.content
  );

  const handleSaveActive = async () => {
    if (!activeFile || !canEdit || !isDirty || saving) return;
    setSaving(true);
    try {
      const msg = (commitMsg.trim() || `Update ${activeFile.path} via SamedHub.dev`).slice(0, 140);
      await onSaveFile(activeFile, activeDraft, msg);
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[activeFile.id];
        return next;
      });
      setCommitMsg('');
      playCommitSuccess();
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void handleSaveActive();
      } else if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const tree = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    const source = q
      ? textFiles.filter((f) => f.path.toLowerCase().includes(q))
      : textFiles;
    return buildTree(source);
  }, [textFiles, filterText]);

  if (!open || typeof document === 'undefined') return null;

  const openFileTab = (file: RepoFile) => {
    playTap(480);
    setOpenIds((prev) => (prev.includes(file.id) ? prev : [...prev, file.id]));
    setActiveId(file.id);
  };

  const closeTab = (id: string) => {
    playTap(420);
    setOpenIds((prev) => {
      const next = prev.filter((x) => x !== id);
      if (activeId === id) {
        setActiveId(next[next.length - 1] || null);
      }
      return next;
    });
  };

  const renderTree = (nodes: TreeNode[], depth = 0) =>
    nodes.map((node) => {
      if (node.isDir) {
        const isClosed = Boolean(collapsedDirs[node.path]);
        return (
          <div key={node.path}>
            <button
              type="button"
              onClick={() =>
                setCollapsedDirs((prev) => ({ ...prev, [node.path]: !prev[node.path] }))
              }
              className="w-full flex items-center gap-1.5 py-1 pr-2 text-left text-xs text-[#c9d1d9] hover:bg-[#1f242d]"
              style={{ paddingLeft: `${10 + depth * 12}px` }}
            >
              {isClosed ? (
                <ChevronRight className="h-3.5 w-3.5 text-[#8b949e] shrink-0" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5 text-[#8b949e] shrink-0" />
              )}
              <Folder className="h-3.5 w-3.5 text-[#58a6ff] shrink-0" />
              <span className="truncate">{node.name}</span>
            </button>
            {!isClosed && renderTree(node.children, depth + 1)}
          </div>
        );
      }
      const f = node.file!;
      const isSelected = activeId === f.id;
      const dirty = drafts[f.id] !== undefined && drafts[f.id] !== f.content;
      return (
        <button
          key={f.id}
          type="button"
          onClick={() => openFileTab(f)}
          className="w-full flex items-center justify-between gap-1.5 py-1 pr-2 text-left text-xs transition-colors"
          style={{
            paddingLeft: `${22 + depth * 12}px`,
            backgroundColor: isSelected ? '#1f6feb33' : 'transparent',
            color: isSelected ? '#ffffff' : '#c9d1d9'
          }}
        >
          <span className="flex items-center gap-1.5 min-w-0">
            <FileCode2 className="h-3.5 w-3.5 text-[#8b949e] shrink-0" />
            <span className="truncate">{node.name}</span>
          </span>
          {dirty && <span className="h-2 w-2 rounded-full bg-[#e3b341] shrink-0" />}
        </button>
      );
    });

  const lineCount = activeDraft ? activeDraft.split('\n').length : 0;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex flex-col bg-[#0d1117] text-[#e6edf3] overflow-hidden"
      style={{ height: '100dvh', width: '100%' }}
      role="dialog"
      aria-modal="true"
      aria-label="SamedHub.dev Web IDE"
    >
      {/* Top VS Code / github.dev Title Bar */}
      <div className="flex items-center justify-between gap-2 border-b border-[#30363d] bg-[#010409] px-3 h-10 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setSidebarOpen((p) => !p)}
            className="inline-flex h-7 w-7 items-center justify-center rounded text-[#8b949e] hover:bg-[#161b22] hover:text-white"
            title="Explorer aç/kapat"
            aria-label="Explorer aç veya kapat"
          >
            <PanelLeft className="h-4 w-4" />
          </button>
          <Code2 className="h-4 w-4 text-[#58a6ff] shrink-0" />
          <span className="text-xs font-semibold truncate">
            {repo.ownerName}/{repo.name}
          </span>
          <span className="hidden sm:inline rounded bg-[#1f6feb]/25 px-1.5 py-0.5 mono text-[10px] text-[#58a6ff]">
            samedhub.dev
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {canEdit && isDirty && (
            <>
              <input
                type="text"
                value={commitMsg}
                onChange={(e) => setCommitMsg(e.target.value)}
                placeholder="Commit mesajı..."
                maxLength={140}
                className="hidden sm:block h-7 w-48 rounded border border-[#30363d] bg-[#0d1117] px-2 text-xs text-white outline-none focus:border-[#58a6ff]"
              />
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveActive}
                className="gh-btn-green h-7 px-2.5 text-xs disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{saving ? 'Kaydediliyor...' : 'Commit (⌘S)'}</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => {
              playTap(440);
              onClose();
            }}
            className="inline-flex h-7 items-center gap-1 rounded border border-[#30363d] bg-[#161b22] px-2.5 text-xs text-[#c9d1d9] hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
            <span>Çık</span>
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {sidebarOpen && (
          <aside className="w-56 sm:w-64 shrink-0 border-r border-[#30363d] bg-[#010409] flex flex-col min-h-0">
            <div className="p-2 border-b border-[#30363d]">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8b949e]" />
                <input
                  type="search"
                  value={filterText}
                  onChange={(e) => setFilterText(e.target.value)}
                  placeholder="Explorer filtrele..."
                  className="h-7 w-full rounded border border-[#30363d] bg-[#0d1117] pl-7 pr-2 text-xs text-white outline-none focus:border-[#58a6ff]"
                />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto py-1.5 code-scroll">
              {tree.length === 0 ? (
                <div className="p-4 text-center text-xs text-[#8b949e]">
                  Metin dosyası bulunamadı.
                </div>
              ) : (
                renderTree(tree)
              )}
            </div>
          </aside>
        )}

        {/* Editor Area */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-[#0d1117]">
          {/* Open Tabs Strip */}
          <div className="flex items-center overflow-x-auto border-b border-[#30363d] bg-[#010409] shrink-0">
            {openIds.map((id) => {
              const f = textFiles.find((x) => x.id === id);
              if (!f) return null;
              const isCurrent = id === activeId;
              const dirty = drafts[f.id] !== undefined && drafts[f.id] !== f.content;
              const shortName = f.path.split('/').pop() || f.path;
              return (
                <div
                  key={id}
                  className="inline-flex items-center gap-1.5 border-r border-[#30363d] px-3 h-8 text-xs shrink-0 cursor-pointer"
                  style={{
                    backgroundColor: isCurrent ? '#0d1117' : 'transparent',
                    borderTop: isCurrent ? '2px solid #f78166' : '2px solid transparent',
                    color: isCurrent ? '#ffffff' : '#8b949e'
                  }}
                  onClick={() => setActiveId(id)}
                >
                  <FileCode2 className="h-3.5 w-3.5 text-[#58a6ff]" />
                  <span className="mono">{shortName}</span>
                  {dirty && <span className="h-1.5 w-1.5 rounded-full bg-[#e3b341]" />}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      closeTab(id);
                    }}
                    className="ml-1 rounded hover:bg-[#30363d] p-0.5"
                    aria-label={`${shortName} sekmesini kapat`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Code Editor Surface */}
          {activeFile ? (
            <div className="flex-1 flex flex-col min-h-0">
              <div className="px-3 py-1 text-[11px] mono text-[#8b949e] border-b border-[#21262d] bg-[#0d1117] flex items-center justify-between">
                <span className="truncate">{activeFile.path}</span>
                {!canEdit && (
                  <span className="text-[10px] text-[#e3b341]">Salt okunur</span>
                )}
              </div>
              <textarea
                value={activeDraft}
                readOnly={!canEdit}
                onChange={(e) => {
                  const val = e.target.value;
                  setDrafts((prev) => ({ ...prev, [activeFile.id]: val }));
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Tab' && canEdit) {
                    e.preventDefault();
                    const el = e.currentTarget;
                    const start = el.selectionStart;
                    const end = el.selectionEnd;
                    const next =
                      activeDraft.slice(0, start) + '  ' + activeDraft.slice(end);
                    setDrafts((prev) => ({ ...prev, [activeFile.id]: next }));
                    requestAnimationFrame(() => {
                      el.selectionStart = el.selectionEnd = start + 2;
                    });
                  }
                }}
                spellCheck={false}
                className="flex-1 w-full resize-none bg-[#0d1117] p-4 mono text-xs leading-6 text-[#e6edf3] outline-none code-scroll"
              />
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center gap-2 text-xs text-[#8b949e] p-6 text-center">
              <Code2 className="h-10 w-10 opacity-40" />
              <p className="m-0">Soldan bir dosya seçerek düzenlemeye başla.</p>
              <button
                type="button"
                onClick={() => onNotify('Klavyeden "." tuşuyla her zaman SamedHub.dev açabilirsin!')}
                className="gh-btn h-7 px-3 mt-1"
              >
                İpucu: . kısayolu
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Authentic VS Code Status Bar */}
      <footer className="flex items-center justify-between gap-3 bg-[#1f6feb] px-3 h-6 text-[11px] text-white shrink-0">
        <div className="flex items-center gap-3 mono">
          <span className="inline-flex items-center gap-1 font-semibold">
            <GitBranch className="h-3 w-3" />
            <span>{repo.defaultBranch || 'main'}</span>
          </span>
          <span>{textFiles.length} files</span>
        </div>
        <div className="flex items-center gap-3 mono">
          {activeFile && (
            <>
              <span>{lineCount} lines</span>
              <span>{activeFile.language}</span>
            </>
          )}
          <span className="hidden sm:inline">UTF-8</span>
        </div>
      </footer>
    </div>,
    document.body
  );
}
