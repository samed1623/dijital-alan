import { useRef, useState } from 'react';
import {
  AlertTriangle,
  FileCode2,
  FileImage,
  FileText,
  FolderArchive,
  GitBranch,
  GitCommitHorizontal,
  Loader2,
  Trash2,
  Upload,
  X
} from 'lucide-react';
import {
  MAX_UPLOAD_FILES,
  prepareUploadedFiles,
  sanitizeRepoPath,
  type PreparedUploadFile
} from '../utils/unzip';
import { detectLanguageFromPath } from '../utils/syntax';
import { playTap } from '../utils/sound';

interface GitHubUploadViewProps {
  repoName: string;
  defaultBranch: string;
  initialDir?: string;
  uploading: boolean;
  uploadProgress: string;
  onCancel: () => void;
  onCommitUpload: (payload: {
    files: PreparedUploadFile[];
    commitTitle: string;
    commitDescription: string;
  }) => Promise<void>;
}

interface WebkitEntry {
  isFile: boolean;
  isDirectory: boolean;
  name: string;
  fullPath: string;
  file?: (cb: (f: File) => void, errCb?: (e: unknown) => void) => void;
  createReader?: () => {
    readEntries: (
      cb: (entries: WebkitEntry[]) => void,
      errCb?: (e: unknown) => void
    ) => void;
  };
}

async function readEntryRecursive(entry: WebkitEntry, out: File[]): Promise<void> {
  if (out.length >= MAX_UPLOAD_FILES + 40) return;
  if (entry.isFile && entry.file) {
    const file = await new Promise<File | null>((resolve) => {
      entry.file!(
        (f) => resolve(f),
        () => resolve(null)
      );
    });
    if (file) {
      const rel = entry.fullPath.replace(/^\/+/, '');
      try {
        Object.defineProperty(file, 'webkitRelativePath', {
          value: rel,
          configurable: true
        });
      } catch {
        // ignore if non-configurable
      }
      out.push(file);
    }
    return;
  }
  if (entry.isDirectory && entry.createReader) {
    const reader = entry.createReader();
    const readBatch = (): Promise<WebkitEntry[]> =>
      new Promise((resolve) => {
        reader.readEntries(
          (entries) => resolve(entries),
          () => resolve([])
        );
      });
    for (;;) {
      const batch = await readBatch();
      if (batch.length === 0) break;
      for (const child of batch) {
        await readEntryRecursive(child, out);
        if (out.length >= MAX_UPLOAD_FILES + 40) break;
      }
    }
  }
}

async function collectDroppedFiles(dt: DataTransfer): Promise<File[]> {
  const items = dt.items ? Array.from(dt.items) : [];
  const entries: WebkitEntry[] = [];
  for (const item of items) {
    const withEntry = item as unknown as {
      webkitGetAsEntry?: () => WebkitEntry | null;
    };
    const entry = withEntry.webkitGetAsEntry ? withEntry.webkitGetAsEntry() : null;
    if (entry) entries.push(entry);
  }

  if (entries.length > 0 && entries.some((e) => e.isDirectory)) {
    const collected: File[] = [];
    for (const entry of entries) {
      await readEntryRecursive(entry, collected);
    }
    return collected;
  }

  return Array.from(dt.files || []);
}

