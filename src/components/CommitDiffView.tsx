interface CommitDiffViewProps {
  patch?: string;
  filePath: string;
  additions: number;
  deletions: number;
}

export function CommitDiffView({
  patch,
  filePath,
  additions,
  deletions
}: CommitDiffViewProps) {
  if (!patch || !patch.trim()) {
    return (
      <div className="mt-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-xs text-[var(--muted)]">
        <span className="mono text-[var(--fg)]">{filePath}</span> için özet: +{additions} / -{deletions} satır.
      </div>
    );
  }

  const lines = patch.split('\n');

  return (
    <div className="mt-2.5 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--bg)] animate-spring">
      <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface-2)] px-3 py-1.5 text-[11px]">
        <span className="mono font-medium text-[var(--fg)] truncate">
          {filePath}
        </span>
        <span className="mono shrink-0 flex items-center gap-1.5">
          <span className="text-[var(--accent)]">+{additions}</span>
          <span className="text-[var(--danger)]">-{deletions}</span>
        </span>
      </div>
      <div className="code-scroll max-h-60 overflow-auto py-1.5 mono text-[11px] leading-5">
        {lines.map((line, idx) => {
          const isAdd = line.startsWith('+');
          const isDel = line.startsWith('-');
          return (
            <div
              key={idx}
              className="px-3 whitespace-pre"
              style={{
                backgroundColor: isAdd
                  ? 'rgba(63, 185, 80, 0.14)'
                  : isDel
                    ? 'rgba(248, 81, 73, 0.14)'
                    : 'transparent',
                color: isAdd
                  ? '#3FB950'
                  : isDel
                    ? '#F85149'
                    : 'var(--muted)'
              }}
            >
              {line || ' '}
            </div>
          );
        })}
      </div>
    </div>
  );
}