function formatBytes(size: number): string {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(2)} MB`;
}

export function GitHubUploadView({
  repoName,
  defaultBranch,
  initialDir = '',
  uploading,
  uploadProgress,
  onCancel,
  onCommitUpload
}: GitHubUploadViewProps) {
  const [targetDir, setTargetDir] = useState(initialDir);
  const [stagedFiles, setStagedFiles] = useState<PreparedUploadFile[]>([]);
  const [skippedList, setSkippedList] = useState<{ name: string; reason: string }[]>([]);
  const [processing, setProcessing] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [commitTitle, setCommitTitle] = useState('');
  const [commitDescription, setCommitDescription] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);

  const stageIncoming = async (files: FileList | File[]) => {
    if (!files || files.length === 0) return;
    setProcessing(true);
    try {
      const cleanPrefix = sanitizeRepoPath(targetDir);
      const { files: nextPrepared, skipped, sourceLabel } = await prepareUploadedFiles(files);

      const prefixed = nextPrepared.map((item) => {
        const full = cleanPrefix
          ? sanitizeRepoPath(`${cleanPrefix}/${item.path}`)
          : item.path;
        return { ...item, path: full || item.path };
      });

      setStagedFiles((prev) => {
        const byPath = new Map(prev.map((f) => [f.path, f]));
        for (const item of prefixed) {
          if (byPath.size >= MAX_UPLOAD_FILES && !byPath.has(item.path)) break;
          byPath.set(item.path, item);
        }
        return Array.from(byPath.values());
      });

      if (skipped.length > 0) {
        setSkippedList((prev) => [...skipped, ...prev].slice(0, 12));
      }

      if (!commitTitle.trim() && prefixed.length > 0) {
        setCommitTitle(
          prefixed.length === 1
            ? `Add ${prefixed[0].path}`
            : `Add files via upload (${sourceLabel})`
        );
      }
    } finally {
      setProcessing(false);
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    if (uploading || processing) return;
    const files = await collectDroppedFiles(e.dataTransfer);
    await stageIncoming(files);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (stagedFiles.length === 0 || uploading) return;
    const finalTitle =
      commitTitle.trim() ||
      (stagedFiles.length === 1
        ? `Add ${stagedFiles[0].path}`
        : `Add files via upload (${stagedFiles.length} dosya)`);
    await onCommitUpload({
      files: stagedFiles,
      commitTitle: finalTitle,
      commitDescription: commitDescription.trim()
    });
  };

  const totalBytes = stagedFiles.reduce((acc, f) => acc + f.rawSize, 0);

  return (
    <div className="space-y-4 animate-spring">
      {/* GitHub Breadcrumb Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 text-sm">
          <button
            type="button"
            onClick={() => {
              playTap(440);
              onCancel();
            }}
            className="font-semibold text-[var(--link)] hover:underline"
          >
            {repoName}
          </button>
          <span className="text-[var(--muted)]">/</span>
          <input
            type="text"
            value={targetDir}
            onChange={(e) => setTargetDir(e.target.value)}
            placeholder="hedef/klasor (opsiyonel)"
            aria-label="Hedef klasör yolu"
            className="mono h-8 w-48 sm:w-64 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs text-[var(--fg)] placeholder:text-[var(--muted)]/70 outline-none focus:border-[var(--link)]"
          />
          <span className="text-xs text-[var(--muted)]">içine dosya yükle</span>
        </div>

        <button
          type="button"
          onClick={() => {
            playTap(440);
            onCancel();
          }}
          disabled={uploading}
          className="btn-spring inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-medium text-[var(--muted)] hover:text-[var(--fg)] disabled:opacity-50"
        >
          <X className="h-3.5 w-3.5" />
          <span>İptal</span>
        </button>
      </div>

      {/* GitHub Large Dashed Dropzone Card */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={handleDrop}
        className="rounded-2xl border-2 border-dashed p-6 sm:p-10 text-center transition-all"
        style={{
          borderColor: isDragOver ? 'var(--link)' : 'var(--border-strong)',
          backgroundColor: isDragOver
            ? 'color-mix(in srgb, var(--link) 8%, var(--surface))'
            : 'var(--surface)'
        }}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          onChange={async (e) => {
            const fl = e.target.files;
            if (fl && fl.length > 0) await stageIncoming(fl);
            e.target.value = '';
          }}
          className="hidden"
        />
        <input
          ref={folderInputRef}
          type="file"
          multiple
          {...({
            webkitdirectory: '',
            directory: ''
          } as Record<string, string>)}
          onChange={async (e) => {
            const fl = e.target.files;
            if (fl && fl.length > 0) await stageIncoming(fl);
            e.target.value = '';
          }}
          className="hidden"
        />

        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--bg)] text-[var(--muted)]">
          {processing ? (
            <Loader2 className="h-6 w-6 animate-spin text-[var(--link)]" />
          ) : (
            <Upload className="h-6 w-6 text-[var(--link)]" />
          )}
        </div>

        <h3 className="mt-3 mb-1 text-base font-semibold text-[var(--fg)]">
          {processing
            ? 'Dosyalar ve ZIP arşivi hazırlanıyor...'
            : 'Dosyaları sürükleyip buraya bırak'}
        </h3>
        <p className="m-0 text-xs text-[var(--muted)] max-w-md mx-auto leading-relaxed">
          Komple proje klasörleri, kaynak kodlar (<span className="mono">.zip</span>,{' '}
          <span className="mono">.ts/.js</span>, <span className="mono">.py</span>,{' '}
          <span className="mono">.php</span>, <span className="mono">.html/.css</span>,{' '}
          <span className="mono">.xml</span>) ve medya dosyaları desteklenir.
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            disabled={uploading || processing}
            onClick={() => {
              playTap(560);
              fileInputRef.current?.click();
            }}
            className="btn-spring inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[var(--link)] px-4 py-2 text-xs font-semibold text-[#08131f] disabled:opacity-60"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Dosya veya .ZIP Seç</span>
          </button>

          <button
            type="button"
            disabled={uploading || processing}
            onClick={() => {
              playTap(560);
              folderInputRef.current?.click();
            }}
            className="btn-spring inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-2 text-xs font-semibold text-[var(--fg)] disabled:opacity-60"
          >
            <FolderArchive className="h-3.5 w-3.5 text-[var(--star)]" />
            <span>Klasör Seç</span>
          </button>
        </div>
      </div>

      {/* Skipped files notice */}
      {skippedList.length > 0 && (
        <div className="rounded-xl border border-[var(--star)]/40 bg-[var(--star)]/10 px-3.5 py-2.5 text-xs text-[var(--star)] space-y-1">
          <div className="flex items-center justify-between gap-2 font-semibold">
            <span className="flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span>{skippedList.length} dosya sınır/tür nedeniyle atlandı</span>
            </span>
            <button
              type="button"
              onClick={() => setSkippedList([])}
              className="text-[11px] underline"
            >
              Temizle
            </button>
          </div>
          <ul className="m-0 pl-4 space-y-0.5 text-[11px] opacity-90">
            {skippedList.slice(0, 5).map((s, idx) => (
              <li key={idx} className="mono truncate">
                {s.name} — {s.reason}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Staged Files Queue (GitHub Upload List) */}
      {stagedFiles.length > 0 && (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)] px-4 py-2.5 text-xs">
            <span className="font-semibold text-[var(--fg)]">
              Yüklenmeye Hazır Dosyalar ({stagedFiles.length})
            </span>
            <div className="flex items-center gap-3">
              <span className="mono text-[11px] text-[var(--muted)]">
                Toplam {formatBytes(totalBytes)}
              </span>
              <button
                type="button"
                disabled={uploading}
                onClick={() => {
                  playTap(380);
                  setStagedFiles([]);
                }}
                className="text-[11px] font-medium text-[var(--danger)] hover:underline disabled:opacity-50"
              >
                Listeyi temizle
              </button>
            </div>
          </div>

          <div className="divide-y divide-[var(--border)]/60 max-h-72 overflow-y-auto code-scroll">
            {stagedFiles.map((item) => {
              const lang = detectLanguageFromPath(item.path);
              return (
                <div
                  key={item.path}
                  className="flex items-center justify-between gap-3 px-4 py-2 hover:bg-[var(--surface-2)]/50"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {item.isBinary ? (
                      <FileImage className="h-4 w-4 shrink-0 text-[#DB61A2]" />
                    ) : lang === 'Markdown' || lang === 'Metin' ? (
                      <FileText className="h-4 w-4 shrink-0 text-[var(--muted)]" />
                    ) : (
                      <FileCode2 className="h-4 w-4 shrink-0 text-[var(--link)]" />
                    )}
                    <span className="mono text-xs text-[var(--fg)] truncate">
                      {item.path}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-1.5 py-0.5 text-[10px] text-[var(--muted)]">
                      {lang}
                    </span>
                    <span className="mono text-[11px] text-[var(--muted)] w-14 text-right">
                      {formatBytes(item.rawSize)}
                    </span>
                    <button
                      type="button"
                      disabled={uploading}
                      onClick={() => {
                        playTap(340);
                        setStagedFiles((prev) =>
                          prev.filter((x) => x.path !== item.path)
                        );
                      }}
                      className="text-[var(--muted)] hover:text-[var(--danger)] p-1 disabled:opacity-40"
                      aria-label={`${item.path} kaldır`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* GitHub "Commit changes" Box */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 space-y-3"
      >
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--fg)]">
          <GitCommitHorizontal className="h-4 w-4 text-[var(--accent)]" />
          <span>Commit changes</span>
        </div>

        <input
          type="text"
          maxLength={140}
          value={commitTitle}
          onChange={(e) => setCommitTitle(e.target.value)}
          placeholder="Add files via upload"
          className="w-full min-h-[40px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--fg)] placeholder:text-[var(--muted)] outline-none focus:border-[var(--link)]"
        />

        <textarea
          rows={3}
          maxLength={400}
          value={commitDescription}
          onChange={(e) => setCommitDescription(e.target.value)}
          placeholder="İsteğe bağlı detaylı açıklama ekle..."
          className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--fg)] placeholder:text-[var(--muted)] outline-none focus:border-[var(--link)]"
        />

        <div className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--muted)]">
          <GitBranch className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
          <span>
            Doğrudan <strong className="mono text-[var(--fg)]">{defaultBranch}</strong> dalına commit et
          </span>
        </div>

        {uploading && uploadProgress && (
          <div className="flex items-center gap-2 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent)]/10 px-3 py-2 text-xs text-[var(--accent)] mono">
            <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
            <span className="truncate">{uploadProgress}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="submit"
            disabled={stagedFiles.length === 0 || uploading || processing}
            className="btn-spring inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)] disabled:opacity-50"
          >
            <GitCommitHorizontal className="h-4 w-4" />
            <span>
              {uploading
                ? 'Commit ediliyor...'
                : `Commit changes${stagedFiles.length > 0 ? ` (${stagedFiles.length})` : ''}`}
            </span>
          </button>

          <button
            type="button"
            disabled={uploading}
            onClick={() => {
              playTap(440);
              onCancel();
            }}
            className="btn-spring min-h-[40px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-2 text-xs font-semibold text-[var(--muted)] hover:text-[var(--fg)] disabled:opacity-50"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
